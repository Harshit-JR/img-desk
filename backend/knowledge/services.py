import re
from django.db import transaction
from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector
from rest_framework import serializers as s
from rest_framework.exceptions import PermissionDenied, ValidationError, NotFound
from projects.models import App
from projects.permissions import require_app_role
from issues.selectors import find_issue, WRITERS, TEAM
from issues.services import log, authorize
from issues.serializers import Strict, validate
from .models import Workbook, RunbookEntry, AppDoc, DocSection


class Link(Strict):
    type = s.CharField(max_length=40)
    url = s.URLField(max_length=1000)


class Draft(Strict):
    summary = s.CharField(max_length=10000)
    symptoms = s.CharField(required=False)
    root_cause = s.CharField(required=False)
    affected_components = s.ListField(child=s.CharField(), required=False)
    steps_taken = s.CharField(required=False)
    fix = s.CharField(required=False)
    verification = s.CharField(required=False)
    prevention_followups = s.CharField(required=False)
    links = Link(many=True, required=False)


@transaction.atomic
def workbook(actor, key, data, publish=False):
    i = find_issue(actor, key, lock=True)
    role = authorize(actor, i, WRITERS)
    fields = validate(Draft, data)
    book = getattr(i, "workbook", None)
    if book and book.author_id != actor.pk and role != "maintainer":
        raise PermissionDenied()
    if book and book.status == "published" and not publish:
        raise ValidationError("Already published.")
    if publish and not all(
        fields.get(f) for f in ("root_cause", "fix", "steps_taken", "verification")
    ):
        raise ValidationError("Provide root cause, steps, fix and verification.")
    book, _ = Workbook.objects.update_or_create(
        issue=i,
        defaults={
            **fields,
            "author": book.author if book else actor,
            "status": "published" if publish else "draft",
        },
    )
    log(i, actor, "workbook_published" if publish else "workbook_drafted")
    return {"workbook_id": book.pk, "issue_key": i.key, "status": book.status}


class Promotion(Strict):
    topic = s.CharField(max_length=120)
    sections = s.ListField(
        child=s.ChoiceField(choices=list(Draft().fields)),
        required=False,
        allow_empty=False,
    )


@transaction.atomic
def promote(actor, key, data):
    i = find_issue(actor, key, lock=True)
    authorize(actor, i, ("maintainer",))
    fields = validate(Promotion, data)
    b = Workbook.objects.filter(issue=i, status="published").first()
    if not b:
        raise ValidationError("Publish first.")
    import json

    def markdown(value):
        return (
            value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
        )

    content = "\n\n".join(
        f"## {k}\n{markdown(getattr(b, k))}"
        for k in fields.get("sections", Draft().fields)
        if getattr(b, k)
    )
    entry = RunbookEntry.objects.create(
        workbook=b, promoted_by=actor, topic=fields["topic"], content=content
    )
    log(i, actor, "promoted")
    return {"id": entry.pk, "topic": entry.topic}


def project(actor, slug, roles=TEAM):
    app = App.objects.filter(slug=slug).first()
    if not app:
        raise NotFound()
    require_app_role(actor=actor, app=app, allowed_roles=roles)
    return app


class Document(Strict):
    title = s.CharField(max_length=255)
    markdown = s.CharField(max_length=500000, trim_whitespace=False)


@transaction.atomic
def store_doc(app, title, markdown, path=""):
    if path:
        doc, _ = AppDoc.objects.update_or_create(
            app=app, path=path, defaults=dict(title=title, markdown=markdown)
        )
        doc.sections.all().delete()
    else:
        doc = AppDoc.objects.create(app=app, title=title, markdown=markdown)
    heading = title
    chunks = re.split(r"(?m)^#{1,6}[ \t]+(.+)$", markdown)
    sections = []
    for index, chunk in enumerate(chunks):
        if index % 2:
            heading = chunk.strip()
        elif chunk.strip():
            sections.append(DocSection(doc=doc, heading=heading, content=chunk.strip()))
    DocSection.objects.bulk_create(sections)
    return doc


def ranked(qs, query, *fields):
    if not query:
        return qs.order_by("-pk")[:40]
    vector = SearchVector(*fields, config="english")
    term = SearchQuery(query, config="english", search_type="websearch")
    return (
        qs.annotate(rank=SearchRank(vector, term))
        .filter(rank__gt=0)
        .order_by("-rank", "pk")[:40]
    )


def search(actor, query="", app=None, docs=False, mcp=False):
    apps = actor.memberships.filter(role__in=WRITERS if mcp else TEAM)
    if app:
        apps = apps.filter(app__slug=app)
    ids = apps.values("app_id")
    if docs:
        rows = ranked(
            DocSection.objects.filter(doc__app_id__in=ids).select_related("doc"),
            query,
            "heading",
            "content",
            "doc__title",
        )
        return {
            "results": [
                dict(
                    doc_title=r.doc.title,
                    heading=r.heading,
                    content=r.content,
                    doc_id=r.doc_id,
                )
                for r in rows
            ]
        }
    books = ranked(
        Workbook.objects.filter(
            issue__app_id__in=ids,
            status="published",
            **({"issue__is_sensitive": False} if mcp else {}),
        ).select_related("issue"),
        query,
        "summary",
        "issue__title",
        "root_cause",
        "fix",
        "steps_taken",
        "symptoms",
        "verification",
        "prevention_followups",
    )
    entries = ranked(
        RunbookEntry.objects.filter(
            workbook__issue__app_id__in=ids,
            **({"workbook__issue__is_sensitive": False} if mcp else {}),
        ).select_related("workbook__issue"),
        query,
        "topic",
        "content",
    )
    results = [
        dict(
            source_type="workbook",
            issue_key=b.issue.key,
            title=b.issue.title,
            **Draft(b).data,
        )
        for b in books
    ]
    results.extend(
        dict(
            source_type="runbook",
            issue_key=e.workbook.issue.key,
            topic=e.topic,
            content=e.content,
        )
        for e in entries
    )
    return {"results": results}

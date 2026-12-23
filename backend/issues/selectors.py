from django.db.models import Q, Case, When, Value, IntegerField
from rest_framework.exceptions import NotFound, ValidationError
from projects.models import AppMembership
from projects.permissions import require_app_role
from .models import Issue

TEAM = ("viewer", "developer", "maintainer")
WRITERS = ("developer", "maintainer")
CREATORS = ("reporter", *WRITERS)
PRIORITIES = ("urgent", "high", "medium", "low", "none")
PUBLIC = {
    "triage": "received",
    "backlog": "received",
    "todo": "received",
    "in_progress": "in_progress",
    "in_review": "in_progress",
    "done": "resolved",
    "cancelled": "resolved",
}


def visible(actor, *, team_only=False):
    if not actor.is_authenticated or not actor.is_active:
        return Issue.objects.none()
    roles = AppMembership.objects.filter(user=actor)
    access = Q(app_id__in=roles.filter(role__in=TEAM).values("app_id"))
    if not team_only:
        access |= Q(
            reporter=actor, app_id__in=roles.filter(role="reporter").values("app_id")
        )
    return Issue.objects.filter(access)


def find_issue(actor, key, *, lock=False):
    qs = visible(actor)
    if lock:
        qs = qs.select_for_update()
    try:
        return qs.get(key=key)
    except Issue.DoesNotExist:
        raise NotFound("Issue not found.")


def list_issues(
    actor,
    app=None,
    *,
    mine=False,
    status=None,
    priority=None,
    label=None,
    assignee=None,
    search=None,
    sort="newest",
    page=1,
    limit=25,
    mcp=False,
):
    qs = visible(actor, team_only=mine)
    reporter = False
    if app:
        membership = actor.memberships.filter(app__slug=app).first()
        if not membership:
            raise NotFound()
        reporter = membership.role == "reporter"
        qs = qs.filter(app_id=membership.app_id)
    elif not mine:
        qs = visible(actor, team_only=True)
    if mcp:
        qs = qs.filter(
            is_sensitive=False,
            app_id__in=actor.memberships.filter(role__in=WRITERS).values("app_id"),
        )
    if mine:
        qs = qs.filter(assignee=actor)
        sort = "priority"
    if reporter and (priority or label or assignee or sort not in ("newest", "oldest")):
        raise ValidationError("Unsupported reporter filter.")
    if status:
        qs = (
            qs.filter(status__in=[k for k, v in PUBLIC.items() if v == status])
            if reporter
            else qs.filter(status=status)
        )
    if priority:
        qs = qs.filter(priority=priority)
    if label:
        qs = qs.filter(labels__contains=[label])
    if assignee:
        qs = qs.filter(assignee__email__iexact=assignee)
    if search:
        qs = qs.filter(
            Q(title__icontains=search)
            | Q(key__icontains=search)
            | Q(description__icontains=search)
        )
    rank = Case(
        *[When(priority=p, then=Value(i)) for i, p in enumerate(PRIORITIES)],
        default=5,
        output_field=IntegerField(),
    )
    orders = {
        "priority": rank,
        "newest": "-created_at",
        "oldest": "created_at",
        "due": "due_date",
        "updated": "-updated_at",
    }
    if sort not in orders or not 1 <= limit <= 100 or not 1 <= page <= 100000:
        raise ValidationError("Invalid sort or pagination.")
    rows = qs.select_related("app", "assignee", "reporter", "parent_issue").order_by(
        orders[sort], "-id"
    )
    return {
        "count": qs.count(),
        "page": page,
        "issues": [
            summary(i, reporter) for i in rows[(page - 1) * limit : page * limit]
        ],
    }


def summary(i, reporter=False):
    data = dict(
        key=i.key,
        app=i.app.slug,
        title=i.title,
        issue_type=i.issue_type,
        created_at=i.created_at,
        status=PUBLIC[i.status] if reporter else i.status,
    )
    if not reporter:
        data.update(
            priority=i.priority,
            assignee=i.assignee.email if i.assignee else None,
            labels=i.labels,
            is_incident=i.is_incident,
            is_sensitive=i.is_sensitive,
            due_date=i.due_date,
            severity=i.severity,
            incident_state=i.incident_state,
            parent=i.parent_issue.key if i.parent_issue_id else None,
        )
    return data


def detail(actor, key):
    i = find_issue(actor, key)
    role = require_app_role(actor=actor, app=i.app, allowed_roles=(*TEAM, "reporter"))
    reporter = role == "reporter"
    data = summary(i, reporter)
    comments = i.comments.select_related("author").order_by("id")
    files = i.attachments.all()
    if reporter:
        comments = comments.filter(visibility="public")
        files = files.filter(internal=False)
    else:
        book = getattr(i, "workbook", None)
        data.update(
            reporter=i.reporter.email,
            acknowledged_at=i.acknowledged_at,
            escalated_at=i.escalated_at,
            resolved_at=i.resolved_at,
            activity=list(
                i.activity_logs.values(
                    "actor_id", "action", "old_value", "new_value", "created_at"
                )
            ),
            relations=list(i.relations.values("kind", "target__key")),
            sub_issues=list(i.sub_issues.values_list("key", flat=True)),
            timeline=list(
                i.timeline.values("phase", "author_id", "body", "created_at")
            ),
            workbook={"id": book.pk, "summary": book.summary, "status": book.status}
            if book
            and (
                book.status == "published"
                or book.author_id == actor.pk
                or role == "maintainer"
            )
            else None,
        )
    data.update(
        description=i.description,
        affected_url=i.affected_url,
        comments=[
            dict(
                id=c.id,
                author=c.author.full_name,
                visibility=c.visibility,
                body=c.body,
                created_at=c.created_at,
            )
            for c in comments
        ],
        attachments=list(files.values("id", "name", "comment_id")),
    )
    return data

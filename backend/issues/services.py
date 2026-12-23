from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from accounts.models import User
from projects.models import App
from projects.permissions import require_app_role
from .models import Issue, ActivityLog, Comment, Attachment, IssueRelation
from .selectors import CREATORS, WRITERS, find_issue
from .serializers import validate, Create, Changes, Message, Decision

MOVES = {
    "backlog": ["todo"],
    "todo": ["backlog", "in_progress"],
    "in_progress": ["todo", "in_review"],
    "in_review": ["in_progress", "done"],
}


def log(issue, actor, action, old=None, new=None, *, public=False, body=""):
    from notifications.services import queue_event

    event = ActivityLog.objects.create(
        issue=issue, actor=actor, action=action, old_value=old, new_value=new
    )
    queue_event(event, public=public, body=body)


def authorize(actor, i, roles):
    return require_app_role(actor=actor, app=i.app, allowed_roles=roles)


@transaction.atomic
def create_issue(actor, app, data):
    fields = validate(Create, data)
    try:
        project = App.objects.select_for_update().get(slug=app)
    except App.DoesNotExist:
        raise NotFound()
    require_app_role(actor=actor, app=project, allowed_roles=CREATORS)
    project.issue_seq += 1
    project.save(update_fields=["issue_seq"])
    issue = Issue.objects.create(
        app=project,
        sequence_number=project.issue_seq,
        key=f"{project.key_prefix}-{project.issue_seq}",
        reporter=actor,
        **fields,
    )
    log(issue, actor, "created")
    return issue


def related(actor, i, key):
    other = find_issue(actor, key)
    if other.app_id != i.app_id or other.pk == i.pk:
        raise ValidationError("Choose another issue in this app.")
    return other


@transaction.atomic
def update_issue(actor, key, data):
    changes = validate(Changes, data)
    if not changes:
        raise ValidationError("No changes.")
    if "parent" in changes:
        # Serialize changes to the app's hierarchy before walking ancestors.
        App.objects.select_for_update().get(pk=find_issue(actor, key).app_id)
    i = find_issue(actor, key, lock=True)
    role = authorize(actor, i, WRITERS)
    if role == "developer" and (
        i.assignee_id != actor.pk
        or changes.keys() - {"status", "labels", "title", "description"}
    ):
        raise PermissionDenied()
    if "status" in changes:
        if changes["status"] not in MOVES.get(i.status, []):
            raise ValidationError(
                "Invalid transition. Use triage or reopen where applicable."
            )
        if changes["status"] == "done":
            if i.is_incident and i.incident_state != "resolved":
                raise ValidationError("Resolve incident first.")
            i.resolved_at = timezone.now()
    if changes.get("assignee"):
        assignee = User.objects.filter(
            email=changes["assignee"].lower(),
            is_active=True,
            is_email_verified=True,
            memberships__app=i.app,
            memberships__role__in=WRITERS,
        ).first()
        if not assignee:
            raise ValidationError(
                "Choose an active developer or maintainer in this app."
            )
        changes["assignee"] = assignee
        if i.status == "triage":
            changes["status"] = "todo"
    if "parent" in changes:
        parent = changes.pop("parent")
        node = changes["parent_issue"] = related(actor, i, parent) if parent else None
        while node:
            if node.pk == i.pk:
                raise ValidationError("Circular parent.")
            node = node.parent_issue
    old = {}
    new = {}
    for field, value in changes.items():
        before = getattr(i, field)
        if before == value:
            continue

        def stored(v):
            if field in ("assignee", "parent_issue"):
                return v.pk if v else None
            if field == "due_date" and v:
                return v.isoformat()
            return v

        old[field] = stored(before)
        new[field] = stored(value)
        setattr(i, field, value)
    if new:
        i.save()
        log(i, actor, "updated", old, new, public="status" in new)
    return i


@transaction.atomic
def decide(actor, key, data):
    fields = validate(Decision, data)
    action = fields["action"]
    i = find_issue(actor, key, lock=True)
    role = authorize(actor, i, CREATORS if action == "reopen" else ("maintainer",))
    previous = i.status
    if action == "reopen":
        if role != "maintainer" and actor.pk != i.reporter_id:
            raise PermissionDenied()
        if i.status not in ("done", "cancelled"):
            raise ValidationError("Issue is open.")
        i.status = "triage"
        i.resolved_at = None
        i.relations.filter(kind="duplicate_of").delete()
    else:
        if action in ("accept", "decline", "merge"):
            if i.status != "triage" or (
                i.is_incident and i.incident_state != "resolved"
            ):
                raise ValidationError("Requires triage without an active incident.")
            i.status = "backlog" if action == "accept" else "cancelled"
            if i.status == "cancelled":
                i.resolved_at = timezone.now()
        if action in ("merge", "related", "blocks"):
            target = related(actor, i, fields.get("target", ""))
            if action == "merge" and target.status == "cancelled":
                raise ValidationError("Cannot merge into cancelled issue.")
            IssueRelation.objects.get_or_create(
                source=i,
                target=target,
                kind="duplicate_of" if action == "merge" else action,
            )
    i.save()
    log(
        i,
        actor,
        action,
        {"status": previous},
        {"status": i.status, **fields},
        public=previous != i.status,
    )
    return i


@transaction.atomic
def add_comment(actor, key, data):
    fields = validate(Message, data)
    i = find_issue(actor, key, lock=True)
    role = authorize(actor, i, CREATORS)
    if role == "reporter" and fields["visibility"] != "public":
        raise PermissionDenied()
    comment = Comment.objects.create(issue=i, author=actor, **fields)
    log(
        i,
        actor,
        "comment",
        new={"comment_id": comment.pk},
        public=comment.visibility == "public",
        body=comment.body,
    )
    return dict(comment_id=comment.pk, issue_key=i.key, visibility=comment.visibility)


@transaction.atomic
def upload(actor, key, file, comment_id=None, internal=False):
    i = find_issue(actor, key, lock=True)
    role = authorize(actor, i, CREATORS)
    if not file or not 0 < file.size <= 5242880:
        raise ValidationError("Expected a file up to 5 MiB.")
    comment = None
    if comment_id:
        comment = i.comments.filter(pk=comment_id, author=actor).first()
        if not comment:
            raise NotFound()
        internal = internal or comment.visibility == "internal"
    if role == "reporter" and internal:
        raise PermissionDenied()
    item = Attachment.objects.create(
        issue=i,
        comment=comment,
        internal=internal,
        name=file.name,
        author=actor,
        content=file.read(),
    )
    log(i, actor, "attachment", new={"attachment": item.pk}, public=not internal)
    return item.pk

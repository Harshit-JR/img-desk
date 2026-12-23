import re
from django.db import transaction
from django.utils import timezone
from django.conf import settings
from django.core.mail import send_mail
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from projects.models import AppMembership
from .models import Notification


def audience(issue):
    return AppMembership.objects.filter(
        app=issue.app, user__is_active=True, user__is_email_verified=True
    ).select_related("user")


def queue_event(event, *, public, body):
    i = event.issue
    mentions = {
        name.lower() for name in re.findall(r"@([\w.+-]+@[\w.-]+\.[a-zA-Z]+)", body)
    }
    ids = []
    for m in audience(i):
        reporter = m.role == "reporter"
        if reporter and (i.reporter_id != m.user_id or not public):
            continue
        ids.append(m.user_id)
        if m.user_id == event.actor_id:
            continue
        kind = None
        if not reporter and event.action.startswith("incident"):
            kind = event.action
        if m.user_id in (i.assignee_id, i.reporter_id):
            if event.action == "comment":
                kind = "reply"
            if (event.new_value or {}).get("status") and event.action != "created":
                kind = "status"
            if "assignee" in (event.new_value or {}) and m.user_id == i.assignee_id:
                kind = "assignment"
        if m.user.email.lower() in mentions:
            kind = "mention"
        if kind:
            Notification.objects.create(
                recipient=m.user, event=event, internal=not public, kind=kind
            )
    # Only invalidate the client's cache. Authorized GETs fetch all content.
    transaction.on_commit(lambda: broadcast(ids), robust=True)


def broadcast(ids):
    layer = get_channel_layer()
    for pk in ids:
        async_to_sync(layer.group_send)(f"user.{pk}", {"type": "refresh"})


def permitted(user):
    from django.db.models import Q

    roles = AppMembership.objects.filter(user=user)
    return Notification.objects.filter(
        recipient=user, recipient__is_active=True, recipient__is_email_verified=True
    ).filter(
        Q(event__issue__app_id__in=roles.exclude(role="reporter").values("app_id"))
        | Q(
            internal=False,
            event__issue__reporter=user,
            event__issue__app_id__in=roles.filter(role="reporter").values("app_id"),
        )
    )


@transaction.atomic
def deliver(pk):
    n = (
        Notification.objects.select_for_update()
        .select_related("recipient", "event__issue")
        .filter(pk=pk, sent_at=None)
        .first()
    )
    if n and permitted(n.recipient).filter(pk=n.pk).exists():
        send_mail(
            "IMG Desk update",
            f"Check {n.event.issue.key} in IMG Desk for an update.",
            settings.DEFAULT_FROM_EMAIL,
            [n.recipient.email],
        )
    if n:
        n.sent_at = timezone.now()
        n.save(update_fields=["sent_at"])

from datetime import timedelta
from celery import shared_task
from django.db import transaction
from django.utils import timezone
from issues.models import Issue
from .services import record


@shared_task
def escalate():
    pending = Issue.objects.filter(
        is_incident=True, acknowledged_at=None, escalated_at=None
    ).exclude(incident_state="resolved")
    for pk in pending.values_list("pk", flat=True):
        with transaction.atomic():
            issue = pending.select_for_update().filter(pk=pk).first()
            if not issue:
                continue
            start = issue.timeline.first()
            if (
                start
                and start.created_at
                + timedelta(minutes=issue.app.incident_escalation_minutes)
                <= timezone.now()
            ):
                issue.escalated_at = timezone.now()
                record(issue, None, "escalate", "Acknowledgement overdue")

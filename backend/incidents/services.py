from django.db import transaction
from django.utils import timezone
from rest_framework import serializers as s
from rest_framework.exceptions import ValidationError
from issues.models import Issue
from issues.services import authorize, log
from issues.selectors import find_issue, WRITERS
from issues.serializers import Strict, validate
from .models import IncidentUpdate


class Update(Strict):
    action = s.ChoiceField(
        choices=["start", "acknowledge", "update", "escalate", "close"]
    )
    severity = s.ChoiceField(choices=Issue.Severity.choices, required=False)
    phase = s.ChoiceField(choices=Issue.IncidentState.choices, required=False)
    body = s.CharField(max_length=10000, required=False)


def record(i, actor, action, body):
    i.save()
    IncidentUpdate.objects.create(
        issue=i, author=actor, phase=i.incident_state, body=body
    )
    log(
        i,
        actor,
        "incident_" + action,
        new={"phase": i.incident_state, "status": i.status},
        public=False,
        body=body,
    )


@transaction.atomic
def change(actor, key, data):
    fields = validate(Update, data)
    action = fields["action"]
    i = find_issue(actor, key, lock=True)
    authorize(
        actor, i, WRITERS if action in ("acknowledge", "update") else ("maintainer",)
    )
    now = timezone.now()
    if action == "start":
        if (
            i.is_incident
            or i.status in ("done", "cancelled")
            or not fields.get("severity")
        ):
            raise ValidationError("Choose an open issue and severity.")
        i.is_incident = True
        i.severity = fields["severity"]
        i.status = "in_progress"
        i.incident_state = "investigating"
    elif not i.is_incident or i.incident_state == "resolved":
        raise ValidationError("Requires an active incident.")
    elif action == "acknowledge":
        if i.acknowledged_at:
            raise ValidationError("Already acknowledged.")
        i.acknowledged_at = now
        i.acknowledged_by = actor
    elif action == "escalate":
        if i.escalated_at:
            raise ValidationError("Already escalated.")
        i.escalated_at = now
    elif action == "update":
        phase = fields.get("phase", i.incident_state)
        phases = ["investigating", "identified", "monitoring"]
        if (
            not fields.get("body")
            or phase not in phases
            or phases.index(phase) - phases.index(i.incident_state) not in (0, 1)
        ):
            raise ValidationError(
                "Supply a message and stay in phase or advance one step."
            )
        i.incident_state = phase
    else:
        if i.incident_state != "monitoring" or not hasattr(i, "workbook"):
            raise ValidationError("Monitoring and a linked workbook are required.")
        i.incident_state = "resolved"
        i.status = "done"
        i.resolved_at = now
    record(i, actor, action, fields.get("body", action))
    return {"key": i.key, "phase": i.incident_state}

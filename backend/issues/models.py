from django.conf import settings
from django.db import models

from projects.models import App


class Issue(models.Model):
    class IssueType(models.TextChoices):
        BUG = "bug", "Bug"
        CONTENT_UPDATE = "content_update", "Content Update"
        USER_DATA_CHANGE = "user_data_change", "User Data Change"
        FEATURE_REQUEST = "feature_request", "Feature Request"
        OUTAGE = "outage", "Outage"

    class Status(models.TextChoices):
        TRIAGE = "triage", "Triage"
        BACKLOG = "backlog", "Backlog"
        TODO = "todo", "Todo"
        IN_PROGRESS = "in_progress", "In Progress"
        IN_REVIEW = "in_review", "In Review"
        DONE = "done", "Done"
        CANCELLED = "cancelled", "Cancelled"

    class Priority(models.TextChoices):
        URGENT = "urgent", "Urgent"
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"
        NONE = "none", "None"

    class Severity(models.TextChoices):
        SEV1 = "SEV1", "SEV1"
        SEV2 = "SEV2", "SEV2"
        SEV3 = "SEV3", "SEV3"

    class IncidentState(models.TextChoices):
        INVESTIGATING = "investigating", "Investigating"
        IDENTIFIED = "identified", "Identified"
        MONITORING = "monitoring", "Monitoring"
        RESOLVED = "resolved", "Resolved"

    app = models.ForeignKey(
        App,
        on_delete=models.PROTECT,
        related_name="issues",
    )

    sequence_number = models.PositiveIntegerField()

    key = models.CharField(
        max_length=21,
        unique=True,
    )

    title = models.CharField(max_length=255)

    description = models.TextField()

    issue_type = models.CharField(
        max_length=30,
        choices=IssueType.choices,
    )

    affected_url = models.URLField(
        max_length=1000,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.TRIAGE,
    )

    priority = models.CharField(
        max_length=15,
        choices=Priority.choices,
        default=Priority.NONE,
    )

    labels = models.JSONField(
        default=list,
        blank=True,
    )

    is_sensitive = models.BooleanField(default=False)

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="reported_issues",
    )

    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_issues",
    )

    parent_issue = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sub_issues",
    )

    due_date = models.DateField(
        null=True,
        blank=True,
    )

    is_incident = models.BooleanField(default=False)

    severity = models.CharField(
        max_length=10,
        choices=Severity.choices,
        blank=True,
        default="",
    )

    incident_state = models.CharField(
        max_length=20,
        choices=IncidentState.choices,
        blank=True,
        default="",
    )

    acknowledged_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    acknowledged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="acknowledged_incidents",
    )

    escalated_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "issues"

        ordering = ["-created_at", "-id"]

        constraints = [
            models.UniqueConstraint(
                fields=["app", "sequence_number"],
                name="unique_issue_sequence_per_app",
            ),
            models.CheckConstraint(
                condition=models.Q(sequence_number__gt=0),
                name="issue_sequence_greater_than_zero",
            ),
        ]

        indexes = [
            models.Index(
                fields=["app", "status", "priority"],
            ),
            models.Index(
                fields=["assignee", "status"],
            ),
            models.Index(
                fields=["reporter", "-created_at"],
            ),
        ]

    def __str__(self):
        return f"{self.key}-{self.title}"


class ActivityLog(models.Model):
    issue = models.ForeignKey(
        Issue, on_delete=models.CASCADE, related_name="activity_logs"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True
    )
    action = models.CharField(max_length=50)
    old_value = models.JSONField(null=True)
    new_value = models.JSONField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "activity_logs"
        ordering = ["-created_at", "-id"]


class Comment(models.Model):
    issue = models.ForeignKey(Issue, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    visibility = models.CharField(
        max_length=10, choices=[("internal", "Internal"), ("public", "Public")]
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "comments"


class Attachment(models.Model):
    issue = models.ForeignKey(
        Issue, on_delete=models.CASCADE, related_name="attachments"
    )
    comment = models.ForeignKey(Comment, null=True, on_delete=models.CASCADE)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    name = models.CharField(max_length=255)
    content = models.BinaryField()
    internal = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class IssueRelation(models.Model):
    source = models.ForeignKey(
        Issue, on_delete=models.CASCADE, related_name="relations"
    )
    target = models.ForeignKey(Issue, on_delete=models.PROTECT, related_name="incoming")
    kind = models.CharField(max_length=20)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["source", "target", "kind"], name="unique_issue_link"
            )
        ]

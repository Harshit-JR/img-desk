from django.db import models
from django.conf import settings


class App(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=50, unique=True)
    key_prefix = models.CharField(max_length=10, unique=True)

    description = models.TextField(blank=True)
    issue_seq = models.PositiveIntegerField(default=0)
    git_repo_url = models.URLField(max_length=500, blank=True)
    git_default_branch = models.CharField(
        max_length=100,
        default="main",
    )

    incident_escalation_minutes = models.PositiveIntegerField(
        default=15,
    )
    last_doc_synced_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "apps"

    def __str__(self):
        return self.name


class AppMembership(models.Model):
    class Role(models.TextChoices):
        REPORTER = "reporter", "Reporter"
        VIEWER = "viewer", "Viewer"
        DEVELOPER = "developer", "Developer"
        MAINTAINER = "maintainer", "Maintainer"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="memberships",
    )

    app = models.ForeignKey(
        App,
        on_delete=models.CASCADE,
        related_name="memberships",
    )

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "app_memberships"

        constraints = [
            models.UniqueConstraint(
                fields=["user", "app"],
                name="unique_user_app_membership",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    role__in=[
                        "reporter",
                        "viewer",
                        "developer",
                        "maintainer",
                    ]
                ),
                name="valid_app_membership_role",
            ),
        ]

    def __str__(self):
        return f"{self.user.email}-{self.app.name}-{self.role}"


class WorkspaceSettings(models.Model):
    name = models.CharField(max_length=100, default="IMG Desk")
    default_escalation_minutes = models.PositiveIntegerField(default=15)

from django.db import models
from django.conf import settings


class Workbook(models.Model):
    issue = models.OneToOneField(
        "issues.Issue", on_delete=models.PROTECT, related_name="workbook"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="workbooks"
    )
    status = models.CharField(max_length=10, default="draft")
    summary = models.TextField()
    symptoms = models.TextField(blank=True)
    root_cause = models.TextField(blank=True)
    affected_components = models.JSONField(default=list)
    steps_taken = models.TextField(blank=True)
    fix = models.TextField(blank=True)
    verification = models.TextField(blank=True)
    prevention_followups = models.TextField(blank=True)
    links = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)


class RunbookEntry(models.Model):
    workbook = models.ForeignKey(
        Workbook, on_delete=models.PROTECT, related_name="entries"
    )
    topic = models.CharField(max_length=120)
    content = models.TextField()
    promoted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)


class AppDoc(models.Model):
    app = models.ForeignKey(
        "projects.App", on_delete=models.CASCADE, related_name="docs"
    )
    title = models.CharField(max_length=255)
    path = models.CharField(max_length=500, blank=True)
    markdown = models.TextField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["app", "path"],
                condition=~models.Q(path=""),
                name="unique_import_path",
            )
        ]


class DocSection(models.Model):
    doc = models.ForeignKey(AppDoc, on_delete=models.CASCADE, related_name="sections")
    heading = models.TextField()
    content = models.TextField()

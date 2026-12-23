from django.db import models
from django.conf import settings


class IncidentUpdate(models.Model):
    issue = models.ForeignKey(
        "issues.Issue", on_delete=models.CASCADE, related_name="timeline"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True
    )
    phase = models.CharField(max_length=20)
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "incident_updates"
        ordering = ["created_at", "id"]

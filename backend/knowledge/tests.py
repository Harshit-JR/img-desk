from django.test import TestCase
from django.utils import timezone
from datetime import timedelta
from rest_framework.exceptions import PermissionDenied, ValidationError
from projects.models import App
from issues.tests import member, REPORT
from issues.services import create_issue
from incidents.services import change
from incidents.tasks import escalate
from .services import workbook, promote, search, store_doc
from .tasks import import_repo
from unittest.mock import patch


class Recovery(TestCase):
    def setUp(self):
        self.app = App.objects.create(
            name="Chakra",
            slug="chakra",
            key_prefix="CHK",
            git_repo_url="https://github.com/example/test",
        )
        self.r, self.m, self.d = [
            member(self.app, r) for r in ("reporter", "maintainer", "developer")
        ]
        self.issue = create_issue(self.r, "chakra", REPORT)
        self.key = self.issue.key
        change(self.m, self.key, {"action": "start", "severity": "SEV1"})

    def test_deadline(self):
        self.issue.timeline.update(created_at=timezone.now() - timedelta(hours=1))
        escalate()
        escalate()
        self.assertEqual(
            self.issue.activity_logs.filter(action="incident_escalate").count(), 1
        )

    def test_close_and_search(self):
        change(self.d, self.key, {"action": "acknowledge"})
        for phase in ("identified", "monitoring"):
            change(
                self.d,
                self.key,
                {"action": "update", "phase": phase, "body": "Testing"},
            )
        with self.assertRaises(ValidationError):
            change(self.m, self.key, {"action": "close"})
        data = dict(
            summary="nginx",
            fix="restart",
            root_cause="stale",
            steps_taken="inspect",
            verification="healthy",
        )
        workbook(self.d, self.key, data, publish=True)
        with self.assertRaises(PermissionDenied):
            change(self.d, self.key, {"action": "close"})
        change(self.m, self.key, {"action": "close"})
        promote(self.m, self.key, {"topic": "Server"})
        self.assertEqual(len(search(self.d, "nginx")["results"]), 2)
        self.assertFalse(search(self.r, "nginx")["results"])
        store_doc(self.app, "manual", "# Proxy\nnginx")
        self.assertEqual(
            search(self.m, "nginx", docs=True)["results"][0]["heading"], "Proxy"
        )

    @patch(
        "knowledge.tasks.fetch",
        side_effect=[
            '{"tree":[{"type":"blob","path":"README.md"}],"sha":"123"}',
            "# Install\nuse pip",
        ],
    )
    def test_git(self, fetch):
        import_repo(self.app.pk)
        self.assertEqual(self.app.docs.get().sections.get().heading, "Install")

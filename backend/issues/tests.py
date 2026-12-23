from django.test import TestCase, TransactionTestCase
from django.db import connections
from concurrent.futures import ThreadPoolExecutor
from accounts.models import User
from projects.models import App, AppMembership
from rest_framework.test import APIClient
from .services import create_issue
from .models import Issue

REPORT = {"title": "broken", "description": "502", "issue_type": "bug"}


def member(app, role):
    user = User.objects.create_user(f"{role}@example.com", role, is_email_verified=True)
    AppMembership.objects.create(user=user, app=app, role=role)
    return user


class Flow(TestCase):
    def setUp(self):
        self.app = App.objects.create(name="Chakra", slug="chakra", key_prefix="CHK")
        self.r, self.m, self.d, self.v = [
            member(self.app, r)
            for r in ("reporter", "maintainer", "developer", "viewer")
        ]
        self.api = APIClient()
        self.issue = create_issue(self.r, "chakra", REPORT)

    def call(self, u, path, data=None, code=200, method="post"):
        self.api.force_authenticate(u)
        url = "/api/issues/CHK-1/" + path
        response = (
            self.api.get(url)
            if data is None
            else getattr(self.api, method)(url, data, format="json")
        )
        self.assertEqual(response.status_code, code, response.content)
        return response.data

    def test_workflow(self):
        self.call(self.v, "comments/", {"body": "no", "visibility": "public"}, 403)
        self.call(
            self.m, "comments/", {"body": "secret", "visibility": "internal"}, 201
        )
        self.call(self.r, "comments/", {"body": "hello", "visibility": "public"}, 201)
        self.call(self.m, "", {"assignee": self.d.email}, method="patch")
        self.call(self.d, "", {"is_sensitive": True}, 403, "patch")
        for state in ["in_progress", "in_review", "done"]:
            self.call(self.d, "", {"status": state}, method="patch")
        result = self.call(self.r, "")
        self.assertEqual(result["status"], "resolved")
        self.assertNotIn("priority", result)
        self.assertNotIn("secret", str(result))
        self.call(self.r, "actions/", {"action": "reopen"})
        self.call(User.objects.create_user("none@example.com", "none"), "", code=404)

    def test_attachment(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        self.api.force_authenticate(self.m)
        url = "/api/issues/CHK-1/attachments/"
        resp = self.api.post(
            url, {"file": SimpleUploadedFile("a.txt", b"private"), "internal": True}
        )
        self.assertEqual(resp.status_code, 201)
        self.api.force_authenticate(self.r)
        self.assertEqual(
            self.api.get(url + str(resp.data["id"]) + "/").status_code, 404
        )


class ConcurrentKeys(TransactionTestCase):
    def test_two_requests(self):
        app = App.objects.create(name="Alpha", slug="alpha", key_prefix="A")
        reporter = member(app, "reporter")

        def submit(_):
            try:
                return create_issue(reporter, "alpha", REPORT).sequence_number
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(submit, range(2))), [1, 2])
        self.assertEqual(Issue.objects.count(), 2)

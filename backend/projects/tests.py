from django.test import TestCase
from accounts.models import User
from .models import App, AppMembership
from rest_framework.test import APIClient


class Workspace(TestCase):
    def test_isolation(self):
        admin = User.objects.create_user(
            "admin@example.com",
            "Admin",
            is_workspace_admin=True,
            is_email_verified=True,
        )
        user = User.objects.create_user(
            "user@example.com", "User", is_email_verified=True
        )
        api = APIClient()
        api.force_authenticate(admin)
        self.assertEqual(
            api.patch(
                "/api/workspace/settings/",
                {"default_escalation_minutes": 20},
                format="json",
            ).status_code,
            200,
        )
        root = "/api/workspace/apps/"
        for slug in ["alpha", "beta"]:
            self.assertEqual(
                api.post(
                    root, dict(slug=slug, name=slug, key_prefix=slug.upper())
                ).status_code,
                201,
            )
        self.assertEqual(
            api.put(
                root + "alpha/memberships/", {"user_id": user.pk, "role": "developer"}
            ).status_code,
            200,
        )
        self.assertEqual(api.get("/api/apps/alpha/issues/").status_code, 404)
        api.force_authenticate(user)
        response = api.patch(
            "/api/auth/me/",
            {"full_name": "New name", "is_workspace_admin": True},
            format="json",
        )
        self.assertEqual(response.data["full_name"], "New name")
        self.assertFalse(response.data["is_workspace_admin"])
        self.assertEqual(api.get(root).status_code, 403)
        self.assertEqual(api.get("/api/apps/beta/issues/").status_code, 404)
        self.assertEqual(api.get("/api/apps/alpha/issues/").status_code, 200)
        self.assertEqual(
            api.get("/api/auth/me/").data["memberships"][0]["app_slug"], "alpha"
        )

    def test_demo(self):
        from django.core.management import call_command
        from unittest.mock import patch
        import os

        with patch.dict(os.environ, DESK_DEMO_PASSWORD="only-for-test-suite"):
            call_command("seed_desk")
            call_command("seed_desk")
        self.assertEqual(App.objects.count(), 2)
        self.assertEqual(AppMembership.objects.count(), 7)

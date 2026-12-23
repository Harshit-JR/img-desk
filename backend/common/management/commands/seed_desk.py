import os
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from accounts.models import User
from projects.models import App, AppMembership
from issues.services import create_issue, update_issue
from knowledge.services import store_doc, workbook


class Command(BaseCommand):
    help = "Seed isolated local demo apps. Never edits existing user credentials."

    @transaction.atomic
    def handle(self, **options):
        password = os.getenv("DESK_DEMO_PASSWORD", "")
        if len(password) < 14:
            raise CommandError(
                "Set DESK_DEMO_PASSWORD to a private 14+ character test password."
            )
        apps = []
        for name in ("alpha", "beta"):
            app, new = App.objects.get_or_create(
                slug="desk-demo-" + name,
                defaults={
                    "name": "Desk Demo " + name,
                    "key_prefix": "DEMO" + name.upper(),
                },
            )
            if not new:
                if name == "alpha" and app.issues.exists():
                    self.stdout.write("Demo already exists.")
                    return
                raise CommandError("Demo slug in use.")
            apps.append(app)
        people = {}
        for name in [
            "reporter",
            "second",
            "developer",
            "maintainer",
            "viewer",
            "admin",
            "unassigned",
        ]:
            email = f"{name}@desk.example"
            if User.objects.filter(email=email).exists():
                raise CommandError("Demo email in use.")
            user = people[name] = User.objects.create_user(
                email,
                name,
                password,
                is_email_verified=True,
                is_workspace_admin=name == "admin",
            )
            if name not in ["admin", "unassigned"]:
                AppMembership.objects.create(
                    user=user,
                    app=apps[0],
                    role="reporter" if name == "second" else name,
                )
        AppMembership.objects.create(
            user=people["developer"], app=apps[1], role="viewer"
        )
        AppMembership.objects.create(
            user=people["maintainer"], app=apps[1], role="maintainer"
        )
        for name in ["reporter", "second"]:
            item = create_issue(
                people[name],
                apps[0].slug,
                dict(
                    title="Demo gateway " + name,
                    description="Upstream returned 502",
                    issue_type="bug",
                ),
            )
            update_issue(
                people["maintainer"], item.key, {"assignee": people["developer"].email}
            )
            update_issue(people["developer"], item.key, {"status": "in_progress"})
        update_issue(people["developer"], item.key, {"status": "in_review"})
        update_issue(people["developer"], item.key, {"status": "done"})
        workbook(
            people["developer"],
            item.key,
            dict(
                summary="Repair nginx gateway",
                root_cause="Stopped upstream",
                steps_taken="Check unit",
                fix="Restart upstream",
                verification="HTTP 200",
            ),
            True,
        )
        store_doc(
            apps[0], "Operations", "# nginx\nCheck upstream health before restarting."
        )
        self.stdout.write("Demo data created.")

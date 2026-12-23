import secrets
import httpx
from django.test import TransactionTestCase
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from asgiref.sync import async_to_sync
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from projects.models import App
from issues.tests import member, REPORT
from issues.services import create_issue, update_issue
from .access import digest, resolve
from .models import PersonalAccessToken
from .server import server
from config.asgi import application


class MCPTest(TransactionTestCase):
    def test_flow(self):
        app = App.objects.create(name="Demo", slug="demo", key_prefix="D")
        m = member(app, "maintainer")
        issue = create_issue(m, "demo", REPORT)
        update_issue(m, issue.key, {"assignee": m.email})
        update_issue(m, issue.key, {"status": "in_progress"})
        raw = secrets.token_urlsafe(32)
        token = PersonalAccessToken.objects.create(
            user=m, name="demo", scope="read", digest=digest(raw)
        )
        with self.assertRaises(PermissionDenied):
            resolve(token.digest, True)
        token.scope = "write"
        token.save()
        async_to_sync(self.exercise)(raw)
        token.expires_at = timezone.now()
        token.save()
        with self.assertRaises(PermissionDenied):
            resolve(token.digest)
        token.expires_at = None
        token.revoked_at = timezone.now()
        token.save()
        with self.assertRaises(PermissionDenied):
            resolve(token.digest)

    async def exercise(self, raw):
        url = "http://127.0.0.1:8000/mcp"
        async with (
            server.session_manager.run(),
            httpx.AsyncClient(
                transport=httpx.ASGITransport(app=application),
                headers={"Authorization": "Bearer " + raw},
            ) as http,
        ):
            async with streamable_http_client(url, http_client=http) as (
                reader,
                writer,
                _,
            ):
                async with ClientSession(reader, writer) as client:
                    await client.initialize()
                    self.assertEqual(len((await client.list_tools()).tools), 9)
                    await client.get_prompt("fix_issue", arguments={"issue_id": "D-1"})
                    for tool, data in [
                        ("list_apps", {}),
                        ("list_issues", {"app": "demo"}),
                        ("my_issues", {}),
                        ("get_issue", {"issue_id": "D-1"}),
                        ("search_workbooks", {"query": "bug"}),
                        ("search_docs", {"app": "demo", "query": "bug"}),
                        (
                            "add_comment",
                            {
                                "issue_id": "D-1",
                                "body": "verified",
                                "visibility": "internal",
                            },
                        ),
                        ("update_issue", {"issue_id": "D-1", "status": "in_review"}),
                        ("draft_workbook", {"issue_id": "D-1", "summary": "report"}),
                    ]:
                        result = await client.call_tool(tool, data)
                        self.assertFalse(result.isError, (tool, result.content))

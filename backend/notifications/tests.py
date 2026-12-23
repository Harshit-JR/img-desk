from django.test import TestCase, TransactionTestCase
from django.core import mail
from issues.tests import REPORT, member
from issues.services import create_issue, add_comment
from projects.models import App
from .services import permitted
from .tasks import flush


class Audience(TestCase):
    def test_recheck(self):
        app = App.objects.create(name="Solo", slug="solo", key_prefix="S")
        r = member(app, "reporter")
        d = member(app, "developer")
        issue = create_issue(r, app.slug, REPORT)
        add_comment(
            d,
            issue.key,
            dict(body="private @reporter@example.com", visibility="internal"),
        )
        self.assertFalse(permitted(r).exists())
        add_comment(d, issue.key, dict(body="public", visibility="public"))
        self.assertEqual(permitted(r).count(), 1)
        flush()
        flush()
        self.assertEqual(len(mail.outbox), 1)
        add_comment(d, issue.key, dict(body="another", visibility="public"))
        r.memberships.all().delete()
        flush()
        self.assertEqual(len(mail.outbox), 1)
        self.assertFalse(permitted(r).exists())


class SocketTest(TransactionTestCase):
    def test_socket(self):
        from asgiref.sync import async_to_sync
        from asgiref.testing import ApplicationCommunicator
        from rest_framework_simplejwt.tokens import AccessToken
        from .consumers import Updates
        from channels.layers import get_channel_layer
        import json

        u = member(
            App.objects.create(name="Test", slug="test", key_prefix="T"), "developer"
        )
        token = str(AccessToken.for_user(u))

        async def check():
            socket = ApplicationCommunicator(
                Updates.as_asgi(), {"type": "websocket", "path": "/ws/updates/"}
            )
            await socket.send_input({"type": "websocket.connect"})
            self.assertEqual(
                (await socket.receive_output(5))["type"], "websocket.accept"
            )
            await socket.send_input(
                {"type": "websocket.receive", "text": json.dumps({"access": token})}
            )
            self.assertIn("ready", (await socket.receive_output(5))["text"])
            await get_channel_layer().group_send(f"user.{u.pk}", {"type": "refresh"})
            self.assertIn("refresh", (await socket.receive_output(5))["text"])
            await socket.send_input({"type": "websocket.disconnect", "code": 1000})
            await socket.wait(5)

        async_to_sync(check)()

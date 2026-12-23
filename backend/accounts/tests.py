import re
from django.test import TestCase
from django.core import mail
from rest_framework.test import APIClient
from django.core.cache import cache


class Identity(TestCase):
    def test_account(self):
        cache.clear()
        api = APIClient()
        email = "reporter@example.test"
        password = "S3cure-sample!681"

        def send(path, **fields):
            with self.captureOnCommitCallbacks(execute=True):
                return api.post(
                    "/api/auth/" + path + "/", {"email": email, **fields}, format="json"
                )

        def code():
            return re.search(r"\d{6}", mail.outbox[-1].body)[0]

        self.assertEqual(
            send("register", full_name="one", password=password).status_code, 202
        )
        self.assertEqual(send("login", password=password).status_code, 401)
        self.assertEqual(send("verify-email", otp=code()).status_code, 200)
        old = send("login", password=password).data
        self.assertEqual(send("forgot-password").status_code, 202)
        new = "S3cure-sample!901"
        fields = dict(otp=code(), new_password=new, confirm_password=new)
        self.assertEqual(send("reset-password", **fields).status_code, 200)
        self.assertEqual(send("reset-password", **fields).status_code, 400)
        self.assertEqual(send("refresh", refresh=old["refresh"]).status_code, 401)
        self.assertEqual(send("login", password=new).status_code, 200)

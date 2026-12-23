import secrets, hashlib
from django.utils import timezone
from django.db.models import Q
from rest_framework.exceptions import PermissionDenied
from rest_framework import serializers as s
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from issues.selectors import WRITERS
from issues.serializers import validate, Strict
from .models import PersonalAccessToken as Token


def digest(raw):
    return hashlib.sha256(raw.encode()).hexdigest()


def resolve(value, write=False):
    token = (
        Token.objects.select_related("user")
        .filter(
            digest=value,
            revoked_at=None,
            user__is_active=True,
            user__is_email_verified=True,
        )
        .filter(Q(expires_at=None) | Q(expires_at__gt=timezone.now()))
        .first()
    )
    if (
        not token
        or (write and token.scope != "write")
        or not token.user.memberships.filter(role__in=WRITERS).exists()
    ):
        raise PermissionDenied()
    return token.user


class TokenInput(Strict):
    name = s.CharField(max_length=100)
    scope = s.ChoiceField(choices=["read", "write"])
    expires_at = s.DateTimeField(required=False, allow_null=True)

    def validate_expires_at(self, value):
        if value and value <= timezone.now():
            raise s.ValidationError("Choose a future date.")
        return value


@api_view(["GET", "POST"])
def tokens(request):
    if request.method == "GET":
        return Response(
            list(
                Token.objects.filter(user=request.user).values(
                    "id", "name", "scope", "created_at", "expires_at", "revoked_at"
                )
            )
        )
    if not request.user.memberships.filter(role__in=WRITERS).exists():
        raise PermissionDenied()
    raw = "desk_" + secrets.token_urlsafe(32)
    token = Token.objects.create(
        user=request.user, digest=digest(raw), **validate(TokenInput, request.data)
    )
    return Response(
        {"id": token.pk, "token": raw},
        status=201,
        headers={"Cache-Control": "no-store"},
    )


@api_view(["DELETE"])
def revoke(request, pk):
    token = get_object_or_404(Token, user=request.user, pk=pk)
    token.revoked_at = timezone.now()
    token.save(update_fields=["revoked_at"])
    return Response(status=204)

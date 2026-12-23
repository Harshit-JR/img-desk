from django.shortcuts import get_object_or_404
from rest_framework import serializers as s
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import BasePermission
from accounts.models import User
from issues.serializers import Strict, validate
from .models import App, AppMembership, WorkspaceSettings


class WorkspaceAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return (
            user.is_authenticated
            and user.is_active
            and user.is_email_verified
            and user.is_workspace_admin
        )


class AppFields(s.ModelSerializer):
    incident_escalation_minutes = s.IntegerField(
        min_value=1, max_value=1440, required=False
    )

    class Meta:
        model = App
        fields = [
            "name",
            "slug",
            "key_prefix",
            "description",
            "git_repo_url",
            "git_default_branch",
            "incident_escalation_minutes",
        ]

    def validate_key_prefix(self, value):
        if not value.isascii() or not value.isalnum() or value != value.upper():
            raise s.ValidationError("Use uppercase letters and digits.")
        if self.instance and self.instance.key_prefix != value:
            raise s.ValidationError("Prefix is permanent.")
        return value


@api_view(["GET", "POST"])
@permission_classes([WorkspaceAdmin])
def apps(request):
    if request.method == "GET":
        return Response(AppFields(App.objects.all(), many=True).data)
    item = AppFields(data=request.data)
    item.is_valid(raise_exception=True)
    options, _ = WorkspaceSettings.objects.get_or_create(pk=1)
    item.validated_data.setdefault(
        "incident_escalation_minutes", options.default_escalation_minutes
    )
    item.save()
    return Response(item.data, status=201)


@api_view(["PATCH"])
@permission_classes([WorkspaceAdmin])
def edit(request, app):
    item = AppFields(get_object_or_404(App, slug=app), data=request.data, partial=True)
    item.is_valid(raise_exception=True)
    # Avoid overwriting the issue counter during concurrent edits.
    if item.validated_data:
        App.objects.filter(pk=item.instance.pk).update(**item.validated_data)
        item.instance.refresh_from_db()
    return Response(item.data)


class Grant(Strict):
    user_id = s.IntegerField()
    role = s.ChoiceField(choices=AppMembership.Role.choices)


@api_view(["GET", "PUT"])
@permission_classes([WorkspaceAdmin])
def memberships(request, app):
    project = get_object_or_404(App, slug=app)
    if request.method == "GET":
        return Response(
            list(project.memberships.values("user_id", "role", "user__full_name"))
        )
    fields = validate(Grant, request.data)
    user = get_object_or_404(
        User, pk=fields["user_id"], is_active=True, is_email_verified=True
    )
    AppMembership.objects.update_or_create(
        app=project, user=user, defaults={"role": fields["role"]}
    )
    return Response(fields)


@api_view(["DELETE"])
@permission_classes([WorkspaceAdmin])
def revoke(request, app, pk):
    get_object_or_404(AppMembership, app__slug=app, user_id=pk).delete()
    return Response(status=204)


@api_view(["GET"])
@permission_classes([WorkspaceAdmin])
def users(request):
    return Response(
        list(
            User.objects.filter(email__icontains=request.query_params.get("q", ""))
            .order_by("email")
            .values(
                "pk",
                "email",
                "full_name",
                "is_active",
                "is_email_verified",
                "is_workspace_admin",
            )[:100]
        )
    )


class Flags(Strict):
    is_active = s.BooleanField(required=False)
    is_workspace_admin = s.BooleanField(required=False)


@api_view(["PATCH"])
@permission_classes([WorkspaceAdmin])
def flags(request, pk):
    user = get_object_or_404(
        User.objects.exclude(pk=request.user.pk),
        pk=pk,
        is_superuser=False,
        is_staff=False,
    )
    fields = validate(Flags, request.data)
    if fields:
        User.objects.filter(pk=user.pk).update(**fields)
    return Response(fields)


class SettingsFields(Strict):
    name = s.CharField(max_length=100, required=False)
    default_escalation_minutes = s.IntegerField(
        min_value=1, max_value=1440, required=False
    )


@api_view(["GET", "PATCH"])
@permission_classes([WorkspaceAdmin])
def preferences(request):
    settings, _ = WorkspaceSettings.objects.get_or_create(pk=1)
    if request.method == "PATCH":
        fields = validate(SettingsFields, request.data)
        if fields:
            WorkspaceSettings.objects.filter(pk=1).update(**fields)
            settings.refresh_from_db()
    return Response(SettingsFields(settings).data)

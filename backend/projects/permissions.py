from rest_framework.exceptions import PermissionDenied
from .models import AppMembership


def get_app_role(*, actor, app):
    if not actor.is_authenticated or not actor.is_active:
        return None

    return (
        AppMembership.objects.filter(
            user=actor,
            app=app,
        )
        .values_list("role", flat=True)
        .first()
    )


def require_app_role(*, actor, app, allowed_roles):
    role = get_app_role(actor=actor, app=app)

    if role not in allowed_roles:
        raise PermissionDenied("You do not have permission to perform this action")
    return role

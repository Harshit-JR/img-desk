from .models import AppMembership


def list_apps_for_user(*, actor):
    if not actor.is_authenticated or not actor.is_active:
        return AppMembership.objects.none()

    return (
        AppMembership.objects.filter(user=actor)
        .select_related("app")
        .order_by("app__name")
    )

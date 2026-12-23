from django.db.models import prefetch_related_objects, Prefetch
from projects.selectors import list_apps_for_user
from .models import User

def get_user_profile(user: User):
    memberships = list_apps_for_user(actor=user)

    prefetch_related_objects(
        [user],
        Prefetch(
            "memberships",
            queryset=memberships,
        ),
    )

    return user
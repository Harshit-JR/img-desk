from django.urls import path
from . import workspace as w

urlpatterns = [
    path("settings/", w.preferences),
    path("apps/", w.apps),
    path("apps/<slug:app>/", w.edit),
    path("apps/<slug:app>/memberships/", w.memberships),
    path("apps/<slug:app>/memberships/<int:pk>/", w.revoke),
    path("users/", w.users),
    path("users/<int:pk>/", w.flags),
]

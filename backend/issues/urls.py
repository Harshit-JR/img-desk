from django.urls import path
from . import views

urlpatterns = [
    path("apps/<slug:app>/issues/", views.collection),
    path("my-issues/", views.mine),
    path("issues/<str:key>/", views.item),
    path("issues/<str:key>/actions/", views.action),
    path("issues/<str:key>/comments/", views.comment),
    path("issues/<str:key>/attachments/", views.attach),
    path("issues/<str:key>/attachments/<int:pk>/", views.download),
]

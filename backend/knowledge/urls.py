from django.urls import path
from . import views

urlpatterns = [
    path("issues/<str:key>/incident/", views.incident),
    path("issues/<str:key>/workbook/", views.workbook),
    path("issues/<str:key>/promote/", views.promote),
    path("apps/<slug:app>/docs/", views.docs),
    path("apps/<slug:app>/docs/sync/", views.sync),
    path("apps/<slug:app>/knowledge/", views.books),
]

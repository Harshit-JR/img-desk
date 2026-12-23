from django.urls import path
from .access import tokens, revoke

urlpatterns = [path("tokens/", tokens), path("tokens/<int:pk>/", revoke)]

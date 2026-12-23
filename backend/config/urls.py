from django.contrib import admin
from django.urls import path, include
from notifications import views as notifications

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/apps/", include("projects.urls")),
    path("api/workspace/", include("projects.workspace_urls")),
    path("api/", include("issues.urls")),
    path("api/", include("knowledge.urls")),
    path("api/mcp/", include("mcp_server.urls")),
    path("api/notifications/", notifications.inbox),
    path("api/notifications/<int:pk>/read/", notifications.mark),
]

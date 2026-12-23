import os
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django_app = get_asgi_application()
from django.conf import settings

if settings.DEBUG:
    from django.contrib.staticfiles.handlers import ASGIStaticFilesHandler

    django_app = ASGIStaticFilesHandler(django_app)
from channels.security.websocket import AllowedHostsOriginValidator
from channels.routing import URLRouter
from django.urls import path
from notifications.consumers import Updates
from mcp_server.server import transport, endpoint

sockets = AllowedHostsOriginValidator(
    URLRouter([path("ws/updates/", Updates.as_asgi())])
)


async def application(scope, receive, send):
    if scope["type"] == "lifespan":
        return await transport(scope, receive, send)
    if scope["type"] == "websocket":
        return await sockets(scope, receive, send)
    if scope["path"] == "/mcp":
        return await endpoint(scope, receive, send)
    await django_app(scope, receive, send)

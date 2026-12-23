from .settings import *  # noqa: F403
from uuid import uuid4

DATABASES["default"]["TEST"] = {"NAME": "test_desk_" + uuid4().hex[:10]}  # noqa: F405
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}

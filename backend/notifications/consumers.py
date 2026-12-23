import asyncio
import time
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.db import database_sync_to_async
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import APIException


class Updates(AsyncJsonWebsocketConsumer):
    group = None

    async def connect(self):
        await self.accept()
        self.timeout = asyncio.get_running_loop().call_later(
            10, lambda: asyncio.create_task(self.close())
        )

    async def receive_json(self, content):
        if (
            self.group
            or not isinstance(content, dict)
            or not isinstance(content.get("access"), str)
        ):
            return await self.close(4401)
        auth = JWTAuthentication()
        try:
            token = auth.get_validated_token(content["access"].encode())
            user = await database_sync_to_async(auth.get_user)(token)
        except APIException:
            return await self.close(4401)
        self.timeout.cancel()
        self.group = f"user.{user.pk}"
        await self.channel_layer.group_add(self.group, self.channel_name)
        self.timeout = asyncio.get_running_loop().call_later(
            max(0, token["exp"] - time.time()),
            lambda: asyncio.create_task(self.close(4401)),
        )
        await self.send_json({"type": "ready"})

    async def refresh(self, event):
        await self.send_json({"type": "refresh"})

    async def disconnect(self, code):
        if hasattr(self, "timeout"):
            self.timeout.cancel()
        if self.group:
            await self.channel_layer.group_discard(self.group, self.channel_name)

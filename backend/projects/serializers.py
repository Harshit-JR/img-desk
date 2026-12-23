from rest_framework import serializers
from .models import AppMembership


class AppListSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="app.name")
    slug = serializers.CharField(source="app.slug")
    key_prefix = serializers.CharField(source="app.key_prefix")

    class Meta:
        model = AppMembership
        fields = [
            "name",
            "slug",
            "key_prefix",
            "role",
        ]
        read_only_fields = fields

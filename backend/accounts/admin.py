from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    ordering = ("email",)

    list_display = (
        "id",
        "email",
        "full_name",
        "is_email_verified",
        "is_workspace_admin",
        "is_staff",
        "is_active",
    )

    search_fields = ("email","full_name")

    list_filter = (
        "is_email_verified",
        "is_workspace_admin",
        "is_staff",
        "is_active",
    )

    readonly_fields = ("date_joined", "last_login")

    fieldsets = (
        (None, {
            "fields": ("email", "password"),
        }),
        ("Personal Information",{
            "fields": (
                "full_name",
                "avatar_url",
                "omniport_user_id",
            )
        }),
        ("Permissions", {
            "fields": (
                "is_active",
                "is_email_verified",
                "is_workspace_admin",
                "is_staff",
                "is_superuser",
                "groups",
                "user_permissions",
            )
        }),
        ("Important dates", {
            "fields": ("last_login", "date_joined"),
        }),
    )

    add_fieldsets = (
        (None, {
            "classes":("wide",),
            "fields": (
                "email",
                "full_name",
                "password1",
                "password2",
            ),
        }),
    )
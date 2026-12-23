from django.contrib import admin

from .models import App, AppMembership
@admin.register(App)
class AppAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "slug",
        "key_prefix",
        "issue_seq",
        "created_at",
    )
    search_fields = ("name","slug","key_prefix")

    prepopulated_fields = {
        "slug": ("name",),
    }

    readonly_fields = (
        "issue_seq",
        "created_at",
        "last_doc_synced_at",
    )

@admin.register(AppMembership)
class AppMembershipAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "app",
        "role",
        "created_at",
    )

    list_filter = ("role", "app")

    search_fields = (
        "user__email",
        "user__full_name",
        "app__name",
    )

    list_select_related = ("user", "app")

    readonly_fields = ("created_at",)
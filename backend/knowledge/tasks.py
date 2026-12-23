import re
from urllib.parse import quote
import httpx
from celery import shared_task
from django.db import transaction
from django.utils import timezone
from projects.models import App
from .services import store_doc


def fetch(url, limit):
    with httpx.stream("GET", url, timeout=10, follow_redirects=False) as response:
        response.raise_for_status()
        data = bytearray()
        for chunk in response.iter_bytes():
            data.extend(chunk)
            if len(data) > limit:
                raise ValueError("Import too large")
        return data.decode("utf-8")


@shared_task
def import_repo(pk):
    import json

    app = App.objects.get(pk=pk)
    match = re.fullmatch(
        r"https://github\.com/([\w.-]+/[\w.-]+?)(?:\.git)?/?", app.git_repo_url
    )
    if not match:
        raise ValueError("Only public GitHub repositories supported")
    repo = match[1]
    branch = quote(app.git_default_branch, safe="")
    tree = json.loads(
        fetch(
            f"https://api.github.com/repos/{repo}/git/trees/{branch}?recursive=1",
            4000000,
        )
    )
    if tree.get("truncated"):
        raise ValueError("Incomplete tree")
    files = [
        o["path"]
        for o in tree["tree"]
        if o["type"] == "blob"
        and o["path"].lower().endswith(".md")
        and len(o["path"]) <= 500
    ]
    if len(files) > 100:
        raise ValueError("Maximum 100 files")
    pages = {
        path: fetch(
            f"https://raw.githubusercontent.com/{repo}/{tree['sha']}/{quote(path)}",
            500000,
        )
        for path in files
    }
    with transaction.atomic():
        current = App.objects.select_for_update().get(pk=pk)
        if (
            current.git_repo_url != app.git_repo_url
            or current.git_default_branch != app.git_default_branch
        ):
            return
        current.docs.exclude(path="").exclude(path__in=files).delete()
        for path, text in pages.items():
            store_doc(current, path.split("/")[-1][:255], text, path)
        current.last_doc_synced_at = timezone.now()
        current.save(update_fields=["last_doc_synced_at"])


@shared_task
def sync():
    for pk in App.objects.exclude(git_repo_url="").values_list("pk", flat=True):
        import_repo.delay(pk)

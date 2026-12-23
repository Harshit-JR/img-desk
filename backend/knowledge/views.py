from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from projects.permissions import get_app_role
from issues.selectors import find_issue, TEAM, WRITERS
from issues.serializers import validate
from incidents.services import change
from . import services as svc
from .tasks import import_repo


@api_view(["POST"])
def incident(request, key):
    return Response(change(request.user, key, request.data))


@api_view(["GET", "PUT", "POST"])
def workbook(request, key):
    if request.method != "GET":
        return Response(
            svc.workbook(
                request.user, key, request.data, publish=request.method == "POST"
            )
        )
    issue = find_issue(request.user, key)
    role = get_app_role(actor=request.user, app=issue.app)
    if role not in TEAM:
        raise PermissionDenied()
    book = getattr(issue, "workbook", None)
    if not book or (
        book.status == "draft"
        and role != "maintainer"
        and book.author_id != request.user.pk
    ):
        raise NotFound()
    return Response(dict(status=book.status, id=book.pk, **svc.Draft(book).data))


@api_view(["POST"])
def promote(request, key):
    return Response(svc.promote(request.user, key, request.data), status=201)


@api_view(["GET", "POST"])
def docs(request, app):
    if request.method == "POST":
        project = svc.project(request.user, app, WRITERS)
        doc = svc.store_doc(project, **validate(svc.Document, request.data))
        return Response({"id": doc.id}, status=201)
    return Response(
        svc.search(request.user, request.query_params.get("q", ""), app, docs=True)
    )


@api_view(["GET"])
def books(request, app):
    return Response(svc.search(request.user, request.query_params.get("q", ""), app))


@api_view(["POST"])
def sync(request, app):
    project = svc.project(request.user, app, ("maintainer",))
    if not project.git_repo_url:
        return Response({"detail": "Missing repository URL."}, status=400)
    import_repo.delay(project.pk)
    return Response(status=202)

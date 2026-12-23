from django.http import HttpResponse
from django.utils.http import content_disposition_header
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import NotFound
from rest_framework import serializers
from projects.permissions import get_app_role
from . import services, selectors
from .serializers import Filters, validate


@api_view(["GET", "POST"])
def collection(request, app):
    if request.method == "GET":
        return Response(
            selectors.list_issues(
                request.user, app, **validate(Filters, request.query_params)
            )
        )
    issue = services.create_issue(request.user, app, request.data)
    return Response(selectors.detail(request.user, issue.key), status=201)


@api_view(["GET"])
def mine(request):
    return Response(
        selectors.list_issues(
            request.user, mine=True, **validate(Filters, request.query_params)
        )
    )


@api_view(["GET", "PATCH"])
def item(request, key):
    if request.method == "PATCH":
        services.update_issue(request.user, key, request.data)
    return Response(selectors.detail(request.user, key))


@api_view(["POST"])
def action(request, key):
    services.decide(request.user, key, request.data)
    return Response(selectors.detail(request.user, key))


@api_view(["POST"])
def comment(request, key):
    return Response(services.add_comment(request.user, key, request.data), status=201)


class Upload(serializers.Serializer):
    file = serializers.FileField()
    comment_id = serializers.IntegerField(required=False)
    internal = serializers.BooleanField(default=False)


@api_view(["POST"])
def attach(request, key):
    return Response(
        {"id": services.upload(request.user, key, **validate(Upload, request.data))},
        status=201,
    )


@api_view(["GET"])
def download(request, key, pk):
    issue = selectors.find_issue(request.user, key)
    files = issue.attachments.filter(pk=pk)
    if get_app_role(actor=request.user, app=issue.app) not in selectors.TEAM:
        files = files.filter(internal=False)
    f = files.first()
    if not f:
        raise NotFound()
    response = HttpResponse(bytes(f.content), content_type="application/octet-stream")
    response["Content-Disposition"] = content_disposition_header(True, f.name)
    response["Cache-Control"] = "private, no-store"
    return response

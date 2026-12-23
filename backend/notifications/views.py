from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .services import permitted


@api_view(["GET"])
def inbox(request):
    return Response(
        [
            dict(
                id=n.pk,
                key=n.event.issue.key,
                kind=n.kind,
                read=n.read,
                created_at=n.created_at,
            )
            for n in permitted(request.user)
            .select_related("event__issue")
            .order_by("-pk")[:100]
        ]
    )


@api_view(["POST"])
def mark(request, pk):
    n = get_object_or_404(permitted(request.user), pk=pk)
    n.read = True
    n.save(update_fields=["read"])
    return Response(status=204)

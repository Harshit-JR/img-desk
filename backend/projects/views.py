from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .selectors import list_apps_for_user
from .serializers import AppListSerializer


class AppListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        memberships = list_apps_for_user(
            actor=request.user,
        )

        serializer = AppListSerializer(
            memberships,
            many=True,
        )

        return Response(
            {
                "apps": serializer.data,
            }
        )

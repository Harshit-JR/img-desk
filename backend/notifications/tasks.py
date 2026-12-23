from celery import shared_task
from .services import deliver
from .models import Notification


@shared_task
def flush():
    for pk in (
        Notification.objects.filter(sent_at=None)
        .order_by("pk")
        .values_list("pk", flat=True)[:200]
    ):
        deliver(pk)

from rest_framework import serializers as s
from .models import Issue


class Strict(s.Serializer):
    def to_internal_value(self, data):
        if not hasattr(data, "keys") or set(data.keys()) - set(self.fields):
            raise s.ValidationError({"non_field_errors": ["Unexpected fields."]})
        return super().to_internal_value(data)


def validate(schema, data):
    serializer = schema(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


class Create(Strict):
    title = s.CharField(max_length=255)
    description = s.CharField(max_length=50000)
    issue_type = s.ChoiceField(choices=Issue.IssueType.choices)
    affected_url = s.URLField(
        max_length=1000, required=False, allow_blank=True, default=""
    )


class Changes(Strict):
    status = s.ChoiceField(choices=Issue.Status.choices, required=False)
    priority = s.ChoiceField(choices=Issue.Priority.choices, required=False)
    assignee = s.EmailField(required=False, allow_null=True)
    due_date = s.DateField(required=False, allow_null=True)
    labels = s.ListField(
        child=s.CharField(max_length=60), max_length=30, required=False
    )
    title = s.CharField(max_length=255, required=False)
    description = s.CharField(max_length=50000, required=False)
    parent = s.CharField(required=False, allow_null=True, max_length=21)
    is_sensitive = s.BooleanField(required=False)


class Message(Strict):
    body = s.CharField(max_length=20000)
    visibility = s.ChoiceField(choices=["internal", "public"])


class Decision(Strict):
    action = s.ChoiceField(
        choices=["accept", "decline", "merge", "reopen", "related", "blocks"]
    )
    target = s.CharField(required=False, max_length=21)


class Filters(Strict):
    status = s.CharField(required=False)
    priority = s.CharField(required=False)
    label = s.CharField(required=False)
    assignee = s.CharField(required=False)
    search = s.CharField(required=False)
    sort = s.CharField(required=False)
    page = s.IntegerField(required=False)
    limit = s.IntegerField(required=False)

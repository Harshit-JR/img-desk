from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers 
from .models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from projects.models import AppMembership

class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128,
    )

    def validate_email(self,value):
        return value.strip().lower()

    def validate(self,attrs):
        user = User(
            email=attrs["email"],
            full_name = attrs["full_name"],
        )

        validate_password(attrs["password"],user)

        return attrs

class VerifyEmailSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=255)

    otp = serializers.RegexField(
        regex=r"^[0-9]{6}$",
        write_only = True,
        trim_whitespace=False,
    )

    def validate_email(self,value):
        return value.strip().lower()
    
class ResendOTPSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=255)

    def validate_email(self, value):
        return value.strip().lower()

class LoginSerializer(TokenObtainPairSerializer):

    def validate(self,attrs):
        attrs["email"] = attrs["email"].strip().lower()

        return super().validate(attrs)

class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=255)

    def validate_email(self, value):
        return value.strip().lower()

class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=255)

    otp = serializers.RegexField(
        regex=r"^[0-9]{6}$",
        write_only=True,
        trim_whitespace=False,
    )

    new_password = serializers.CharField(
        write_only = True,
        trim_whitespace = False,
        max_length = 128,
    )

    confirm_password = serializers.CharField(
        write_only=True,
        trim_whitespace = False,
        max_length = 128,
    )

    def validate_email(self,value):
        return value.strip().lower()

    def validate(self,attrs):
        if attrs["new_password"]!=attrs["confirm_password"]:
            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })

        attrs.pop("confirm_password")

        return attrs

class MembershipSerializer(serializers.ModelSerializer):
    app_name = serializers.CharField(
        source="app.name",
        read_only = True,
    )

    app_slug = serializers.CharField(
        source = "app.slug",
        read_only = True,
    )

    key_prefix = serializers.CharField(
        source = "app.key_prefix",
        read_only = True,
    )

    class Meta:
        model = AppMembership
        fields = [
            "app_name",
            "app_slug",
            "key_prefix",
            "role",
        ]
        read_only_fields = ["role"]

class MeSerializer(serializers.ModelSerializer):
    memberships = MembershipSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "avatar_url",
            "is_email_verified",
            "is_workspace_admin",
            "memberships",
        ]
        read_only_fields = fields

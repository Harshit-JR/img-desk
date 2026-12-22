from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers 
from .models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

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
    

      
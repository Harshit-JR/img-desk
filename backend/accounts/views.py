from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from django.core.exceptions import ValidationError
from .serializers import (
    RegisterSerializer,
    VerifyEmailSerializer,
    ResendOTPSerializer,
    LoginSerializer,
    ForgotPasswordSerializer,
    ResetPasswordSerializer,
    MeSerializer,
)
from .services import (
    register_user,
    verify_email,
    resend_signup_otp,
    forgot_password,
    reset_password,
)
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
    TokenBlacklistView,
)
from .selectors import get_user_profile


class RegistrationThrottle(AnonRateThrottle):
    rate = "10/hour"


class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [RegistrationThrottle]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        register_user(**serializer.validated_data)

        return Response(
            {
                "message": (
                    "If registration is available, check your "
                    "email for a verification code."
                )
            },
            status=status.HTTP_202_ACCEPTED,
        )


class VerifyEmailThrottle(AnonRateThrottle):
    scope = "verify_email"
    rate = "20/hour"


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [VerifyEmailThrottle]

    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        verified = verify_email(**serializer.validated_data)

        if not verified:
            return Response(
                {"message": "Invalid or expired OTP."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            {"message": "Email verified successfully."},
            status=status.HTTP_200_OK,
        )


class ResendOTPThrottle(AnonRateThrottle):
    scope = "resend_otp"
    rate = "5/hour"


class ResendOTPView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ResendOTPThrottle]

    def post(self, request):
        serializer = ResendOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        resend_signup_otp(**serializer.validated_data)

        return Response(
            {
                "message": (
                    "If your account requires verification, a new OTP will be sent."
                )
            },
            status=status.HTTP_202_ACCEPTED,
        )


class LoginThrottle(AnonRateThrottle):
    scope = "login"
    rate = "10/minute"


class BrowserSessionMixin:
    """Only same-origin browser requests with the custom header use cookies."""

    cookie = "desk_refresh"
    path = "/api/auth/"
    uses_refresh = False
    logout = False

    def post(self, request, *args, **kwargs):
        if request.headers.get("X-Desk-Session") != "browser":
            return super().post(request, *args, **kwargs)
        if request.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin":
            return Response(status=403)
        response = super().post(request, *args, **kwargs)
        if self.logout:
            response.delete_cookie(self.cookie, path=self.path, samesite="Strict")
        else:
            response.set_cookie(
                self.cookie, response.data.pop("refresh"), path=self.path,
                httponly=True, secure=not settings.DEBUG or request.is_secure(),
                samesite="Strict",
            )
        response["Cache-Control"] = "no-store"
        return response

    def get_serializer(self, *args, **kwargs):
        if self.uses_refresh and self.request.headers.get("X-Desk-Session") == "browser":
            kwargs["data"] = {"refresh": self.request.COOKIES.get(self.cookie, "")}
        return super().get_serializer(*args, **kwargs)


class LoginView(BrowserSessionMixin, TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [LoginThrottle]


class RefreshThrottle(AnonRateThrottle):
    scope = "token_refresh"
    rate = "30/minute"


class RefreshView(BrowserSessionMixin, TokenRefreshView):
    uses_refresh = True
    throttle_classes = [RefreshThrottle]


class LogoutView(BrowserSessionMixin, TokenBlacklistView):
    uses_refresh = True
    logout = True


class ForgotPasswordThrottle(AnonRateThrottle):
    scope = "forgot_password"
    rate = "5/hour"


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ForgotPasswordThrottle]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        forgot_password(**serializer.validated_data)

        return Response(
            {
                "message": (
                    "If the account is eligible, a password reset code will be sent."
                )
            },
            status=status.HTTP_202_ACCEPTED,
        )


class ResetPasswordThrottle(AnonRateThrottle):
    scope = "reset_password"
    rate = "15/hour"


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ResetPasswordThrottle]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            success = reset_password(**serializer.validated_data)
        except ValidationError as error:
            return Response(
                {"new_password": error.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not success:
            return Response(
                {"message": "Invalid or expired reset code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"message": "Password reset successfully."},
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    def patch(self, request):
        from .serializers import ProfileEdit

        form = ProfileEdit(request.user, data=request.data, partial=True)
        form.is_valid(raise_exception=True)
        form.save()
        return self.get(request)

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = get_user_profile(request.user)

        serializer = MeSerializer(user)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

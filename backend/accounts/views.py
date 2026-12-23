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


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [LoginThrottle]


class RefreshThrottle(AnonRateThrottle):
    scope = "token_refresh"
    rate = "30/minute"


class RefreshView(TokenRefreshView):
    throttle_classes = [RefreshThrottle]


class LogoutView(TokenBlacklistView):
    pass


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

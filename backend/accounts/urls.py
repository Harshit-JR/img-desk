from django.urls import path

from .views import (
    MeView,
    RegisterView,
    VerifyEmailView,
    ResendOTPView,
    LoginView,
    RefreshView,
    LogoutView,
    ForgotPasswordView,
    ResetPasswordView,
)

urlpatterns = [
    path("register/",RegisterView.as_view(),name="register"),
    path("verify-email/",
         VerifyEmailView.as_view(),
         name="verify-email",
         ),
         path(
        "resend-otp/",
        ResendOTPView.as_view(),
        name="resend-otp",
    ),
    path("login/", LoginView.as_view(),name="login"),
    path("refresh/",RefreshView.as_view(),name="refresh"),
    path("logout/",LogoutView.as_view(),name="logout"),
    path("forgot-password/",ForgotPasswordView.as_view(), name="forgot-password"),
    path("reset-password/",ResetPasswordView.as_view(), name="reset-password"),
    path("me/", MeView.as_view(), name="me"),
]
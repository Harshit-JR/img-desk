import secrets
from datetime import timedelta

from django.contrib.auth.hashers import make_password, check_password
from django.core.mail import send_mail
from django.utils import timezone
from django.db import transaction
from django.contrib.auth.password_validation import validate_password

from rest_framework_simplejwt.token_blacklist.models import (
    OutstandingToken,
    BlacklistedToken,
)

from .models import EmailOTP, User

OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60

def generate_otp():
    return f"{secrets.randbelow(1000000):06d}"

def send_otp_email(email, otp, purpose):
    if purpose == EmailOTP.Purpose.SIGNUP:
        subject = "IMG Desk - Verify your email"
    elif purpose == EmailOTP.Purpose.RESET:
        subject = "IMG Desk - Reset your password"
    else:
        raise ValueError("Invalid OTP purpose")

    message = (
        f"Your IMG Desk verification code is {otp}.\n\n"
        f"This code expires in {OTP_EXPIRY_MINUTES} minutes.\n"
        "Do not share this code with anyone."
    )

    send_mail(
        subject=subject,
        message=message,
        from_email=None,
        recipient_list=[email],
        fail_silently=False,
    )
class OTPRequestError(Exception):
    pass

@transaction.atomic
def issue_otp(email,purpose):
    email = email.strip().lower()

    if purpose not in EmailOTP.Purpose.values:
        raise ValueError("Invalid OTP purpose")
    
    user = User.objects.select_for_update().get(email=email)
    if purpose == EmailOTP.Purpose.SIGNUP and user.is_email_verified:
        raise OTPRequestError("Email is already verified")
    
    if purpose == EmailOTP.Purpose.RESET and not user.is_email_verified:
        raise OTPRequestError("Email is not verified")
    
    now = timezone.now()

    latest_otp = EmailOTP.objects.filter(
        email=email,
        purpose=purpose,
    ).order_by("-created_at").first()

    if latest_otp:
        elapsed = (now - latest_otp.created_at).total_seconds()

        if elapsed < OTP_RESEND_SECONDS:
            raise OTPRequestError("Please wait before requesting another OTP")

    EmailOTP.objects.filter(
        email=email,
        purpose=purpose,
        is_used=False,
    ).update(is_used=True)

    otp = generate_otp()

    EmailOTP.objects.create(
        email=email,
        purpose=purpose,
        otp_hash=make_password(otp),
        expires_at=now + timedelta(minutes=OTP_EXPIRY_MINUTES),
    )

    transaction.on_commit(
        lambda: send_otp_email(email, otp, purpose)
    )

@transaction.atomic
def verify_otp(email, otp, purpose):
    email = email.strip().lower()

    if purpose not in EmailOTP.Purpose.values:
        return False

    user = User.objects.select_for_update().filter(
        email=email,
    ).first()

    if not user:
        return False

    record = EmailOTP.objects.select_for_update().filter(
        email=email,
        purpose=purpose,
        is_used=False,
    ).order_by("-created_at").first()

    if not record:
        return False

    if timezone.now() >= record.expires_at:
        return False

    if record.attempts >= OTP_MAX_ATTEMPTS:
        return False

    if not check_password(otp, record.otp_hash):
        record.attempts += 1
        record.save(update_fields=["attempts"])
        return False

    record.is_used = True
    record.save(update_fields=["is_used"])

    return True

@transaction.atomic
def register_user(email, full_name, password):
    email = email.strip().lower()

    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            "full_name": full_name,
            "password": make_password(password),
        },
    )

    if not created:
        return 

    issue_otp(
        email=user.email,
        purpose=EmailOTP.Purpose.SIGNUP,
    )

@transaction.atomic
def verify_email(email,otp):
    email = email.strip().lower()

    verified = verify_otp(
        email=email,
        otp=otp,
        purpose=EmailOTP.Purpose.SIGNUP,
    )

    if not verified:
        return False
    
    user = User.objects.get(email=email)

    user.is_email_verified = True
    user.save(update_fields=["is_email_verified"])

    return True

def resend_signup_otp(email):
    try:
        issue_otp(
            email=email,
            purpose=EmailOTP.Purpose.SIGNUP,
        )
    except (User.DoesNotExist,OTPRequestError):
        return

def forgot_password(email):
    try:
        issue_otp(
            email=email,
            purpose=EmailOTP.Purpose.RESET,
        )
    except (User.DoesNotExist,OTPRequestError):
        return
    
@transaction.atomic
def reset_password(email,otp,new_password):
    email = email.strip().lower()

    user = User.objects.select_for_update().filter(
        email=email,
        is_email_verified=True,
        is_active = True,
    ).first()

    if not user:
        return False
    
    verified = verify_otp(
        email=email,
        otp=otp,
        purpose=EmailOTP.Purpose.RESET,
    )

    if not verified:
        return False
    
    validate_password(new_password,user=user)

    user.set_password(new_password)
    user.save(update_fields=["password"])

    tokens = OutstandingToken.objects.filter(user=user)

    for token in tokens:
        BlacklistedToken.objects.get_or_create(token=token)
    
    return True
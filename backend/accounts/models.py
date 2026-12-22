from django.contrib.auth.models import AbstractUser
from django.db import models
from .managers import UserManager

class User(AbstractUser):
    username=None
    first_name = None
    last_name = None

    email = models.EmailField(max_length=255,unique=True)
    full_name = models.CharField(max_length=150)
    avatar_url = models.URLField(max_length=500, blank=True)

    omniport_user_id = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
    )

    is_email_verified = models.BooleanField(default=False)
    is_workspace_admin= models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    class Meta:
        db_table = "users"

    def get_full_name(self):
        return self.full_name

    def get_short_name(self):
        return self.full_name.split()[0] if self.full_name.strip() else ""

    
    def __str__(self):
        return self.email

class EmailOTP(models.Model):
    class Purpose(models.TextChoices):
        SIGNUP = "signup", "Signup"
        RESET = "reset", "Reset"
    email = models.EmailField(max_length=255)
    otp_hash = models.CharField(max_length=128)
    purpose = models.CharField(
        max_length=20,
        choices=Purpose.choices,
    )

    expires_at = models.DateTimeField()

    is_used = models.BooleanField(default=False)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "email_otps"

        indexes = [
            models.Index(
                fields=["email", "purpose", "-created_at"],
            ),
        ]
    def __str__(self):
        return f"{self.email}-{self.purpose}"
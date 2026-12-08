import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


def _check_password(v: str) -> str:
    if len(v) < 8 or not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must have at least 8 characters, a letter and a number")
    return v


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    company_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def check_pw(cls, v):
        return _check_password(v)


class VerifyOtpIn(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)


class EmailIn(BaseModel):
    email: EmailStr


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RefreshIn(BaseModel):
    refresh_token: str


class LogoutIn(BaseModel):
    refresh_token: str | None = None


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_pw(cls, v):
        return _check_password(v)


class ChangePasswordIn(BaseModel):
    old_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_pw(cls, v):
        return _check_password(v)


class AcceptInviteIn(BaseModel):
    token: str
    name: str = Field(min_length=2, max_length=100)
    password: str

    @field_validator("password")
    @classmethod
    def check_pw(cls, v):
        return _check_password(v)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    client_id: int | None = None
    department_id: int | None = None
    company_name: str | None = None
    department_name: str | None = None
    client_status: str | None = None
    tutorial_seen: bool = False
    theme_preference: str = "company"
    company_theme_default: str = "auto"


class ThemePreferenceIn(BaseModel):
    preference: Literal["company", "auto", "light", "dark"]


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut | None = None

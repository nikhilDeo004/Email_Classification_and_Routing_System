from pydantic import BaseModel, EmailStr, Field, field_validator


class InviteIn(BaseModel):
    email: EmailStr
    name: str | None = Field(default=None, max_length=120)
    department_id: int = Field(ge=1)


class HeadUpdateIn(BaseModel):
    is_active: bool | None = None
    department_id: int | None = Field(default=None, ge=1)


class CreateDepartmentInviteIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    description: str | None = Field(default=None, max_length=500)
    dept_mail: EmailStr
    head_email: EmailStr
    head_name: str | None = Field(default=None, max_length=120)
    routing_keywords: list[str] = Field(default_factory=list, max_length=30)

    @field_validator("routing_keywords")
    @classmethod
    def normalize_routing_keywords(cls, values: list[str]) -> list[str]:
        cleaned = list(dict.fromkeys(value.strip() for value in values if value.strip()))
        if any(len(value) > 80 for value in cleaned):
            raise ValueError("Routing keywords must be 80 characters or fewer")
        return cleaned


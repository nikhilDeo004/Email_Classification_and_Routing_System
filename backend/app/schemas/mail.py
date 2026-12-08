from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class MailFilter(BaseModel):
    department_id: int | None = Field(
        default=None,
        ge=0,  # 0 = General (ClientHead only)
    )
    sentiment: Literal["Positive", "Negative", "Neutral"] | None = None
    importance_id: int | None = Field(default=None, ge=1)
    status: Literal["Sent", "General", "Failed"] | None = None
    needs_review: bool | None = None
    spam: bool | None = None
    unread: bool | None = None
    starred: bool | None = None
    date_from: date | None = None
    date_to: date | None = None
    q: str | None = Field(default=None, max_length=100)
    sort: Literal["received_at", "importance", "sentiment"] = "received_at"
    order: Literal["asc", "desc"] = "desc"
    page: int = Field(default=1, ge=1)
    size: int = Field(default=25, ge=1, le=100)

    @model_validator(mode="after")
    def validate_date_range(self):
        if (
            self.date_from is not None
            and self.date_to is not None
            and self.date_from > self.date_to
        ):
            raise ValueError("date_from must be on or before date_to")
        return self


class FeedbackIn(BaseModel):
    sentiment: Literal["Positive", "Negative", "Neutral"] | None = None
    importance_id: int | None = Field(default=None, ge=1)
    department_id: int | None = Field(default=None, ge=0)  # 0 = General


class StateIn(BaseModel):
    is_read: bool | None = None
    is_starred: bool | None = None

    @model_validator(mode="after")
    def require_state_change(self):
        if self.is_read is None and self.is_starred is None:
            raise ValueError("Provide is_read or is_starred")
        return self
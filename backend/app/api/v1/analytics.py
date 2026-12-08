from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_scope, require_role
from app.core.scope import Scope
from app.db.session import get_db
from app.models.system import ReportExport
from app.models.user import User
from app.services import analytics_service as an
from app.services import report_service as rs
from app.services import table_export


router = APIRouter(prefix="/analytics", tags=["analytics"])
Who = Depends(require_role("ClientHead", "DeptHead"))

MEDIA = table_export.MEDIA


@router.get("", dependencies=[Who])
def analytics(
    date_from: date | None = None,
    date_to: date | None = None,
    department_id: int | None = None,
    scope: Scope = Depends(get_scope),
    db: Session = Depends(get_db),
):
    return an.build_analytics(db, scope, date_from, date_to, department_id)


@router.get("/report", dependencies=[Who])
def report(
    format: str,
    date_from: date | None = None,
    date_to: date | None = None,
    department_id: int | None = None,
    user: User = Depends(get_current_user),
    scope: Scope = Depends(get_scope),
    db: Session = Depends(get_db),
):
    return make_report(
        db,
        user,
        scope,
        format,
        date_from,
        date_to,
        department_id,
        None,
    )


def make_report(
    db,
    user,
    scope,
    fmt,
    date_from,
    date_to,
    department_id,
    client_id,
):
    if fmt not in MEDIA:
        raise HTTPException(422, "format must be csv, xlsx or pdf")

    df = an.load_frame(
        db,
        scope,
        date_from,
        date_to,
        department_id,
        client_id,
    )
    _, _, d1, d2 = an.parse_range(
        date_from,
        date_to,
        an._tz(db, scope, client_id),
    )

    if fmt == "csv":
        data = rs.to_csv(df)
    elif fmt == "xlsx":
        data = rs.to_xlsx(df)
    else:
        data = rs.to_pdf(df, "HopMail report", f"{d1} to {d2}")

    db.add(
        ReportExport(
            user_id=user.id,
            client_id=client_id or scope.client_id,
            format=fmt,
            params={
                "from": str(d1),
                "to": str(d2),
                "department_id": department_id,
            },
        )
    )
    db.commit()

    return table_export.file_response(data, fmt, f"report_{d1}_{d2}")

"""Service 11: Notification Service (scoped persistent notifications)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.security import get_current_user
from core.serializers import serialize_notification
from db.models import Notification, User
from db.session import get_db

router = APIRouter()


@router.get("")
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Notification)
        .where(Notification.recipient_user_id == current_user.id)
        .order_by(Notification.created_at.desc())
    ).all()
    return [serialize_notification(n) for n in rows]


@router.post("/{notification_code}/read")
def mark_notification_read(
    notification_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.scalar(
        select(Notification).where(Notification.notification_code == notification_code)
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    if notif.recipient_user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    notif.unread = False
    db.commit()
    return {"ok": True}

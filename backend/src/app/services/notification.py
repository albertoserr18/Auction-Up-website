from sqlalchemy.orm import Session
from app.models.notification import Notification
from app.repository.notification import NotificationRepository
from app.schemas.notification import NotificationCreate


def create_notification(db: Session, notification: NotificationCreate, user_id: int) -> Notification:
    if notification.user_id != user_id:  # type: ignore[attr-defined]
        raise ValueError("Access denied.")
    return NotificationRepository.create(db, notification)


def get_notification(db: Session, notification_id: int, user_id: int) -> Notification:
    n = NotificationRepository.get_by_id(db, notification_id)
    if not n or n.user_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Notification not found or access denied.")
    return n


def get_notifications_for_user(db: Session, user_id: int) -> list[Notification]:
    notifications = NotificationRepository.get_all_for_user(db, user_id)
    # Convert is_read from int (0/1) to bool for Pydantic schema
    result = []
    for n in notifications:
        # Create a dict with boolean is_read
        notif_dict = {
            "id": n.id,
            "user_id": n.user_id,
            "message": n.message,
            "type": n.type,
            "related_auction_id": n.related_auction_id,
            "is_read": bool(n.is_read),
            "created_at": n.created_at,
        }
        result.append(Notification(**notif_dict))
    return result


def mark_as_read(db: Session, notification_id: int, user_id: int) -> Notification:
    n = NotificationRepository.get_by_id(db, notification_id)
    if not n or n.user_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Notification not found or access denied.")
    # Set to 1 for read
    n.is_read = 1
    updated = NotificationRepository.update(db, n)
    # Convert is_read to bool for Pydantic schema
    notif_dict = {
        "id": updated.id,
        "user_id": updated.user_id,
        "message": updated.message,
        "type": updated.type,
        "related_auction_id": updated.related_auction_id,
        "is_read": bool(updated.is_read),
        "created_at": updated.created_at,
    }
    return Notification(**notif_dict)


def delete_notification(db: Session, notification_id: int, user_id: int) -> None:
    n = NotificationRepository.get_by_id(db, notification_id)
    if not n or n.user_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Notification not found or access denied.")
    NotificationRepository.delete(db, n)

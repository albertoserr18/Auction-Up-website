from sqlalchemy.orm import Session
from app.models.message import Message
from app.schemas.message import MessageCreate

class MessageRepository:
    @staticmethod
    def get_by_id(db: Session, message_id: int) -> Message | None:
        return db.query(Message).filter(Message.id == message_id).first()

    @staticmethod
    def create(db: Session, message_data: MessageCreate, sender_id: int) -> Message:
        db_message = Message(
            sender_id=sender_id,
            recipient_id=message_data.recipient_id,
            subject=message_data.subject,
            content=message_data.content,
        )
        db.add(db_message)
        db.commit()
        db.refresh(db_message)
        return db_message

    @staticmethod
    def get_received_messages(db: Session, user_id: int) -> list[Message]:
        return (
            db.query(Message)
            .filter(Message.recipient_id == user_id)
            .order_by(Message.created_at.desc())
            .all()
        )

    @staticmethod
    def get_sent_messages(db: Session, user_id: int) -> list[Message]:
        return (
            db.query(Message)
            .filter(Message.sender_id == user_id)
            .order_by(Message.created_at.desc())
            .all()
        )

    @staticmethod
    def get_conversation(db: Session, user1_id: int, user2_id: int) -> list[Message]:
        return (
            db.query(Message)
            .filter(
                ((Message.sender_id == user1_id) & (Message.recipient_id == user2_id)) |
                ((Message.sender_id == user2_id) & (Message.recipient_id == user1_id))
            )
            .order_by(Message.created_at.asc())
            .all()
        )

    @staticmethod
    def mark_as_read(db: Session, message_id: int, user_id: int) -> Message | None:
        message = db.query(Message).filter(
            Message.id == message_id,
            Message.recipient_id == user_id
        ).first()
        if message:
            message.is_read = 1
            db.commit()
            db.refresh(message)
        return message

    @staticmethod
    def delete(db: Session, message_id: int, user_id: int) -> bool:
        message = db.query(Message).filter(
            Message.id == message_id,
            (Message.sender_id == user_id) | (Message.recipient_id == user_id)
        ).first()
        if message:
            db.delete(message)
            db.commit()
            return True
        return False

    @staticmethod
    def get_unread_count(db: Session, user_id: int) -> int:
        return (
            db.query(Message)
            .filter(Message.recipient_id == user_id, Message.is_read == 0)
            .count()
        )


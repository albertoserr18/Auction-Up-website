from sqlalchemy.orm import Session
from app.models.message import Message
from app.repository.message import MessageRepository
from app.schemas.message import MessageCreate, Message as MessageSchema

def create_message(db: Session, message_data: MessageCreate, sender_id: int) -> MessageSchema:
    if message_data.recipient_id == sender_id:
        raise ValueError("Cannot send message to yourself")
    message = MessageRepository.create(db, message_data, sender_id)
    # Convert to schema with sender/recipient names
    msg_dict = {
        "id": message.id,
        "sender_id": message.sender_id,
        "recipient_id": message.recipient_id,
        "subject": message.subject,
        "content": message.content,
        "is_read": bool(message.is_read),
        "created_at": message.created_at,
        "sender_name": message.sender.name if message.sender else None,
        "recipient_name": message.recipient.name if message.recipient else None,
    }
    return MessageSchema(**msg_dict)

def get_received_messages(db: Session, user_id: int) -> list[Message]:
    messages = MessageRepository.get_received_messages(db, user_id)
    # Add sender names
    result = []
    for msg in messages:
        msg_dict = {
            "id": msg.id,
            "sender_id": msg.sender_id,
            "recipient_id": msg.recipient_id,
            "subject": msg.subject,
            "content": msg.content,
            "is_read": bool(msg.is_read),
            "created_at": msg.created_at,
            "sender_name": msg.sender.name if msg.sender else None,
            "recipient_name": msg.recipient.name if msg.recipient else None,
        }
        result.append(MessageSchema(**msg_dict))
    return result

def get_sent_messages(db: Session, user_id: int) -> list[Message]:
    messages = MessageRepository.get_sent_messages(db, user_id)
    result = []
    for msg in messages:
        msg_dict = {
            "id": msg.id,
            "sender_id": msg.sender_id,
            "recipient_id": msg.recipient_id,
            "subject": msg.subject,
            "content": msg.content,
            "is_read": bool(msg.is_read),
            "created_at": msg.created_at,
            "sender_name": msg.sender.name if msg.sender else None,
            "recipient_name": msg.recipient.name if msg.recipient else None,
        }
        result.append(MessageSchema(**msg_dict))
    return result

def get_conversation(db: Session, user1_id: int, user2_id: int) -> list[Message]:
    messages = MessageRepository.get_conversation(db, user1_id, user2_id)
    result = []
    for msg in messages:
        msg_dict = {
            "id": msg.id,
            "sender_id": msg.sender_id,
            "recipient_id": msg.recipient_id,
            "subject": msg.subject,
            "content": msg.content,
            "is_read": bool(msg.is_read),
            "created_at": msg.created_at,
            "sender_name": msg.sender.name if msg.sender else None,
            "recipient_name": msg.recipient.name if msg.recipient else None,
        }
        result.append(MessageSchema(**msg_dict))
    return result

def mark_message_as_read(db: Session, message_id: int, user_id: int) -> Message:
    message = MessageRepository.mark_as_read(db, message_id, user_id)
    if not message:
        raise ValueError("Message not found or access denied")
    msg_dict = {
        "id": message.id,
        "sender_id": message.sender_id,
        "recipient_id": message.recipient_id,
        "subject": message.subject,
        "content": message.content,
        "is_read": bool(message.is_read),
        "created_at": message.created_at,
        "sender_name": message.sender.name if message.sender else None,
        "recipient_name": message.recipient.name if message.recipient else None,
    }
    return MessageSchema(**msg_dict)

def delete_message(db: Session, message_id: int, user_id: int) -> None:
    success = MessageRepository.delete(db, message_id, user_id)
    if not success:
        raise ValueError("Message not found or access denied")

def get_unread_count(db: Session, user_id: int) -> int:
    return MessageRepository.get_unread_count(db, user_id)


from sqlalchemy.orm import Session
from app.models.order import Order
from app.repository.order import OrderRepository
from app.schemas.order import OrderCreate, OrderBase

def create_order(
    db: Session,
    order: OrderCreate,
    buyer_id: int,
    final_amount: float,
    status: OrderBase | None = None,
) -> Order:
    # Only the buyer themselves can create their order
    return OrderRepository.create(db, order, buyer_id=buyer_id, final_amount=final_amount, status=status)

def get_order(db: Session, order_id: int, user_id: int) -> Order:
    o = OrderRepository.get_by_id(db, order_id)
    if not o or o.buyer_id != user_id:  # type: ignore[union-attr]
        raise ValueError("Order not found or access denied.")
    return o

def get_orders_for_buyer(db: Session, buyer_id: int, requester_id: int) -> list[Order]:
    if buyer_id != requester_id:
        raise ValueError("Access denied.")
    return OrderRepository.get_all_for_buyer(db, buyer_id)

def update_order_status(
    db: Session,
    order_id: int,
    buyer_id: int,
    payment_status: str | None = None,
    delivery_status: str | None = None,
) -> Order:
    o = OrderRepository.get_by_id(db, order_id)
    if not o or o.buyer_id != buyer_id:  # type: ignore[union-attr]
        raise ValueError("Order not found or access denied.")
    if payment_status is not None:
        o.payment_status = payment_status  # type: ignore[attr-defined]
    if delivery_status is not None:
        o.delivery_status = delivery_status  # type: ignore[attr-defined]
    return OrderRepository.update(db, o)

def delete_order(db: Session, order_id: int, buyer_id: int) -> None:
    o = OrderRepository.get_by_id(db, order_id)
    if not o or o.buyer_id != buyer_id:  # type: ignore[union-attr]
        raise ValueError("Order not found or access denied.")
    OrderRepository.delete(db, o)

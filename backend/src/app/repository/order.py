"""Order repository.

This module provides data access layer for order operations.
"""

from sqlalchemy.orm import Session

from app.models.order import Order
from app.schemas.order import OrderCreate, OrderBase


class OrderRepository:
    """Repository for order data access."""

    @staticmethod
    def get_by_id(db: Session, order_id: int) -> Order | None:
        """
        Get order by ID.
        """
        return db.query(Order).filter(Order.id == order_id).first()

    @staticmethod
    def get_by_auction(db: Session, auction_id: int) -> Order | None:
        """
        Get order for a specific auction (auction_id is unique in orders).
        """
        return db.query(Order).filter(Order.auction_id == auction_id).first()

    @staticmethod
    def create(
        db: Session,
        order: OrderCreate,
        buyer_id: int,
        final_amount: float,
        status: OrderBase | None = None,
    ) -> Order:
        """
        Create a new order.

        Args:
            db: Database session
            order: Order creation data (provides auction_id)
            buyer_id: ID of the buyer placing the order
            final_amount: Final amount to store on the order
            status: Optional OrderBase to set payment_status / delivery_status

        Returns:
            Order: Created order
        """
        db_order = Order(
            auction_id=order.auction_id,
            buyer_id=buyer_id,
            final_amount=final_amount,
            payment_status=(status.payment_status if status else "pending"),
            delivery_status=(status.delivery_status if status else "processing"),
        )
        db.add(db_order)
        db.commit()
        db.refresh(db_order)
        return db_order

    @staticmethod
    def update(db: Session, db_order: Order) -> Order:
        """
        Update order (mutate db_order before calling).
        """
        db.commit()
        db.refresh(db_order)
        return db_order

    @staticmethod
    def delete(db: Session, db_order: Order) -> None:
        """
        Delete order.
        """
        db.delete(db_order)
        db.commit()

    @staticmethod
    def get_all_for_buyer(db: Session, buyer_id: int) -> list[Order]:
        """
        Get all orders for a buyer.
        """
        return db.query(Order).filter(Order.buyer_id == buyer_id).all()

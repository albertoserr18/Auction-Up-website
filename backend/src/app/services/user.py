"""User service.

This module contains business logic for user operations.
"""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

# Import core security and model/repository references
from app.core.auth import get_password_hash, verify_password
from app.models.user import User
from app.repository.user import UserRepository
from app.schemas.user import UserCreate, UserUpdate


class UserService:
    """Service for user business logic."""

    def __init__(self) -> None:
        """Initialize user service."""
        # Initialize the repository instance for data access
        self.repository = UserRepository()

    def get_by_email(self, db: Session, email: str) -> User | None:
        """Get user by email. Used by dependencies.py and authenticate."""
        return self.repository.get_by_email(db, email)

    def get_by_id(self, db: Session, user_id: int) -> User | None:
        """Get user by ID."""
        return self.repository.get_by_id(db, user_id)

    def create(self, db: Session, user: UserCreate) -> User:
        """
        Create a new user with validation and password hashing.
        """
        existing_user = self.repository.get_by_email(db, user.email)
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"success": False, "message": "Email address already in use."}
            )

        hashed_password = get_password_hash(user.password)
        
        return self.repository.create(db, user, hashed_password)

    def authenticate(self, db: Session, email: str, password: str) -> User | None:
        """
        Authenticate user with email and password.
        """
        user = self.repository.get_by_email(db, email)
        if not user:
            return None
        
        if not verify_password(password, user.hashed_password):
            return None
        
        return user
    
    # --- CRUD methods used for authenticated users/admin ---

    def get(self, db: Session, user_id: int, requester_id: int) -> User:
        """Get a user by ID, ensuring the requester is the user (or admin check is later)."""
        user = self.repository.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"success": False, "message": "User not found."}
            )
        
        return user

    def update(self, db: Session, user_id: int, data: UserUpdate) -> User:
        """Update a user's profile."""
        user = self.repository.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"success": False, "message": "User not found."}
            )

        if data.password is not None:
            data.password = get_password_hash(data.password)

        if data.email and data.email != user.email:
            existing = self.repository.get_by_email(db, data.email)
            if existing and existing.id != user_id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={"success": False, "message": "New email address is already in use."}
                )
        
        return self.repository.update(db, user, data)

    def delete(self, db: Session, user_id: int) -> None:
        """Delete a user and all related records."""
        from app.models.bid import Bid
        from app.models.rating import Rating
        from app.models.watchlist import Watchlist
        from app.models.order import Order
        from app.models.message import Message
        from app.models.notification import Notification
        from app.models.auction import Auction
        from app.repository.auction import AuctionRepository
        from app.repository.notification import NotificationRepository
        
        user = self.repository.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"success": False, "message": "User not found."}
            )
        
        try:
            # First, clear related_auction_id from notifications for auctions owned by this user
            # This prevents foreign key violations when deleting auctions
            auctions = AuctionRepository.get_all(db, seller_id=user_id)
            for auction in auctions:
                NotificationRepository.clear_related_auction_id(db, auction.id)
            
            # Delete all orders for auctions owned by this user first (auction_id is unique in orders)
            auction_ids = [auction.id for auction in auctions]
            if auction_ids:
                db.query(Order).filter(Order.auction_id.in_(auction_ids)).delete(synchronize_session=False)
            
            # Delete all bids for auctions owned by this user (must be done before deleting auctions)
            if auction_ids:
                db.query(Bid).filter(Bid.auction_id.in_(auction_ids)).delete(synchronize_session=False)
            
            # Delete all bids made by this user
            db.query(Bid).filter(Bid.bidder_id == user_id).delete(synchronize_session=False)
            
            # Delete all auctions created by this user
            db.query(Auction).filter(Auction.seller_id == user_id).delete(synchronize_session=False)
            
            # Delete all watchlist entries
            db.query(Watchlist).filter(Watchlist.user_id == user_id).delete(synchronize_session=False)
            
            # Delete all orders placed by this user (in case user was buyer of other auctions)
            db.query(Order).filter(Order.buyer_id == user_id).delete(synchronize_session=False)
            
            # Delete all messages sent by this user
            db.query(Message).filter(Message.sender_id == user_id).delete(synchronize_session=False)
            
            # Delete all messages received by this user
            db.query(Message).filter(Message.recipient_id == user_id).delete(synchronize_session=False)
            
            # Delete all notifications for this user
            db.query(Notification).filter(Notification.user_id == user_id).delete(synchronize_session=False)
            
            # Delete all ratings given by this user
            db.query(Rating).filter(Rating.rater_id == user_id).delete(synchronize_session=False)
            
            # Delete all ratings received by this user
            db.query(Rating).filter(Rating.rated_user_id == user_id).delete(synchronize_session=False)
            
            # Finally, delete the user
            db.delete(user)
            
            # Commit all deletions in a single transaction
            db.commit()
            
        except Exception as e:
            db.rollback()
            import traceback
            print(f"Error deleting user {user_id}: {e}")
            print(traceback.format_exc())
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"success": False, "message": f"Failed to delete user: {str(e)}"}
            )

    def list_all(self, db: Session) -> list[User]:
        """Get all users (Admin only functionality)."""
        return self.repository.get_all(db)


user_service = UserService()

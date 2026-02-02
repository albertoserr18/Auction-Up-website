import os
import secrets
from pydantic import Field
from pydantic_settings import BaseSettings

def get_secret_key() -> str:
    """Get SECRET_KEY from environment or generate a new one."""
    # Check if SECRET_KEY is in environment
    env_key = os.getenv("SECRET_KEY")
    if env_key:
        return env_key
    # Generate a secure random key if not provided
    return secrets.token_urlsafe(32)

class Settings(BaseSettings):
    # Metadata
    app_name: str = "Auction Up API"
    app_version: str = "0.1.0"
    API_V1_STR: str = "/api"

    # Security/JWT Configuration
    # Auto-generate SECRET_KEY if not provided via environment variable
    # Note: Auto-generated keys will change on restart, invalidating existing tokens
    secret_key: str = Field(
        default_factory=get_secret_key,
        description="The secret key used for JWT signing. Auto-generated if not provided.",
    )

    algorithm: str = Field(
        default="HS256",
        description="The algorithm used for JWT",
    )

    access_token_expire_minutes: int = Field(
        default=30,
        description="Access token expiration time in minutes",
    )

    # Database Configuration
    database_url: str = Field(
        default="postgresql://user:password@localhost:5432/auction_up", 
        description="PostgreSQL database connection URL",
    )

    class Config:
        env_file = ".env" 
        env_file_encoding = "utf-8"
        case_sensitive = False

settings = Settings()
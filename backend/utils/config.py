import os
from dotenv import load_dotenv
from dataclasses import dataclass

@dataclass
class Settings:
    """Application settings loaded from environment variables"""
    google_api_key: str = ""
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    frontend_port: int = 3000

def get_settings() -> Settings:
    """Get application settings, reloading from .env if updated"""
    load_dotenv(override=True)
    raw_key = os.getenv("GOOGLE_API_KEY", "").strip()
    return Settings(
        google_api_key=raw_key,
        backend_host=os.getenv("BACKEND_HOST", "0.0.0.0").strip(),
        backend_port=int(os.getenv("BACKEND_PORT", "8000")),
        frontend_port=int(os.getenv("FRONTEND_PORT", "3000"))
    )

def is_valid_gemini_key(key: str) -> bool:
    """Check if the key is not empty and not a placeholder"""
    if not key:
        return False
    lower = key.lower().strip()
    if lower in ["your_api_key", "your_actual_api_key_here", "your_gemini_api_key_here", "none", ""]:
        return False
    if "your_api" in lower or "placeholder" in lower:
        return False
    return True

from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env", override=True)


class Settings(BaseSettings):
    database_url: str = "postgresql://banksim:banksim_dev_2026@localhost:5432/banksim"
    game_session_duration_minutes: int = 15
    days_per_session: int = 5
    jwt_secret: str = "banksim-secret-key-change-in-prod-2026"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440

    model_config = SettingsConfigDict(env_file=ROOT_DIR / ".env", extra="ignore")


settings = Settings()

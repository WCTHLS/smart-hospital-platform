"""Backwards-compatible wrapper for central inventory seeding."""
from app.core.database import init_db
from app.seed_inventory import seed_inventory

if __name__ == "__main__":
    init_db()
    seed_inventory()

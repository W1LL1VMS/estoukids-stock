"""CLI utility to initialize and seed the SQLite database."""
from __future__ import annotations

import argparse

from app.database import Base, SessionLocal, engine
from app.seed import seed_database_if_empty


def main() -> None:
    parser = argparse.ArgumentParser(description="Initialise et pré-remplit la base SQLite Atelier Stock.")
    parser.add_argument("--reset", action="store_true", help="Recrée toutes les tables avant de pré-remplir.")
    args = parser.parse_args()

    if args.reset:
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        seeded = seed_database_if_empty(db)
        if seeded:
            print("Base de données initialisée avec 15 articles réalistes (vêtements & chaussures).")
        else:
            print("La base de données contient déjà des articles. Utilisez --reset pour réinitialiser.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

from alembic import context
from sqlalchemy import engine_from_config, pool
from app.db import engine
from app.models import Base
config=context.config
target_metadata=Base.metadata
def run_migrations_offline():
    context.configure(url=engine.url, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction(): context.run_migrations()
def run_migrations_online():
    with engine.connect() as connection:
        context.configure(connection=connection,target_metadata=target_metadata)
        with context.begin_transaction(): context.run_migrations()
if context.is_offline_mode(): run_migrations_offline()
else: run_migrations_online()

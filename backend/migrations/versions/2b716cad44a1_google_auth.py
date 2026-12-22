"""Support Google verified accounts."""
from alembic import op
import sqlalchemy as sa
revision="2b716cad44a1"
down_revision="ee89cf905304"
branch_labels=None
depends_on=None
def upgrade():
    with op.batch_alter_table("users") as batch:
        batch.alter_column("password", existing_type=sa.String(), nullable=True)
        batch.add_column(sa.Column("google_sub",sa.String(),nullable=True))
        batch.create_index("ix_users_google_sub",["google_sub"],unique=True)
def downgrade():
    op.drop_index("ix_users_google_sub",table_name="users")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("google_sub")
        batch.alter_column("password",existing_type=sa.String(),nullable=False)

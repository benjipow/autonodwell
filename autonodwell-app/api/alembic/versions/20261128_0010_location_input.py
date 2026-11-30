"""where the customer wants to build: raw place text and detected type

Revision ID: 0010
Revises: 0009
Create Date: 2026-11-28 11:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0010'
down_revision: str | None = '0009'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column('designs', sa.Column('location_input', sa.String(length=2000), nullable=True))
    op.add_column('designs', sa.Column('location_input_type', sa.String(length=20), nullable=True))


def downgrade() -> None:
    op.drop_column('designs', 'location_input_type')
    op.drop_column('designs', 'location_input')

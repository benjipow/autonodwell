"""design step next action: review with a licensed architect (Build Backward pillar 2)

Revision ID: 0011
Revises: 0010
Create Date: 2026-11-30 10:10:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '0011'
down_revision: str | None = '0010'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NEW = "Review your design with a licensed architect in a free 30-minute call."
OLD = "Review your design with an Autonodwell consultant."


def _set(value: str) -> None:
    op.execute(sa.text("UPDATE path_stages SET next_action = :v WHERE slug = 'design'").bindparams(v=value))


def upgrade() -> None:
    _set(NEW)


def downgrade() -> None:
    _set(OLD)

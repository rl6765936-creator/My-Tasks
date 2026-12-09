"""task category (work / studies / personal / home / errands / other)

Revision ID: c5d2a8e1f4b7
Revises: b7e1c4d9a2f3
Create Date: 2026-12-10 01:00:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c5d2a8e1f4b7'
down_revision: Union[str, None] = 'b7e1c4d9a2f3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('tasks', schema=None) as batch_op:
        batch_op.add_column(sa.Column('category', sa.String(length=20), nullable=False, server_default='other'))


def downgrade() -> None:
    with op.batch_alter_table('tasks', schema=None) as batch_op:
        batch_op.drop_column('category')

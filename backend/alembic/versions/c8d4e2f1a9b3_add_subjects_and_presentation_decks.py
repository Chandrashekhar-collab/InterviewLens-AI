"""add_subjects_and_presentation_decks

Revision ID: c8d4e2f1a9b3
Revises: b7c9d1e3f5a2
Create Date: 2026-12-21 12:36:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c8d4e2f1a9b3'
down_revision: Union[str, Sequence[str], None] = 'b7c9d1e3f5a2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add subject columns on questions/interviews and create presentation_decks/presentation_slides."""
    with op.batch_alter_table('questions', schema=None) as batch_op:
        batch_op.add_column(sa.Column('subject', sa.String(length=50), nullable=True))
        batch_op.create_index(batch_op.f('ix_questions_subject'), ['subject'], unique=False)

    with op.batch_alter_table('interviews', schema=None) as batch_op:
        batch_op.add_column(sa.Column('subject', sa.String(length=50), nullable=True))
        batch_op.create_index(batch_op.f('ix_interviews_subject'), ['subject'], unique=False)

    op.create_table(
        'presentation_decks',
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('original_filename', sa.String(length=255), nullable=False),
        sa.Column('file_format', sa.String(length=20), nullable=False),
        sa.Column('file_size_bytes', sa.Integer(), nullable=False),
        sa.Column('stored_filename', sa.String(length=255), nullable=False),
        sa.Column('storage_dir', sa.String(length=500), nullable=False),
        sa.Column('processing_status', sa.String(length=20), nullable=False),
        sa.Column('rendering_mode', sa.String(length=30), nullable=True),
        sa.Column('slide_count', sa.Integer(), nullable=False),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('presentation_decks', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_presentation_decks_processing_status'), ['processing_status'], unique=False)
        batch_op.create_index(batch_op.f('ix_presentation_decks_stored_filename'), ['stored_filename'], unique=True)
        batch_op.create_index(batch_op.f('ix_presentation_decks_user_id'), ['user_id'], unique=False)

    op.create_table(
        'presentation_slides',
        sa.Column('deck_id', sa.Uuid(), nullable=False),
        sa.Column('slide_index', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=300), nullable=True),
        sa.Column('extracted_text', sa.Text(), nullable=True),
        sa.Column('speaker_notes', sa.Text(), nullable=True),
        sa.Column('width', sa.Integer(), nullable=True),
        sa.Column('height', sa.Integer(), nullable=True),
        sa.Column('image_filename', sa.String(length=255), nullable=True),
        sa.Column('thumbnail_filename', sa.String(length=255), nullable=True),
        sa.Column('structured_content', sa.JSON(), nullable=True),
        sa.Column('processing_status', sa.String(length=20), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['deck_id'], ['presentation_decks.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('deck_id', 'slide_index', name='uq_deck_slide_index'),
    )
    with op.batch_alter_table('presentation_slides', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_presentation_slides_deck_id'), ['deck_id'], unique=False)

    with op.batch_alter_table('presentation_sessions', schema=None) as batch_op:
        batch_op.add_column(sa.Column('deck_id', sa.Uuid(), nullable=True))
        batch_op.create_index(batch_op.f('ix_presentation_sessions_deck_id'), ['deck_id'], unique=False)
        batch_op.create_foreign_key(
            'fk_presentation_sessions_deck_id',
            'presentation_decks',
            ['deck_id'],
            ['id'],
            ondelete='SET NULL',
        )


def downgrade() -> None:
    """Revert subject columns and presentation deck tables."""
    with op.batch_alter_table('presentation_sessions', schema=None) as batch_op:
        batch_op.drop_constraint('fk_presentation_sessions_deck_id', type_='foreignkey')
        batch_op.drop_index(batch_op.f('ix_presentation_sessions_deck_id'))
        batch_op.drop_column('deck_id')

    with op.batch_alter_table('presentation_slides', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_presentation_slides_deck_id'))
    op.drop_table('presentation_slides')

    with op.batch_alter_table('presentation_decks', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_presentation_decks_user_id'))
        batch_op.drop_index(batch_op.f('ix_presentation_decks_stored_filename'))
        batch_op.drop_index(batch_op.f('ix_presentation_decks_processing_status'))
    op.drop_table('presentation_decks')

    with op.batch_alter_table('interviews', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_interviews_subject'))
        batch_op.drop_column('subject')

    with op.batch_alter_table('questions', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_questions_subject'))
        batch_op.drop_column('subject')

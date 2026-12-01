"""upgrade_feedback_telemetry_and_presentations

Revision ID: b7c9d1e3f5a2
Revises: 09ed87e7bcaa
Create Date: 2026-12-01 18:36:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7c9d1e3f5a2'
down_revision: Union[str, Sequence[str], None] = '09ed87e7bcaa'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema with enriched feedback, telemetry, presentation sessions, and persisted reports."""
    with op.batch_alter_table('answer_evaluations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('weaknesses', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('better_answer_structure', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('practical_examples', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('practice_recommendations', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('improved_answer_outline', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('follow_up_question', sa.Text(), nullable=True))
        batch_op.add_column(
            sa.Column('feedback_source', sa.String(length=50), nullable=False, server_default='deterministic-heuristic')
        )
        batch_op.add_column(sa.Column('correctness_limitation_note', sa.Text(), nullable=True))

    with op.batch_alter_table('interviews', schema=None) as batch_op:
        batch_op.add_column(sa.Column('persisted_report', sa.JSON(), nullable=True))

    op.create_table(
        'presentation_sessions',
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('topic', sa.String(length=300), nullable=False),
        sa.Column('target_audience', sa.String(length=150), nullable=False),
        sa.Column('target_duration_seconds', sa.Integer(), nullable=False),
        sa.Column('slide_outline', sa.JSON(), nullable=False),
        sa.Column('covered_slides', sa.JSON(), nullable=False),
        sa.Column('current_slide_index', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('actual_duration_seconds', sa.Integer(), nullable=True),
        sa.Column('audio_recording_id', sa.Uuid(), nullable=True),
        sa.Column('persisted_report', sa.JSON(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['audio_recording_id'], ['audio_recordings.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('presentation_sessions', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_presentation_sessions_status'), ['status'], unique=False)
        batch_op.create_index(batch_op.f('ix_presentation_sessions_user_id'), ['user_id'], unique=False)

    op.create_table(
        'head_orientation_records',
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('interview_id', sa.Uuid(), nullable=True),
        sa.Column('presentation_id', sa.Uuid(), nullable=True),
        sa.Column('source', sa.String(length=100), nullable=False),
        sa.Column('total_samples', sa.Integer(), nullable=False),
        sa.Column('valid_samples', sa.Integer(), nullable=False),
        sa.Column('measurement_coverage', sa.Float(), nullable=False),
        sa.Column('avg_yaw_deg', sa.Float(), nullable=True),
        sa.Column('avg_pitch_deg', sa.Float(), nullable=True),
        sa.Column('avg_roll_deg', sa.Float(), nullable=True),
        sa.Column('facing_camera_ratio', sa.Float(), nullable=True),
        sa.Column('direction_changes', sa.Integer(), nullable=False),
        sa.Column('tracking_interruptions', sa.Integer(), nullable=False),
        sa.Column('avg_confidence', sa.Float(), nullable=True),
        sa.Column('recorded_start_ms', sa.Integer(), nullable=True),
        sa.Column('recorded_end_ms', sa.Integer(), nullable=True),
        sa.Column('limitation_note', sa.Text(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['interview_id'], ['interviews.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['presentation_id'], ['presentation_sessions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('head_orientation_records', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_head_orientation_records_interview_id'), ['interview_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_head_orientation_records_presentation_id'), ['presentation_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_head_orientation_records_user_id'), ['user_id'], unique=False)

    op.create_table(
        'gesture_observation_records',
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('interview_id', sa.Uuid(), nullable=True),
        sa.Column('presentation_id', sa.Uuid(), nullable=True),
        sa.Column('source', sa.String(length=100), nullable=False),
        sa.Column('total_samples', sa.Integer(), nullable=False),
        sa.Column('valid_samples', sa.Integer(), nullable=False),
        sa.Column('tracking_coverage', sa.Float(), nullable=False),
        sa.Column('avg_visible_hands', sa.Float(), nullable=True),
        sa.Column('hand_visibility_ratio', sa.Float(), nullable=False),
        sa.Column('recognized_gestures_breakdown', sa.JSON(), nullable=False),
        sa.Column('total_gesture_events', sa.Integer(), nullable=False),
        sa.Column('movement_observations_count', sa.Integer(), nullable=False),
        sa.Column('tracking_interruptions', sa.Integer(), nullable=False),
        sa.Column('avg_confidence', sa.Float(), nullable=True),
        sa.Column('recorded_start_ms', sa.Integer(), nullable=True),
        sa.Column('recorded_end_ms', sa.Integer(), nullable=True),
        sa.Column('limitation_note', sa.Text(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['interview_id'], ['interviews.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['presentation_id'], ['presentation_sessions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('gesture_observation_records', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_gesture_observation_records_interview_id'), ['interview_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_gesture_observation_records_presentation_id'), ['presentation_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_gesture_observation_records_user_id'), ['user_id'], unique=False)


def downgrade() -> None:
    """Revert schema changes cleanly."""
    with op.batch_alter_table('gesture_observation_records', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_gesture_observation_records_user_id'))
        batch_op.drop_index(batch_op.f('ix_gesture_observation_records_presentation_id'))
        batch_op.drop_index(batch_op.f('ix_gesture_observation_records_interview_id'))
    op.drop_table('gesture_observation_records')

    with op.batch_alter_table('head_orientation_records', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_head_orientation_records_user_id'))
        batch_op.drop_index(batch_op.f('ix_head_orientation_records_presentation_id'))
        batch_op.drop_index(batch_op.f('ix_head_orientation_records_interview_id'))
    op.drop_table('head_orientation_records')

    with op.batch_alter_table('presentation_sessions', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_presentation_sessions_user_id'))
        batch_op.drop_index(batch_op.f('ix_presentation_sessions_status'))
    op.drop_table('presentation_sessions')

    with op.batch_alter_table('interviews', schema=None) as batch_op:
        batch_op.drop_column('persisted_report')

    with op.batch_alter_table('answer_evaluations', schema=None) as batch_op:
        batch_op.drop_column('correctness_limitation_note')
        batch_op.drop_column('feedback_source')
        batch_op.drop_column('follow_up_question')
        batch_op.drop_column('improved_answer_outline')
        batch_op.drop_column('practice_recommendations')
        batch_op.drop_column('practical_examples')
        batch_op.drop_column('better_answer_structure')
        batch_op.drop_column('weaknesses')

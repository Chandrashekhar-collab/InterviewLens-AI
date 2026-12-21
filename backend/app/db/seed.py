"""Database seeder to populate the curated question bank."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.logging import logger
from app.engines.question_gen.question_bank import SEED_QUESTIONS
from app.models.question import Question


async def seed_question_bank(db: AsyncSession) -> int:
    """Ensure all curated seed questions exist in the database without duplicating rows."""
    existing_res = await db.execute(select(Question.question_text))
    existing_texts = set(existing_res.scalars().all())

    new_instances = []
    for q_data in SEED_QUESTIONS:
        if q_data["question_text"] in existing_texts:
            continue
        question = Question(
            subject=q_data.get("subject"),
            category=q_data["category"],
            difficulty=q_data["difficulty"],
            target_roles=q_data["target_roles"],
            question_text=q_data["question_text"],
            expected_duration_seconds=q_data["expected_duration_seconds"],
            ideal_answer_rubric=q_data["ideal_answer_rubric"],
            keywords=q_data["keywords"],
            is_active=True,
        )
        new_instances.append(question)
        db.add(question)

    if new_instances:
        await db.commit()
        logger.info(f"Seeded {len(new_instances)} curated questions into question bank.")

    return len(existing_texts) + len(new_instances)

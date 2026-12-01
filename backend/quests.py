"""
Misiones que guían la progresión después de descubrir combinaciones.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class QuestDefinition:
    id: str
    title: str
    description: str
    quest_type: str  # kills, level, spell, boss_kill, combine_count
    target: int | str
    reward_xp: int
    prerequisite: str | None = None


QUESTS: list[QuestDefinition] = [
    QuestDefinition(
        "first_steps", "Primeros Pasos", "Medita hasta descubrir tu primera runa.",
        "runes", 1, 30,
    ),
    QuestDefinition(
        "hunter_3", "Cazador Novato", "Derrota 3 enemigos en cualquier bioma.",
        "kills", 3, 50,
    ),
    QuestDefinition(
        "alchemist_1", "Alquimista", "Descubre 2 hechizos combinando runas.",
        "spells", 2, 60,
    ),
    QuestDefinition(
        "level_3", "Aprendiz Arcano", "Alcanza el nivel 3.",
        "level", 3, 40,
    ),
    QuestDefinition(
        "hunter_10", "Veterano de Guerra", "Derrota 10 enemigos.",
        "kills", 10, 100, prerequisite="hunter_3",
    ),
    QuestDefinition(
        "spell_hielo", "Maestro del Hielo", "Descubre el hechizo Hielo.",
        "spell", "hielo", 80, prerequisite="alchemist_1",
    ),
    QuestDefinition(
        "boss_aurora", "Guardián Caído", "Derrota al Guardián de la Aurora.",
        "boss_kill", "guardian_aurora", 120, prerequisite="level_3",
    ),
    QuestDefinition(
        "boss_shadow", "Luz en la Oscuridad", "Derrota a la Sombra Primordial.",
        "boss_kill", "sombra_primordial", 200, prerequisite="boss_aurora",
    ),
]


def quest_progress_value(player: Any, quest: QuestDefinition) -> int:
    if quest.quest_type == "kills":
        return player.total_kills
    if quest.quest_type == "level":
        return player.level
    if quest.quest_type == "runes":
        return len(player.runes)
    if quest.quest_type == "spells":
        return len(player.spells)
    if quest.quest_type == "spell":
        return 1 if quest.target in player.spells or quest.target in player.runes else 0
    if quest.quest_type == "boss_kill":
        return 1 if quest.target in player.defeated_bosses else 0
    return 0


def quest_target_value(quest: QuestDefinition) -> int:
    if isinstance(quest.target, int):
        return quest.target
    return 1


def is_quest_complete(player: Any, quest: QuestDefinition) -> bool:
    return quest_progress_value(player, quest) >= quest_target_value(quest)


def quests_for_player(player: Any) -> list[dict[str, Any]]:
    result = []
    for q in QUESTS:
        if q.prerequisite and q.prerequisite not in player.completed_quests:
            continue
        if q.id in player.completed_quests:
            status = "completed"
        elif is_quest_complete(player, q):
            status = "ready"
        else:
            status = "active"

        current = quest_progress_value(player, q)
        target = quest_target_value(q)
        result.append({
            "id": q.id,
            "title": q.title,
            "description": q.description,
            "status": status,
            "progress": min(current, target),
            "target": target,
            "reward_xp": q.reward_xp,
        })
    return result


def claim_ready_quests(player: Any) -> list[str]:
    """Reclama misiones listas y otorga XP. Retorna ids reclamados."""
    claimed = []
    for q in QUESTS:
        if q.id in player.completed_quests:
            continue
        if q.prerequisite and q.prerequisite not in player.completed_quests:
            continue
        if is_quest_complete(player, q):
            player.completed_quests.add(q.id)
            player.add_xp(q.reward_xp, silent=True)
            claimed.append(q.id)
    return claimed

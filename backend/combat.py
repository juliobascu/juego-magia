"""
Sistema de combate: enemigos, daño elemental y acciones mágicas.
"""
from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Any


ELEMENT_STRONG_AGAINST: dict[str, str] = {
    "agua": "fuego",
    "fuego": "viento",
    "viento": "tierra",
    "tierra": "agua",
    "luz": "oscuridad",
    "oscuridad": "luz",
}

# Poder de combate por runa/hechizo: elemento, poder base, coste de maná
MAGICAL_ACTIONS: dict[str, dict[str, int | str]] = {
    "agua": {"element": "agua", "power": 10, "mana": 5},
    "fuego": {"element": "fuego", "power": 12, "mana": 6},
    "tierra": {"element": "tierra", "power": 11, "mana": 5},
    "viento": {"element": "viento", "power": 9, "mana": 4},
    "luz": {"element": "luz", "power": 14, "mana": 8},
    "oscuridad": {"element": "oscuridad", "power": 14, "mana": 8},
    "vapor": {"element": "agua", "power": 16, "mana": 10},
    "pantano": {"element": "tierra", "power": 15, "mana": 9},
    "hielo": {"element": "agua", "power": 20, "mana": 12},
    "lava": {"element": "fuego", "power": 22, "mana": 14},
    "tormenta": {"element": "viento", "power": 21, "mana": 13},
    "equilibrio": {"element": "luz", "power": 24, "mana": 16},
    "arcoiris": {"element": "luz", "power": 18, "mana": 11},
    "abismo": {"element": "oscuridad", "power": 23, "mana": 15},
    "polvo": {"element": "tierra", "power": 14, "mana": 8},
    "niebla": {"element": "agua", "power": 19, "mana": 11},
    "obsidiana": {"element": "tierra", "power": 26, "mana": 15},
    "arcilla": {"element": "tierra", "power": 17, "mana": 10},
    "relampago_sagrado": {"element": "luz", "power": 30, "mana": 18},
}


@dataclass(frozen=True)
class EnemyTemplate:
    id: str
    name: str
    element: str
    base_hp: int
    base_attack: int
    xp: int
    biome_ids: tuple[str, ...]
    min_level: int = 1
    is_boss: bool = False
    description: str = ""


ENEMIES: list[EnemyTemplate] = [
    EnemyTemplate("slime_agua", "Slime Acuático", "agua", 28, 6, 18, ("lago",), description="Gelatinoso y hambriento."),
    EnemyTemplate("pez_espectral", "Pez Espectral", "agua", 38, 9, 26, ("lago",), min_level=2),
    EnemyTemplate("salamandra", "Salamandra Ígnea", "fuego", 42, 11, 28, ("volcan",)),
    EnemyTemplate("golem_ceniza", "Gólem de Ceniza", "fuego", 58, 13, 38, ("volcan",), min_level=3),
    EnemyTemplate("goblin", "Goblin de Colina", "tierra", 32, 8, 20, ("colinas",)),
    EnemyTemplate("lobo_sombra", "Lobo Sombrío", "oscuridad", 48, 12, 32, ("colinas",), min_level=2),
    EnemyTemplate("harpia", "Harpía del Viento", "viento", 52, 14, 36, ("cumbre_viento",), min_level=2),
    EnemyTemplate("wisp_luz", "Wisp Radiante", "luz", 44, 10, 30, ("santuario",), min_level=3),
    EnemyTemplate(
        "guardian_aurora", "Guardián de la Aurora", "luz", 90, 16, 70,
        ("santuario",), min_level=4, is_boss=True,
        description="Mini-jefe que protege el santuario.",
    ),
    EnemyTemplate(
        "sombra_primordial", "Sombra Primordial", "oscuridad", 140, 22, 150,
        ("cueva_oscura",), min_level=5, is_boss=True,
        description="Jefe final de la caverna. Débil contra magia de Luz.",
    ),
]


def xp_for_level(level: int) -> int:
    return 80 + (level - 1) * 45


def max_hp_for_level(level: int) -> int:
    return 100 + (level - 1) * 18


def max_mana_for_level(level: int) -> int:
    return 50 + (level - 1) * 12


def element_multiplier(attack_element: str, defend_element: str) -> float:
    if ELEMENT_STRONG_AGAINST.get(attack_element) == defend_element:
        return 1.6
    if ELEMENT_STRONG_AGAINST.get(defend_element) == attack_element:
        return 0.6
    return 1.0


def get_action_stats(action_id: str) -> dict[str, int | str] | None:
    return MAGICAL_ACTIONS.get(action_id.lower())


def scale_enemy(template: EnemyTemplate, player_level: int) -> dict[str, Any]:
    level_factor = 1 + (player_level - 1) * 0.12
    hp = int(template.base_hp * level_factor)
    attack = int(template.base_attack * level_factor)
    xp = int(template.xp * (1 + (player_level - 1) * 0.08))
    return {
        "id": template.id,
        "name": template.name,
        "element": template.element,
        "hp": hp,
        "max_hp": hp,
        "attack": attack,
        "xp_reward": xp,
        "is_boss": template.is_boss,
        "description": template.description,
    }


def pick_random_enemy(biome_id: str, player_level: int, force_boss: bool = False) -> dict[str, Any] | None:
    pool = [
        e for e in ENEMIES
        if biome_id in e.biome_ids
        and player_level >= e.min_level
        and (e.is_boss == force_boss)
    ]
    if not pool and not force_boss:
        pool = [e for e in ENEMIES if biome_id in e.biome_ids and player_level >= e.min_level]
    if not pool:
        return None
    template = random.choice(pool)
    return scale_enemy(template, player_level)


def calculate_damage(
    action_id: str,
    attacker_level: int,
    defender_element: str,
) -> tuple[int, str, int, str]:
    """
    Retorna (daño, elemento, coste_maná, etiqueta_efectividad).
    """
    stats = get_action_stats(action_id)
    if not stats:
        return 0, "neutral", 0, "invalid"

    element = str(stats["element"])
    power = int(stats["power"])
    mana = int(stats["mana"])
    level_bonus = 1 + (attacker_level - 1) * 0.08
    mult = element_multiplier(element, defender_element)

    damage = max(1, int(power * level_bonus * mult))

    if mult >= 1.5:
        tag = "super_efectivo"
    elif mult <= 0.65:
        tag = "debil"
    else:
        tag = "normal"

    return damage, element, mana, tag


def enemy_attack_damage(enemy_attack: int, player_level: int) -> int:
    mitigation = 1 - min(0.35, (player_level - 1) * 0.03)
    return max(1, int(enemy_attack * mitigation))

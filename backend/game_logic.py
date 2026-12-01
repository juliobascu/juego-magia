"""
Lógica central del juego: runas, recetas, biomas, combate y progresión.
"""
from __future__ import annotations

import random
import uuid
from dataclasses import dataclass, field
from typing import Any

from combat import (
    calculate_damage,
    enemy_attack_damage,
    get_action_stats,
    max_hp_for_level,
    max_mana_for_level,
    pick_random_enemy,
    xp_for_level,
)
from quests import claim_ready_quests, quests_for_player


# --- Runas y hechizos ---

BASE_RUNES: frozenset[str] = frozenset({
    "agua", "fuego", "tierra", "viento", "luz", "oscuridad",
})

RECIPES: dict[tuple[str, str], str] = {
    ("agua", "fuego"): "vapor",
    ("agua", "tierra"): "pantano",
    ("agua", "viento"): "hielo",
    ("fuego", "tierra"): "lava",
    ("fuego", "viento"): "tormenta",
    ("luz", "oscuridad"): "equilibrio",
    ("luz", "agua"): "arcoiris",
    ("oscuridad", "tierra"): "abismo",
    ("tierra", "viento"): "polvo",
    ("hielo", "fuego"): "niebla",
    ("lava", "agua"): "obsidiana",
    ("vapor", "tierra"): "arcilla",
    ("tormenta", "luz"): "relampago_sagrado",
}


def recipe_key(rune_a: str, rune_b: str) -> tuple[str, str]:
    a, b = rune_a.lower().strip(), rune_b.lower().strip()
    return (a, b) if a <= b else (b, a)


def try_combine(rune_a: str, rune_b: str) -> tuple[bool, str | None, str]:
    key = recipe_key(rune_a, rune_b)
    spell = RECIPES.get(key)
    if spell:
        return True, spell, f"¡Has descubierto el hechizo: {spell.replace('_', ' ').title()}!"
    return False, None, "Las runas chocan sin armonía... esta combinación no existe."


# --- Biomas ---

@dataclass(frozen=True)
class BiomeDefinition:
    id: str
    name: str
    description: str
    base_rune: str
    meditation_gain: tuple[int, int]
    required_spell: str | None = None
    required_rune: str | None = None
    min_level: int = 1


BIOMES: dict[str, BiomeDefinition] = {
    "lago": BiomeDefinition(
        id="lago", name="Lago Cristalino",
        description="Aguas quietas que reflejan otro cielo.",
        base_rune="agua", meditation_gain=(12, 22),
    ),
    "volcan": BiomeDefinition(
        id="volcan", name="Volcán Dormido",
        description="Ceniza y calor; el magma susurra secretos.",
        base_rune="fuego", meditation_gain=(10, 20),
    ),
    "colinas": BiomeDefinition(
        id="colinas", name="Colinas Verdes",
        description="Tierra fértil bajo un cielo desconocido.",
        base_rune="tierra", meditation_gain=(12, 22),
    ),
    "cumbre_viento": BiomeDefinition(
        id="cumbre_viento", name="Cumbre del Viento",
        description="Vientos eternos en la cima del mundo.",
        base_rune="viento", meditation_gain=(10, 18),
    ),
    "santuario": BiomeDefinition(
        id="santuario", name="Santuario de la Aurora",
        description="Rayos de luz que atraviesan ruinas antiguas.",
        base_rune="luz", meditation_gain=(8, 16),
        required_rune="viento", min_level=2,
    ),
    "cueva_oscura": BiomeDefinition(
        id="cueva_oscura", name="Cueva Oscura",
        description="Profundidades donde la luz no llega.",
        base_rune="oscuridad", meditation_gain=(6, 14),
        required_spell="luz", min_level=4,
    ),
}

MEDITATION_THRESHOLD = 100


# --- Estado del jugador ---

@dataclass
class PlayerState:
    player_id: str
    runes: set[str] = field(default_factory=set)
    spells: set[str] = field(default_factory=set)
    meditation_progress: dict[str, int] = field(default_factory=dict)
    current_biome: str | None = None
    last_message: str = "Despiertas en un mundo isekai. Explora, medita y combate criaturas."

    level: int = 1
    xp: int = 0
    hp: int = 100
    max_hp: int = 100
    mana: int = 50
    max_mana: int = 50
    total_kills: int = 0
    defeated_bosses: set[str] = field(default_factory=set)
    completed_quests: set[str] = field(default_factory=set)
    combat: dict[str, Any] | None = None

    def __post_init__(self) -> None:
        self.max_hp = max_hp_for_level(self.level)
        self.max_mana = max_mana_for_level(self.level)
        self.hp = self.max_hp
        self.mana = self.max_mana

    def to_dict(self) -> dict[str, Any]:
        biomes_status = []
        for bid, biome in BIOMES.items():
            progress = self.meditation_progress.get(bid, 0)
            unlocked, reason = self.is_biome_accessible(bid)
            biomes_status.append({
                "id": bid,
                "name": biome.name,
                "description": biome.description,
                "base_rune": biome.base_rune,
                "progress": progress,
                "progress_max": MEDITATION_THRESHOLD,
                "accessible": unlocked,
                "lock_reason": reason if not unlocked else None,
                "rune_unlocked": biome.base_rune in self.runes,
                "min_level": biome.min_level,
            })

        inventory = sorted(self.runes | self.spells)
        combat_actions = []
        for item in inventory:
            stats = get_action_stats(item)
            if stats:
                combat_actions.append({
                    "id": item,
                    "label": item.replace("_", " ").title(),
                    "element": stats["element"],
                    "power": stats["power"],
                    "mana": stats["mana"],
                })

        return {
            "player_id": self.player_id,
            "runes": sorted(self.runes),
            "spells": sorted(self.spells),
            "inventory": inventory,
            "combat_actions": combat_actions,
            "meditation_progress": dict(self.meditation_progress),
            "current_biome": self.current_biome,
            "last_message": self.last_message,
            "biomes": biomes_status,
            "level": self.level,
            "xp": self.xp,
            "xp_to_next": xp_for_level(self.level),
            "hp": self.hp,
            "max_hp": self.max_hp,
            "mana": self.mana,
            "max_mana": self.max_mana,
            "total_kills": self.total_kills,
            "in_combat": self.combat is not None,
            "combat": self.combat,
            "quests": quests_for_player(self),
            "defeated_bosses": sorted(self.defeated_bosses),
        }

    def has_unlock(self, spell_or_rune: str) -> bool:
        key = spell_or_rune.lower()
        return key in self.runes or key in self.spells

    def is_biome_accessible(self, biome_id: str) -> tuple[bool, str | None]:
        biome = BIOMES.get(biome_id)
        if not biome:
            return False, "Bioma desconocido."

        if self.level < biome.min_level:
            return False, f"Requiere nivel {biome.min_level}"

        if biome.required_spell and not self.has_unlock(biome.required_spell):
            label = biome.required_spell.replace("_", " ").title()
            return False, f"Requiere descubrir: {label}"

        if biome.required_rune and biome.required_rune not in self.runes:
            label = biome.required_rune.replace("_", " ").title()
            return False, f"Requiere la runa: {label}"

        return True, None

    def add_xp(self, amount: int, silent: bool = False) -> list[str]:
        if amount <= 0:
            return []
        self.xp += amount
        level_ups = []
        while self.xp >= xp_for_level(self.level):
            self.xp -= xp_for_level(self.level)
            self.level += 1
            self.max_hp = max_hp_for_level(self.level)
            self.max_mana = max_mana_for_level(self.level)
            self.hp = self.max_hp
            self.mana = self.max_mana
            level_ups.append(self.level)
        if level_ups and not silent:
            levels = ", ".join(str(l) for l in level_ups)
            self.last_message += f" ¡Subiste al nivel {levels}!"
        return level_ups

    def _check_quests(self) -> None:
        claimed = claim_ready_quests(self)
        if claimed:
            titles = ", ".join(c.replace("_", " ").title() for c in claimed)
            self.last_message += f" Misión completada: {titles}."

    def meditate(self, biome_id: str) -> dict[str, Any]:
        if self.combat:
            self.last_message = "No puedes meditar durante un combate."
            return {"success": False, "message": self.last_message}

        biome = BIOMES.get(biome_id)
        if not biome:
            self.last_message = "Ese lugar no existe en este mundo."
            return {"success": False, "message": self.last_message}

        accessible, lock_reason = self.is_biome_accessible(biome_id)
        if not accessible:
            self.last_message = lock_reason or "No puedes entrar aún."
            return {"success": False, "message": self.last_message, "locked": True}

        self.current_biome = biome_id
        progress = self.meditation_progress.get(biome_id, 0)
        mana_restore = random.randint(8, 18)
        self.mana = min(self.max_mana, self.mana + mana_restore)

        if biome.base_rune in self.runes:
            gain = random.randint(2, 5)
            self.last_message = (
                f"Reflexionas en {biome.name}. Maná +{mana_restore}. "
                f"Comprensión +{gain} ({progress}%)."
            )
        else:
            lo, hi = biome.meditation_gain
            gain = random.randint(lo, hi)
            progress = min(MEDITATION_THRESHOLD, progress + gain)
            self.meditation_progress[biome_id] = progress

            if progress >= MEDITATION_THRESHOLD:
                self.runes.add(biome.base_rune)
                self.last_message = (
                    f"¡Runa {biome.base_rune.title()} descubierta! Maná +{mana_restore}."
                )
                self.add_xp(25)
            else:
                self.last_message = (
                    f"Meditas en {biome.name}... +{gain}% ({progress}/{MEDITATION_THRESHOLD}). "
                    f"Maná +{mana_restore}."
                )

        self._check_quests()
        return {
            "success": True,
            "message": self.last_message,
            "biome_id": biome_id,
            "progress": self.meditation_progress.get(biome_id, progress),
            "progress_max": MEDITATION_THRESHOLD,
            "mana_restored": mana_restore,
            "new_rune": biome.base_rune if biome.base_rune in self.runes and progress >= MEDITATION_THRESHOLD else None,
        }

    def combine(self, rune_a: str, rune_b: str) -> dict[str, Any]:
        a, b = rune_a.lower().strip(), rune_b.lower().strip()
        inventory = self.runes | self.spells

        if a not in inventory or b not in inventory:
            self.last_message = "No posees ambas runas o hechizos para combinar."
            return {"success": False, "message": self.last_message}

        if a == b:
            self.last_message = "Combinar una runa consigo misma no produce magia."
            return {"success": False, "message": self.last_message}

        ok, spell, msg = try_combine(a, b)
        self.last_message = msg

        if not ok:
            return {"success": False, "message": msg}

        if spell in self.spells:
            return {
                "success": True,
                "message": f"Ya conocías el hechizo {spell.replace('_', ' ').title()}.",
                "spell": spell,
                "already_known": True,
            }

        self.spells.add(spell)
        self.add_xp(35)
        self._check_quests()
        return {
            "success": True,
            "message": msg,
            "spell": spell,
            "already_known": False,
        }

    def explore(self, biome_id: str | None = None, hunt_boss: bool = False) -> dict[str, Any]:
        bid = biome_id or self.current_biome
        if not bid:
            self.last_message = "Selecciona un bioma antes de explorar."
            return {"success": False, "message": self.last_message}

        if self.combat:
            self.last_message = "Ya estás en combate."
            return {"success": False, "message": self.last_message}

        accessible, lock_reason = self.is_biome_accessible(bid)
        if not accessible:
            self.last_message = lock_reason or "Zona bloqueada."
            return {"success": False, "message": self.last_message, "locked": True}

        self.current_biome = bid
        enemy = pick_random_enemy(bid, self.level, force_boss=hunt_boss)
        if not enemy:
            self.last_message = "No hay criaturas aquí acorde a tu nivel."
            return {"success": False, "message": self.last_message}

        self.combat = enemy
        self.last_message = f"¡Un {enemy['name']} aparece! ({enemy['element'].title()})"
        return {"success": True, "message": self.last_message, "enemy": enemy}

    def attack(self, action_id: str) -> dict[str, Any]:
        if not self.combat:
            self.last_message = "No hay enemigo activo."
            return {"success": False, "message": self.last_message}

        action_id = action_id.lower().strip()
        inventory = self.runes | self.spells
        if action_id not in inventory:
            self.last_message = "No conoces esa magia."
            return {"success": False, "message": self.last_message}

        stats = get_action_stats(action_id)
        if not stats:
            self.last_message = "Esa runa no puede usarse en combate."
            return {"success": False, "message": self.last_message}

        mana_cost = int(stats["mana"])
        if self.mana < mana_cost:
            self.last_message = f"Maná insuficiente ({self.mana}/{mana_cost}). Medita para recuperar."
            return {"success": False, "message": self.last_message}

        enemy = self.combat
        damage, element, _, effectiveness = calculate_damage(
            action_id, self.level, enemy["element"]
        )
        self.mana -= mana_cost
        enemy["hp"] = max(0, enemy["hp"] - damage)

        eff_msg = {
            "super_efectivo": " ¡Super efectivo!",
            "debil": " No fue muy efectivo...",
            "normal": "",
        }.get(effectiveness, "")

        log = [
            f"Lanzas {action_id.replace('_', ' ').title()} → {damage} de daño{eff_msg}"
        ]

        result: dict[str, Any] = {
            "success": True,
            "damage": damage,
            "effectiveness": effectiveness,
            "enemy_hp": enemy["hp"],
        }

        if enemy["hp"] <= 0:
            xp_gain = enemy["xp_reward"]
            self.add_xp(xp_gain)
            self.total_kills += 1
            if enemy.get("is_boss"):
                self.defeated_bosses.add(enemy["id"])
            log.append(f"¡{enemy['name']} derrotado! +{xp_gain} XP.")
            self.combat = None
            self._check_quests()
            result["victory"] = True
            result["xp_gained"] = xp_gain
        else:
            counter = enemy_attack_damage(enemy["attack"], self.level)
            self.hp = max(0, self.hp - counter)
            log.append(f"{enemy['name']} contraataca → {counter} de daño a ti.")

            if self.hp <= 0:
                self.hp = max(1, self.max_hp // 3)
                self.mana = max(1, self.mana // 2)
                self.combat = None
                log.append("Caes inconsciente... despiertas debilitado en el campamento.")
                result["defeat"] = True

        self.last_message = " ".join(log)
        result["message"] = self.last_message
        return result

    def flee(self) -> dict[str, Any]:
        if not self.combat:
            self.last_message = "No hay combate del que huir."
            return {"success": False, "message": self.last_message}

        if random.random() < 0.72:
            name = self.combat["name"]
            self.combat = None
            self.last_message = f"Escapas del {name}."
            return {"success": True, "message": self.last_message, "fled": True}

        counter = enemy_attack_damage(self.combat["attack"], self.level)
        self.hp = max(0, self.hp - counter)
        self.last_message = f"¡Fallo al huir! Recibes {counter} de daño."
        if self.hp <= 0:
            self.hp = max(1, self.max_hp // 3)
            self.combat = None
            self.last_message += " Caes inconsciente..."
        return {"success": False, "message": self.last_message, "fled": False}

    def rest(self) -> dict[str, Any]:
        if self.combat:
            self.last_message = "No puedes descansar en combate."
            return {"success": False, "message": self.last_message}

        hp_gain = int(self.max_hp * 0.45)
        mana_gain = int(self.max_mana * 0.55)
        self.hp = min(self.max_hp, self.hp + hp_gain)
        self.mana = min(self.max_mana, self.mana + mana_gain)
        self.last_message = f"Descansas. Vida +{hp_gain}, Maná +{mana_gain}."
        return {"success": True, "message": self.last_message}

    def arpg_defeat_enemy(self, enemy_id: str, biome_id: str, combo: int = 0) -> dict[str, Any]:
        from combat import ENEMIES, scale_enemy

        template = next((e for e in ENEMIES if e.id == enemy_id), None)
        if not template:
            self.last_message = "Enemigo desconocido."
            return {"success": False, "message": self.last_message}

        if biome_id not in template.biome_ids:
            self.last_message = "Enemigo fuera de zona."
            return {"success": False, "message": self.last_message}

        accessible, reason = self.is_biome_accessible(biome_id)
        if not accessible:
            self.last_message = reason or "Zona bloqueada."
            return {"success": False, "message": self.last_message}

        scaled = scale_enemy(template, self.level)
        xp_gain = scaled["xp_reward"]
        bonus = int(xp_gain * min(0.5, max(0, combo - 1) * 0.12)) if combo > 1 else 0
        total_xp = xp_gain + bonus
        self.add_xp(total_xp)
        self.total_kills += 1
        if template.is_boss:
            self.defeated_bosses.add(enemy_id)
        self.current_biome = biome_id
        self.last_message = f"¡{template.name} derrotado! +{total_xp} XP."
        if bonus > 0:
            self.last_message += f" (combo x{combo})"
        self._check_quests()
        return {
            "success": True,
            "message": self.last_message,
            "xp_gained": total_xp,
            "combo": combo,
        }

    def arpg_hurt(self, damage: int) -> dict[str, Any]:
        if damage <= 0:
            return {"success": False, "message": "Daño inválido."}

        self.hp = max(0, self.hp - damage)
        knocked = False
        if self.hp <= 0:
            self.hp = max(1, self.max_hp // 3)
            self.mana = max(1, self.mana // 2)
            knocked = True
            self.last_message = "Caes herido... despiertas debilitado."

        return {
            "success": True,
            "message": self.last_message if knocked else f"Recibes {damage} de daño.",
            "knocked": knocked,
            "damage": damage,
        }

    def arpg_spend_mana(self, amount: int) -> dict[str, Any]:
        if amount <= 0:
            return {"success": True}
        if self.mana < amount:
            return {"success": False, "message": "Sin maná."}
        self.mana -= amount
        return {"success": True}

    def arpg_pickup(self, kind: str, amount: int) -> dict[str, Any]:
        if amount <= 0:
            return {"success": False, "message": "Recogida inválida."}
        if kind == "mana":
            before = self.mana
            self.mana = min(self.max_mana, self.mana + amount)
            gained = self.mana - before
            self.last_message = f"Orbe de maná (+{gained})."
        elif kind == "hp":
            before = self.hp
            self.hp = min(self.max_hp, self.hp + amount)
            gained = self.hp - before
            self.last_message = f"Orbe de vida (+{gained})."
        else:
            return {"success": False, "message": "Tipo desconocido."}
        return {"success": True, "message": self.last_message}


# --- Almacén en memoria ---

_players: dict[str, PlayerState] = {}


def get_or_create_player(player_id: str | None = None) -> PlayerState:
    pid = player_id or str(uuid.uuid4())
    if pid not in _players:
        _players[pid] = PlayerState(player_id=pid)
    return _players[pid]


def get_player(player_id: str) -> PlayerState | None:
    return _players.get(player_id)


def reset_player(player_id: str) -> PlayerState:
    _players[player_id] = PlayerState(player_id=player_id)
    return _players[player_id]


def list_recipes_public() -> list[dict[str, str]]:
    return [
        {"rune_a": k[0], "rune_b": k[1], "spell": v}
        for k, v in sorted(RECIPES.items())
    ]

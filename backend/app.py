"""
API REST — JuegoMagia Isekai
"""
import os

from flask import Flask, jsonify, request
from flask_cors import CORS

from game_logic import (
    BIOMES,
    BASE_RUNES,
    get_or_create_player,
    get_player,
    list_recipes_public,
    reset_player,
)

app = Flask(__name__)
_origins = os.environ.get("CORS_ORIGINS", "http://localhost:4200,http://127.0.0.1:4200").split(",")
CORS(app, origins=[o.strip() for o in _origins if o.strip()])


def _player_id_from_request() -> str | None:
    return (
        request.headers.get("X-Player-Id")
        or request.args.get("player_id")
        or (request.get_json(silent=True) or {}).get("player_id")
    )


@app.route("/", methods=["GET"])
def index():
    """El frontend Angular corre en :4200; aquí solo la API."""
    return jsonify({
        "game": "JuegoMagia Isekai",
        "message": "API activa. Abre el frontend en http://localhost:4200",
        "endpoints": [
            "GET /api/health",
            "GET /api/gamestate",
            "POST /api/meditate",
            "POST /api/combine",
            "POST /api/explore",
            "POST /api/attack",
            "POST /api/flee",
            "POST /api/rest",
            "POST /api/player/new",
        ],
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "game": "JuegoMagia Isekai"})


@app.route("/api/gamestate", methods=["GET"])
def gamestate():
    """Estado del jugador, inventario y biomas."""
    pid = _player_id_from_request()
    player = get_or_create_player(pid) if not pid else (get_player(pid) or get_or_create_player(pid))
    return jsonify(player.to_dict())


@app.route("/api/player/new", methods=["POST"])
def new_player():
    """Crea una partida nueva."""
    player = get_or_create_player()
    return jsonify({
        "player_id": player.player_id,
        "state": player.to_dict(),
    }), 201


@app.route("/api/player/reset", methods=["POST"])
def player_reset():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    if not pid:
        return jsonify({"error": "player_id requerido"}), 400
    player = reset_player(pid)
    return jsonify(player.to_dict())


@app.route("/api/meditate", methods=["POST"])
def meditate():
    """
    Avanza la meditación en un bioma.
    Body: { "player_id": "...", "biome_id": "lago" }
    """
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    biome_id = data.get("biome_id")

    if not biome_id:
        return jsonify({"error": "biome_id requerido"}), 400

    player = get_or_create_player(pid)
    result = player.meditate(biome_id)
    payload = {
        **result,
        "player_id": player.player_id,
        "state": player.to_dict(),
    }
    status = 200 if result.get("success") else 403 if result.get("locked") else 400
    return jsonify(payload), status


@app.route("/api/combine", methods=["POST"])
def combine():
    """
    Combina dos runas/hechizos del inventario.
    Body: { "player_id": "...", "rune_a": "tierra", "rune_b": "fuego" }
    """
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    rune_a = data.get("rune_a")
    rune_b = data.get("rune_b")

    if not rune_a or not rune_b:
        return jsonify({"error": "rune_a y rune_b requeridos"}), 400

    player = get_or_create_player(pid)
    result = player.combine(rune_a, rune_b)
    payload = {
        **result,
        "player_id": player.player_id,
        "state": player.to_dict(),
    }
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/explore", methods=["POST"])
def explore():
    """
    Encuentra un enemigo en el bioma.
    Body: { "player_id", "biome_id"?, "hunt_boss"?: false }
    """
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    player = get_or_create_player(pid)
    result = player.explore(
        biome_id=data.get("biome_id"),
        hunt_boss=bool(data.get("hunt_boss")),
    )
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    status = 200 if result.get("success") else 403 if result.get("locked") else 400
    return jsonify(payload), status


@app.route("/api/attack", methods=["POST"])
def attack():
    """
    Ataca con una runa/hechizo.
    Body: { "player_id", "action_id": "hielo" }
    """
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    action_id = data.get("action_id")

    if not action_id:
        return jsonify({"error": "action_id requerido"}), 400

    player = get_or_create_player(pid)
    result = player.attack(action_id)
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/flee", methods=["POST"])
def flee():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    player = get_or_create_player(pid)
    result = player.flee()
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200


@app.route("/api/rest", methods=["POST"])
def rest():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    player = get_or_create_player(pid)
    result = player.rest()
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/arpg/defeat", methods=["POST"])
def arpg_defeat():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    enemy_id = data.get("enemy_id")
    biome_id = data.get("biome_id")
    if not enemy_id or not biome_id:
        return jsonify({"error": "enemy_id y biome_id requeridos"}), 400
    player = get_or_create_player(pid)
    combo = int(data.get("combo", 0))
    result = player.arpg_defeat_enemy(enemy_id, biome_id, combo=combo)
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/arpg/hurt", methods=["POST"])
def arpg_hurt():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    damage = int(data.get("damage", 0))
    player = get_or_create_player(pid)
    result = player.arpg_hurt(damage)
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/arpg/mana", methods=["POST"])
def arpg_mana():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    amount = int(data.get("amount", 0))
    player = get_or_create_player(pid)
    result = player.arpg_spend_mana(amount)
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/arpg/pickup", methods=["POST"])
def arpg_pickup():
    data = request.get_json(silent=True) or {}
    pid = data.get("player_id") or _player_id_from_request()
    kind = data.get("kind")
    amount = int(data.get("amount", 0))
    if not kind:
        return jsonify({"error": "kind requerido"}), 400
    player = get_or_create_player(pid)
    result = player.arpg_pickup(kind, amount)
    payload = {**result, "player_id": player.player_id, "state": player.to_dict()}
    return jsonify(payload), 200 if result.get("success") else 400


@app.route("/api/biomes", methods=["GET"])
def biomes_catalog():
    """Catálogo estático de biomas (referencia UI)."""
    return jsonify([
        {
            "id": b.id,
            "name": b.name,
            "description": b.description,
            "base_rune": b.base_rune,
        }
        for b in BIOMES.values()
    ])


@app.route("/api/runes/base", methods=["GET"])
def base_runes():
    return jsonify({"runes": sorted(BASE_RUNES)})


@app.route("/api/recipes", methods=["GET"])
def recipes_debug():
    """Lista de recetas (solo desarrollo)."""
    return jsonify({"recipes": list_recipes_public()})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)

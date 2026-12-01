import {
  BIOME_ZONES,
  ENEMY_TEMPLATES,
  EnemyTemplate,
  MAGICAL_ACTIONS,
  OBSTACLES,
  WORLD_H,
  WORLD_W,
  calcDamage,
  scaleEnemy,
  zoneAt,
} from './arpg-data';

export type Direction = 'down' | 'up' | 'left' | 'right';

export interface ArpgEnemy {
  uid: number;
  templateId: string;
  name: string;
  element: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  attack: number;
  xp: number;
  isBoss: boolean;
  biomeId: string;
  hitFlash: number;
  dead: boolean;
}

export interface ArpgPickup {
  uid: number;
  kind: 'mana' | 'hp';
  amount: number;
  x: number;
  y: number;
  life: number;
  bob: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface ArpgPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: Direction;
  speed: number;
  attacking: boolean;
  attackTimer: number;
  attackHit: boolean;
  attackCooldown: number;
  invincible: number;
  dashTimer: number;
  dashCooldown: number;
  dashVx: number;
  dashVy: number;
  walkAnim: number;
  comboCount: number;
  comboTimer: number;
  width: number;
  height: number;
}

export interface ArpgInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attack: boolean;
  attackPressed: boolean;
  dashPressed: boolean;
}

export interface ArpgWorld {
  player: ArpgPlayer;
  enemies: ArpgEnemy[];
  pickups: ArpgPickup[];
  floats: FloatingText[];
  cameraX: number;
  cameraY: number;
  currentBiome: string;
  nextEnemyUid: number;
  nextPickupUid: number;
  spawnTimers: Record<string, number>;
  hurtCooldown: number;
  localMana: number;
}

export interface ArpgConfig {
  level: number;
  accessibleBiomes: Set<string>;
  selectedAction: string;
  maxMana: number;
  mana: number;
}

const MAX_ENEMIES_PER_ZONE = 5;
const SPAWN_INTERVAL = 100;
const COMBO_WINDOW = 150;

export function createWorld(startX = 320, startY = 180): ArpgWorld {
  return {
    player: {
      x: startX, y: startY, vx: 0, vy: 0, dir: 'down', speed: 2.7,
      attacking: false, attackTimer: 0, attackHit: false, attackCooldown: 0,
      invincible: 0, dashTimer: 0, dashCooldown: 0, dashVx: 0, dashVy: 0,
      walkAnim: 0, comboCount: 0, comboTimer: 0, width: 14, height: 14,
    },
    enemies: [],
    pickups: [],
    floats: [],
    cameraX: 0,
    cameraY: 0,
    currentBiome: 'colinas',
    nextEnemyUid: 1,
    nextPickupUid: 1,
    spawnTimers: {},
    hurtCooldown: 0,
    localMana: 50,
  };
}

function pickTemplate(biomeId: string, level: number, bossOnly = false): EnemyTemplate | null {
  const pool = ENEMY_TEMPLATES.filter(
    (t) => t.biomes.includes(biomeId) && level >= t.minLevel && !!t.isBoss === bossOnly
  );
  if (!pool.length && !bossOnly) {
    return ENEMY_TEMPLATES.find((t) => t.biomes.includes(biomeId) && level >= t.minLevel) ?? null;
  }
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

function spawnEnemy(world: ArpgWorld, biomeId: string, cfg: ArpgConfig, boss = false): void {
  const zone = BIOME_ZONES.find((z) => z.id === biomeId);
  const tmpl = pickTemplate(biomeId, cfg.level, boss);
  if (!zone || !tmpl || !cfg.accessibleBiomes.has(biomeId)) return;

  const scaled = scaleEnemy(tmpl, cfg.level);
  const margin = 24;
  let x = zone.x + margin + Math.random() * (zone.w - margin * 2);
  let y = zone.y + margin + Math.random() * (zone.h - margin * 2);
  for (let i = 0; i < 8; i++) {
    if (!hitsObstacle(x, y, 10)) break;
    x = zone.x + margin + Math.random() * (zone.w - margin * 2);
    y = zone.y + margin + Math.random() * (zone.h - margin * 2);
  }

  world.enemies.push({
    uid: world.nextEnemyUid++,
    templateId: tmpl.id,
    name: tmpl.name,
    element: tmpl.element,
    x, y,
    hp: scaled.hp,
    maxHp: scaled.hp,
    attack: scaled.attack,
    xp: scaled.xp,
    isBoss: !!tmpl.isBoss,
    biomeId,
    hitFlash: 0,
    dead: false,
  });
}

function spawnPickups(world: ArpgWorld, x: number, y: number, isBoss: boolean): void {
  const count = isBoss ? 2 : 1;
  for (let i = 0; i < count; i++) {
    world.pickups.push({
      uid: world.nextPickupUid++,
      kind: Math.random() < 0.55 ? 'mana' : 'hp',
      amount: isBoss ? 18 : Math.floor(8 + Math.random() * 10),
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      life: 420,
      bob: Math.random() * Math.PI * 2,
    });
  }
}

function hitsObstacle(x: number, y: number, r: number): boolean {
  return OBSTACLES.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + r);
}

function resolveObstacles(x: number, y: number, r: number): { x: number; y: number } {
  let px = x;
  let py = y;
  for (const o of OBSTACLES) {
    const dx = px - o.x;
    const dy = py - o.y;
    const d = Math.hypot(dx, dy);
    const minD = o.r + r;
    if (d < minD && d > 0.01) {
      const push = (minD - d) / d;
      px += dx * push;
      py += dy * push;
    }
  }
  return { x: px, y: py };
}

function clampPlayer(world: ArpgWorld): void {
  const p = world.player;
  p.x = Math.max(12, Math.min(WORLD_W - 12, p.x));
  p.y = Math.max(12, Math.min(WORLD_H - 12, p.y));
  const resolved = resolveObstacles(p.x, p.y, 10);
  p.x = resolved.x;
  p.y = resolved.y;
}

function attackHitbox(p: ArpgPlayer): { x: number; y: number; w: number; h: number } {
  const reach = 32;
  const thick = 24;
  switch (p.dir) {
    case 'up': return { x: p.x - thick / 2, y: p.y - reach, w: thick, h: reach };
    case 'down': return { x: p.x - thick / 2, y: p.y, w: thick, h: reach };
    case 'left': return { x: p.x - reach, y: p.y - thick / 2, w: reach, h: thick };
    case 'right': return { x: p.x, y: p.y - thick / 2, w: reach, h: thick };
  }
}

function rectsOverlap(a: { x: number; y: number; w: number; h: number }, bx: number, by: number, r: number): boolean {
  const cx = Math.max(a.x, Math.min(bx, a.x + a.w));
  const cy = Math.max(a.y, Math.min(by, a.y + a.h));
  const dx = bx - cx;
  const dy = by - cy;
  return dx * dx + dy * dy <= r * r;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function dirVector(dir: Direction): { x: number; y: number } {
  switch (dir) {
    case 'up': return { x: 0, y: -1 };
    case 'down': return { x: 0, y: 1 };
    case 'left': return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
  }
}

export interface ArpgUpdateResult {
  biomeChanged: string | null;
  enemyKills: { enemyId: string; biomeId: string; xp: number; name: string; combo: number }[];
  playerHurt: number;
  manaUsed: number;
  blockedAttack: string | null;
  pickupsCollected: { kind: 'mana' | 'hp'; amount: number }[];
}

export function updateWorld(world: ArpgWorld, input: ArpgInput, cfg: ArpgConfig): ArpgUpdateResult {
  const result: ArpgUpdateResult = {
    biomeChanged: null,
    enemyKills: [],
    playerHurt: 0,
    manaUsed: 0,
    blockedAttack: null,
    pickupsCollected: [],
  };

  const p = world.player;
  world.localMana = cfg.mana;

  if (p.invincible > 0) p.invincible--;
  if (p.attackCooldown > 0) p.attackCooldown--;
  if (p.dashCooldown > 0) p.dashCooldown--;
  if (world.hurtCooldown > 0) world.hurtCooldown--;
  if (p.comboTimer > 0) {
    p.comboTimer--;
  } else if (p.comboCount > 0) {
    p.comboCount = 0;
  }

  const dashing = p.dashTimer > 0;
  if (dashing) {
    p.dashTimer--;
    p.x += p.dashVx;
    p.y += p.dashVy;
    p.invincible = Math.max(p.invincible, 3);
  } else if (!p.attacking) {
    p.vx = 0;
    p.vy = 0;
    if (input.left) { p.vx = -p.speed; p.dir = 'left'; }
    if (input.right) { p.vx = p.speed; p.dir = 'right'; }
    if (input.up) { p.vy = -p.speed; p.dir = 'up'; }
    if (input.down) { p.vy = p.speed; p.dir = 'down'; }
    if (p.vx && p.vy) { p.vx *= 0.707; p.vy *= 0.707; }
    if (p.vx !== 0 || p.vy !== 0) {
      p.walkAnim++;
      p.x += p.vx;
      p.y += p.vy;
    }

    if (input.dashPressed && p.dashCooldown <= 0 && (p.vx !== 0 || p.vy !== 0 || true)) {
      const dv = dirVector(p.dir);
      p.dashTimer = 11;
      p.dashCooldown = 75;
      p.dashVx = dv.x * 5.5;
      p.dashVy = dv.y * 5.5;
      p.invincible = 14;
    }
  }

  clampPlayer(world);
  pushOutOfLockedZones(world, cfg);

  const zone = zoneAt(p.x, p.y);
  const biomeId = zone?.id ?? world.currentBiome;
  if (biomeId !== world.currentBiome) {
    world.currentBiome = biomeId;
    result.biomeChanged = biomeId;
    let count = world.enemies.filter((e) => e.biomeId === biomeId).length;
    while (count < 2 && cfg.accessibleBiomes.has(biomeId)) {
      spawnEnemy(world, biomeId, cfg);
      count++;
    }
  }

  if (input.attackPressed && !p.attacking && !dashing && p.attackCooldown <= 0) {
    const action = cfg.selectedAction;
    const stats = MAGICAL_ACTIONS[action];
    if (!stats) {
      result.blockedAttack = 'Sin magia equipada';
    } else if (world.localMana < stats.mana) {
      result.blockedAttack = 'Sin maná';
    } else {
      p.attacking = true;
      p.attackTimer = 14;
      p.attackHit = false;
      world.localMana -= stats.mana;
      result.manaUsed = stats.mana;
    }
  }

  if (p.attacking) {
    p.attackTimer--;
    if (p.attackTimer === 7 && !p.attackHit) {
      p.attackHit = true;
      const hb = attackHitbox(p);
      const action = cfg.selectedAction;
      const comboMult = 1 + Math.min(0.5, p.comboCount * 0.08);
      for (const e of world.enemies) {
        if (e.dead) continue;
        if (rectsOverlap(hb, e.x, e.y, 12)) {
          let dmg = calcDamage(action, cfg.level, e.element);
          dmg = Math.max(1, Math.round(dmg * comboMult));
          e.hp -= dmg;
          e.hitFlash = 12;
          const eff = MAGICAL_ACTIONS[action]?.element;
          const tag = eff && (eff === e.element ? 'debil' : eff === getWeakAgainst(e.element) ? 'crit' : '');
          const dmgColor = tag === 'crit' ? '#ff80ff' : '#ffe080';
          world.floats.push({ x: e.x, y: e.y - 20, text: `-${dmg}`, color: dmgColor, life: 40 });
          if (e.hp <= 0) {
            e.dead = true;
            p.comboCount++;
            p.comboTimer = COMBO_WINDOW;
            result.enemyKills.push({
              enemyId: e.templateId,
              biomeId: e.biomeId,
              xp: e.xp,
              name: e.name,
              combo: p.comboCount,
            });
            spawnPickups(world, e.x, e.y, e.isBoss);
            world.floats.push({ x: e.x, y: e.y - 32, text: 'KO!', color: '#80ff80', life: 50 });
            if (p.comboCount > 1) {
              world.floats.push({
                x: p.x, y: p.y - 36,
                text: `Combo x${p.comboCount}!`,
                color: '#ffe878',
                life: 55,
              });
            }
          }
        }
      }
    }
    if (p.attackTimer <= 0) {
      p.attacking = false;
      p.attackCooldown = 12;
    }
  }

  for (const e of world.enemies) {
    if (e.dead) continue;
    if (e.hitFlash > 0) e.hitFlash--;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < 140 && d > 4 && !hitsObstacle(e.x, e.y, 8)) {
      const spd = e.isBoss ? 0.95 : 1.2;
      let nx = e.x + ((p.x - e.x) / d) * spd;
      let ny = e.y + ((p.y - e.y) / d) * spd;
      const res = resolveObstacles(nx, ny, 8);
      e.x = res.x;
      e.y = res.y;
    }
    if (d < 15 && p.invincible <= 0 && world.hurtCooldown <= 0 && !dashing) {
      const dmg = Math.max(1, Math.round(e.attack * (1 - Math.min(0.3, (cfg.level - 1) * 0.03))));
      result.playerHurt += dmg;
      p.invincible = 50;
      world.hurtCooldown = 38;
      p.comboCount = 0;
      p.comboTimer = 0;
      world.floats.push({ x: p.x, y: p.y - 24, text: `-${dmg}`, color: '#ff6060', life: 35 });
    }
  }

  world.enemies = world.enemies.filter((e) => !e.dead);

  for (const pick of world.pickups) {
    pick.life--;
    pick.bob += 0.12;
    if (dist(p.x, p.y, pick.x, pick.y) < 18) {
      result.pickupsCollected.push({ kind: pick.kind, amount: pick.amount });
      pick.life = 0;
      world.floats.push({
        x: pick.x, y: pick.y - 12,
        text: pick.kind === 'mana' ? `+${pick.amount} MP` : `+${pick.amount} HP`,
        color: pick.kind === 'mana' ? '#6090ff' : '#60ff90',
        life: 35,
      });
    }
  }
  world.pickups = world.pickups.filter((pk) => pk.life > 0);

  if (cfg.accessibleBiomes.has(world.currentBiome)) {
    const count = world.enemies.filter((e) => e.biomeId === world.currentBiome).length;
    world.spawnTimers[world.currentBiome] = (world.spawnTimers[world.currentBiome] ?? 0) + 1;
    if (count < MAX_ENEMIES_PER_ZONE && world.spawnTimers[world.currentBiome] >= SPAWN_INTERVAL) {
      spawnEnemy(world, world.currentBiome, cfg);
      world.spawnTimers[world.currentBiome] = 0;
    }
  }

  for (const f of world.floats) f.life--;
  world.floats = world.floats.filter((f) => f.life > 0);

  world.cameraX = Math.max(0, Math.min(WORLD_W - 640, p.x - 320));
  world.cameraY = Math.max(0, Math.min(WORLD_H - 360, p.y - 180));

  return result;
}

function getWeakAgainst(element: string): string | undefined {
  for (const [atk, def] of Object.entries(
    { agua: 'fuego', fuego: 'viento', viento: 'tierra', tierra: 'agua', luz: 'oscuridad', oscuridad: 'luz' }
  )) {
    if (def === element) return atk;
  }
  return undefined;
}

function pushOutOfLockedZones(world: ArpgWorld, cfg: ArpgConfig): void {
  const zone = zoneAt(world.player.x, world.player.y);
  if (zone && !cfg.accessibleBiomes.has(zone.id)) {
    const hub = BIOME_ZONES.find((z) => z.id === 'colinas')!;
    world.player.x = hub.x + hub.w / 2;
    world.player.y = hub.y + hub.h / 2;
    world.currentBiome = 'colinas';
    world.floats.push({
      x: world.player.x, y: world.player.y - 28,
      text: '¡Zona bloqueada!',
      color: '#ff9090',
      life: 45,
    });
  }
}

export function bootstrapEnemies(world: ArpgWorld, cfg: ArpgConfig): void {
  if (!cfg.accessibleBiomes.has(world.currentBiome)) return;
  let count = world.enemies.filter((e) => e.biomeId === world.currentBiome).length;
  while (count < 3) {
    spawnEnemy(world, world.currentBiome, cfg);
    count++;
  }
}

export function spawnBoss(world: ArpgWorld, cfg: ArpgConfig): boolean {
  if (!cfg.accessibleBiomes.has(world.currentBiome)) return false;
  const hasBoss = world.enemies.some((e) => e.isBoss && e.biomeId === world.currentBiome);
  if (hasBoss) return false;
  spawnEnemy(world, world.currentBiome, cfg, true);
  return true;
}

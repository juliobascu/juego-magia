import { BIOME_ZONES, OBSTACLES, WORLD_H, WORLD_W } from './arpg-data';
import { ArpgPlayer, ArpgWorld } from './arpg-engine';

const PIXEL = 2;

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x * PIXEL, y * PIXEL, w * PIXEL, h * PIXEL);
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: Record<string, string>,
  pattern: string[],
  scale = 1,
  offsetY = 0,
): void {
  const ox = Math.floor((cx - (pattern[0].length * PIXEL * scale) / 2) / PIXEL);
  const oy = Math.floor((cy - (pattern.length * PIXEL * scale) / 2 + offsetY) / PIXEL);
  pattern.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell !== ' ') {
        if (scale === 1) px(ctx, ox + x, oy + y, 1, 1, palette[cell] ?? cell);
        else {
          ctx.fillStyle = palette[cell] ?? cell;
          ctx.fillRect((ox + x) * PIXEL * scale, (oy + y) * PIXEL * scale, PIXEL * scale, PIXEL * scale);
        }
      }
    });
  });
}

const HERO_PAL: Record<string, string> = {
  H: '#f0c8a0', B: '#4060c0', b: '#2840a0', E: '#303030', S: '#ffe878',
};

const HERO_IDLE = [' HH ', 'HHHH', ' BB ', ' BB ', 'b  b'];
const HERO_WALK1 = [' HH ', 'HHHH', ' BB ', 'bBb ', 'b  b'];
const HERO_WALK2 = [' HH ', 'HHHH', ' BB ', ' BbB', 'b  b'];

const ENEMY_PALS: Record<string, Record<string, string>> = {
  agua: { B: '#4090d0', b: '#2060a0', E: '#103050' },
  fuego: { B: '#e06030', b: '#a03010', E: '#401010' },
  tierra: { B: '#8a6840', b: '#5a4020', E: '#302010' },
  viento: { B: '#90c8e8', b: '#5098c0', E: '#204060' },
  luz: { B: '#ffe878', b: '#d0b040', E: '#806020' },
  oscuridad: { B: '#503070', b: '#281840', E: '#100820' },
};

const SLIME = [' BB ', 'BBBB', 'BBBB', ' b '];
const BEAST = ['E  E', 'BBBB', ' B ', 'b  b'];

function drawSlash(ctx: CanvasRenderingContext2D, p: ArpgPlayer, camX: number, camY: number, frame: number): void {
  if (!p.attacking || p.attackTimer < 4 || p.attackTimer > 11) return;
  const sx = p.x - camX;
  const sy = p.y - camY;
  const alpha = 0.5 + (11 - p.attackTimer) * 0.08;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#fff8c0';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (p.dir) {
    case 'right':
      ctx.moveTo(sx + 4, sy - 10); ctx.lineTo(sx + 34, sy + 4); ctx.lineTo(sx + 6, sy + 12); break;
    case 'left':
      ctx.moveTo(sx - 4, sy - 10); ctx.lineTo(sx - 34, sy + 4); ctx.lineTo(sx - 6, sy + 12); break;
    case 'down':
      ctx.moveTo(sx - 12, sy + 4); ctx.lineTo(sx, sy + 34); ctx.lineTo(sx + 12, sy + 6); break;
    case 'up':
      ctx.moveTo(sx - 12, sy - 4); ctx.lineTo(sx, sy - 34); ctx.lineTo(sx + 12, sy - 6); break;
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 230, 120, 0.35)';
  ctx.fill();
  ctx.restore();
}

function drawDashTrail(ctx: CanvasRenderingContext2D, p: ArpgPlayer, camX: number, camY: number): void {
  if (p.dashTimer <= 0) return;
  ctx.fillStyle = 'rgba(100, 160, 255, 0.35)';
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(p.x - camX - p.dashVx * i * 0.4, p.y - camY - p.dashVy * i * 0.4, 8 - i, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawObstacles(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
  for (const o of OBSTACLES) {
    const ox = o.x - camX;
    const oy = o.y - camY;
    ctx.fillStyle = '#2a4028';
    ctx.beginPath();
    ctx.arc(ox, oy + 4, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a7040';
    ctx.beginPath();
    ctx.arc(ox, oy - 2, o.r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a2818';
    ctx.beginPath();
    ctx.arc(ox - 3, oy - 6, o.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickups(ctx: CanvasRenderingContext2D, world: ArpgWorld, camX: number, camY: number, frame: number): void {
  for (const p of world.pickups) {
    const bob = Math.sin(p.bob + frame * 0.1) * 3;
    const x = p.x - camX;
    const y = p.y - camY + bob;
    const pulse = 0.85 + Math.sin(frame * 0.15 + p.uid) * 0.15;
    ctx.beginPath();
    ctx.arc(x, y, 7 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = p.kind === 'mana' ? 'rgba(80, 140, 255, 0.9)' : 'rgba(80, 255, 120, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.kind === 'mana' ? 'M' : 'H', x, y + 3);
  }
}

function drawMinimap(
  ctx: CanvasRenderingContext2D,
  world: ArpgWorld,
  cfg: { accessibleBiomes: Set<string> },
  viewW: number,
): void {
  const mw = 100;
  const mh = 56;
  const mx = viewW - mw - 10;
  const my = 36;
  const scaleX = mw / WORLD_W;
  const scaleY = mh / WORLD_H;

  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(mx, my, mw, mh);

  for (const z of BIOME_ZONES) {
    ctx.fillStyle = cfg.accessibleBiomes.has(z.id) ? z.color : '#333';
    ctx.fillRect(mx + z.x * scaleX, my + z.y * scaleY, z.w * scaleX, z.h * scaleY);
  }

  ctx.fillStyle = '#ffe878';
  ctx.beginPath();
  ctx.arc(mx + world.player.x * scaleX, my + world.player.y * scaleY, 3, 0, Math.PI * 2);
  ctx.fill();

  for (const e of world.enemies) {
    ctx.fillStyle = e.isBoss ? '#e8a030' : '#e04040';
    ctx.fillRect(mx + e.x * scaleX - 1, my + e.y * scaleY - 1, 2, 2);
  }
}

export function renderArpg(
  ctx: CanvasRenderingContext2D,
  world: ArpgWorld,
  cfg: {
    accessibleBiomes: Set<string>;
    frame: number;
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    selectedAction: string;
  },
  viewW: number,
  viewH: number,
): void {
  const camX = world.cameraX;
  const camY = world.cameraY;

  ctx.fillStyle = '#1a2818';
  ctx.fillRect(0, 0, viewW, viewH);

  for (const zone of BIOME_ZONES) {
    const locked = !cfg.accessibleBiomes.has(zone.id);
    ctx.fillStyle = locked ? '#252525' : zone.color;
    ctx.fillRect(zone.x - camX, zone.y - camY, zone.w, zone.h);
    ctx.strokeStyle = locked ? '#444' : zone.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(zone.x - camX + 1, zone.y - camY + 1, zone.w - 2, zone.h - 2);
  }

  drawObstacles(ctx, camX, camY);

  for (const e of world.enemies) {
    const ex = e.x - camX;
    const ey = e.y - camY;
    const pal = ENEMY_PALS[e.element] ?? ENEMY_PALS['oscuridad'];
    const pat = e.templateId.includes('slime') ? SLIME : BEAST;
    const sc = e.isBoss ? 1.3 : 1;
    if (e.hitFlash > 0) ctx.globalAlpha = 0.5 + Math.sin(cfg.frame * 0.8) * 0.3;
    drawSprite(ctx, e.x, e.y, pal, pat, sc);
    ctx.globalAlpha = 1;
    const barW = e.isBoss ? 40 : 24;
    ctx.fillStyle = '#111';
    ctx.fillRect(ex - barW / 2, ey - 22, barW, 4);
    ctx.fillStyle = e.isBoss ? '#e8a030' : '#e04040';
    ctx.fillRect(ex - barW / 2, ey - 22, barW * (e.hp / e.maxHp), 4);
  }

  drawPickups(ctx, world, camX, camY, cfg.frame);
  drawDashTrail(ctx, world.player, camX, camY);
  drawSlash(ctx, world.player, camX, camY, cfg.frame);

  const moving = world.player.vx !== 0 || world.player.vy !== 0 || world.player.dashTimer > 0;
  const walkOff = moving ? (Math.floor(world.player.walkAnim / 6) % 2 === 0 ? -1 : 1) : 0;
  const heroPat = moving ? (walkOff < 0 ? HERO_WALK1 : HERO_WALK2) : HERO_IDLE;

  if (world.player.invincible > 0 && cfg.frame % 6 < 3) ctx.globalAlpha = 0.45;
  drawSprite(ctx, world.player.x, world.player.y, HERO_PAL, heroPat, 1, walkOff);
  ctx.globalAlpha = 1;

  for (const f of world.floats) {
    ctx.fillStyle = f.color;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x - camX, f.y - camY - (40 - f.life));
  }

  drawHud(ctx, viewW, viewH, world, cfg);
  drawMinimap(ctx, world, cfg, viewW);
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  world: ArpgWorld,
  cfg: {
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    selectedAction: string;
    frame: number;
  },
): void {
  const bar = (x: number, y: number, bw: number, bh: number, pct: number, color: string) => {
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, bw * Math.max(0, Math.min(1, pct)), bh);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, bw, bh);
  };

  bar(w - 130, 10, 118, 8, cfg.hp / cfg.maxHp, '#40c060');
  bar(w - 130, 22, 118, 6, cfg.mana / cfg.maxMana, '#4080e0');

  ctx.fillStyle = '#fff';
  ctx.font = '9px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`HP ${cfg.hp}/${cfg.maxHp}`, w - 14, 18);
  ctx.fillText(`MP ${cfg.mana}/${cfg.maxMana}`, w - 14, 30);

  if (world.player.comboCount > 1) {
    ctx.fillStyle = '#ffe878';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`COMBO x${world.player.comboCount}`, 14, 28);
  }

  const cdPct = world.player.attackCooldown > 0 ? world.player.attackCooldown / 12 : 0;
  if (cdPct > 0) {
    bar(14, 36, 50, 5, 1 - cdPct, '#888');
    ctx.fillStyle = '#aaa';
    ctx.font = '8px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ATK', 16, 40);
  }

  ctx.fillStyle = 'rgba(16,24,64,0.9)';
  ctx.fillRect(8, h - 36, w - 16, 28);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, h - 36, w - 16, 28);
  ctx.strokeStyle = '#2840a0';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, h - 38, w - 12, 32);

  ctx.fillStyle = '#fff';
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  const zone = BIOME_ZONES.find((z) => z.id === world.currentBiome);
  const spell = cfg.selectedAction.replace(/_/g, ' ');
  ctx.fillText(
    `${zone?.name ?? '?'} | ${spell} | WASD | Shift dash | J atacar | 1-4 magia`,
    16,
    h - 18,
  );
}

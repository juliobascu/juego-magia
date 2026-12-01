/** Datos del mundo ARPG — espejo del backend combat.py */

export interface BiomeZone {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  accent: string;
}

export interface Obstacle {
  x: number;
  y: number;
  r: number;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  element: string;
  baseHp: number;
  baseAttack: number;
  xp: number;
  biomes: string[];
  minLevel: number;
  isBoss?: boolean;
}

export const WORLD_W = 640;
export const WORLD_H = 360;

export const BIOME_ZONES: BiomeZone[] = [
  { id: 'lago', name: 'Lago', x: 0, y: 110, w: 175, h: 150, color: '#2a6080', accent: '#5ec0e8' },
  { id: 'colinas', name: 'Colinas', x: 175, y: 90, w: 290, h: 170, color: '#3a7038', accent: '#7ec860' },
  { id: 'volcan', name: 'Volcán', x: 465, y: 110, w: 175, h: 150, color: '#5a3020', accent: '#e87040' },
  { id: 'cumbre_viento', name: 'Cumbre', x: 220, y: 0, w: 200, h: 85, color: '#405068', accent: '#a0c8f0' },
  { id: 'santuario', name: 'Santuario', x: 220, y: 265, w: 200, h: 45, color: '#6a6030', accent: '#ffe878' },
  { id: 'cueva_oscura', name: 'Cueva', x: 220, y: 310, w: 200, h: 50, color: '#281838', accent: '#8040c0' },
];

/** Rocas / árboles que bloquean el paso */
export const OBSTACLES: Obstacle[] = [
  { x: 255, y: 155, r: 12 },
  { x: 400, y: 175, r: 10 },
  { x: 90, y: 195, r: 11 },
  { x: 520, y: 200, r: 12 },
  { x: 310, y: 45, r: 9 },
  { x: 310, y: 280, r: 10 },
];

export const ENEMY_TEMPLATES: EnemyTemplate[] = [
  { id: 'slime_agua', name: 'Slime', element: 'agua', baseHp: 28, baseAttack: 6, xp: 18, biomes: ['lago'], minLevel: 1 },
  { id: 'pez_espectral', name: 'Pez Espectral', element: 'agua', baseHp: 38, baseAttack: 9, xp: 26, biomes: ['lago'], minLevel: 2 },
  { id: 'salamandra', name: 'Salamandra', element: 'fuego', baseHp: 42, baseAttack: 11, xp: 28, biomes: ['volcan'], minLevel: 1 },
  { id: 'golem_ceniza', name: 'Gólem', element: 'fuego', baseHp: 58, baseAttack: 13, xp: 38, biomes: ['volcan'], minLevel: 3 },
  { id: 'goblin', name: 'Goblin', element: 'tierra', baseHp: 32, baseAttack: 8, xp: 20, biomes: ['colinas'], minLevel: 1 },
  { id: 'lobo_sombra', name: 'Lobo', element: 'oscuridad', baseHp: 48, baseAttack: 12, xp: 32, biomes: ['colinas'], minLevel: 2 },
  { id: 'harpia', name: 'Harpía', element: 'viento', baseHp: 52, baseAttack: 14, xp: 36, biomes: ['cumbre_viento'], minLevel: 2 },
  { id: 'wisp_luz', name: 'Wisp', element: 'luz', baseHp: 44, baseAttack: 10, xp: 30, biomes: ['santuario'], minLevel: 3 },
  { id: 'guardian_aurora', name: 'Guardián', element: 'luz', baseHp: 90, baseAttack: 16, xp: 70, biomes: ['santuario'], minLevel: 4, isBoss: true },
  { id: 'sombra_primordial', name: 'Sombra', element: 'oscuridad', baseHp: 140, baseAttack: 22, xp: 150, biomes: ['cueva_oscura'], minLevel: 5, isBoss: true },
];

export const MAGICAL_ACTIONS: Record<string, { element: string; power: number; mana: number }> = {
  agua: { element: 'agua', power: 10, mana: 5 },
  fuego: { element: 'fuego', power: 12, mana: 6 },
  tierra: { element: 'tierra', power: 11, mana: 5 },
  viento: { element: 'viento', power: 9, mana: 4 },
  luz: { element: 'luz', power: 14, mana: 8 },
  oscuridad: { element: 'oscuridad', power: 14, mana: 8 },
  vapor: { element: 'agua', power: 16, mana: 10 },
  pantano: { element: 'tierra', power: 15, mana: 9 },
  hielo: { element: 'agua', power: 20, mana: 12 },
  lava: { element: 'fuego', power: 22, mana: 14 },
  tormenta: { element: 'viento', power: 21, mana: 13 },
  equilibrio: { element: 'luz', power: 24, mana: 16 },
  arcoiris: { element: 'luz', power: 18, mana: 11 },
  abismo: { element: 'oscuridad', power: 23, mana: 15 },
  polvo: { element: 'tierra', power: 14, mana: 8 },
  niebla: { element: 'agua', power: 19, mana: 11 },
  obsidiana: { element: 'tierra', power: 26, mana: 15 },
  arcilla: { element: 'tierra', power: 17, mana: 10 },
  relampago_sagrado: { element: 'luz', power: 30, mana: 18 },
  punio: { element: 'tierra', power: 5, mana: 0 },
};

export const ELEMENT_STRONG: Record<string, string> = {
  agua: 'fuego', fuego: 'viento', viento: 'tierra', tierra: 'agua', luz: 'oscuridad', oscuridad: 'luz',
};

export function zoneAt(x: number, y: number): BiomeZone | null {
  for (const z of BIOME_ZONES) {
    if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
  }
  return null;
}

export function scaleEnemy(t: EnemyTemplate, level: number) {
  const f = 1 + (level - 1) * 0.12;
  return {
    hp: Math.round(t.baseHp * f),
    attack: Math.round(t.baseAttack * f),
    xp: Math.round(t.xp * (1 + (level - 1) * 0.08)),
  };
}

export function calcDamage(actionId: string, level: number, enemyElement: string): number {
  const stats = MAGICAL_ACTIONS[actionId] ?? { element: 'tierra', power: 6, mana: 0 };
  let mult = 1;
  if (ELEMENT_STRONG[stats.element] === enemyElement) mult = 1.6;
  else if (ELEMENT_STRONG[enemyElement] === stats.element) mult = 0.6;
  const levelBonus = 1 + (level - 1) * 0.08;
  return Math.max(1, Math.round(stats.power * levelBonus * mult));
}

export interface BiomeState {
  id: string;
  name: string;
  description: string;
  base_rune: string;
  progress: number;
  progress_max: number;
  accessible: boolean;
  lock_reason: string | null;
  rune_unlocked: boolean;
  min_level: number;
}

export interface CombatAction {
  id: string;
  label: string;
  element: string;
  power: number;
  mana: number;
}

export interface CombatEnemy {
  id: string;
  name: string;
  element: string;
  hp: number;
  max_hp: number;
  attack: number;
  xp_reward: number;
  is_boss: boolean;
  description?: string;
}

export interface QuestState {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'ready' | 'completed';
  progress: number;
  target: number;
  reward_xp: number;
}

export interface GameState {
  player_id: string;
  runes: string[];
  spells: string[];
  inventory: string[];
  combat_actions: CombatAction[];
  meditation_progress: Record<string, number>;
  current_biome: string | null;
  last_message: string;
  biomes: BiomeState[];
  level: number;
  xp: number;
  xp_to_next: number;
  hp: number;
  max_hp: number;
  mana: number;
  max_mana: number;
  total_kills: number;
  in_combat: boolean;
  combat: CombatEnemy | null;
  quests: QuestState[];
  defeated_bosses: string[];
}

export interface ApiResponse {
  success: boolean;
  message: string;
  player_id: string;
  state: GameState;
}

export interface MeditateResponse extends ApiResponse {
  biome_id?: string;
  progress?: number;
  progress_max?: number;
  new_rune?: string | null;
  locked?: boolean;
  mana_restored?: number;
}

export interface CombineResponse extends ApiResponse {
  spell?: string;
  already_known?: boolean;
}

export interface ExploreResponse extends ApiResponse {
  enemy?: CombatEnemy;
  locked?: boolean;
}

export interface AttackResponse extends ApiResponse {
  damage?: number;
  effectiveness?: string;
  enemy_hp?: number;
  victory?: boolean;
  defeat?: boolean;
  xp_gained?: number;
}

export interface NewPlayerResponse {
  player_id: string;
  state: GameState;
}

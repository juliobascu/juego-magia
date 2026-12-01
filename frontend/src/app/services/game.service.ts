import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ApiResponse,
  CombineResponse,
  GameState,
  MeditateResponse,
  NewPlayerResponse,
} from '../models/game.models';

const PLAYER_KEY = 'juego_magia_player_id';

@Injectable({ providedIn: 'root' })
export class GameService {
  readonly state = signal<GameState | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly selectedAttack = signal<string>('punio');
  readonly bossSpawnTick = signal(0);
  readonly worldResetTick = signal(0);

  private readonly api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  get playerId(): string | null {
    return localStorage.getItem(PLAYER_KEY);
  }

  private headers(): HttpHeaders {
    const id = this.playerId;
    return id ? new HttpHeaders({ 'X-Player-Id': id }) : new HttpHeaders();
  }

  private body(extra: Record<string, unknown> = {}): Record<string, unknown> {
    return { player_id: this.playerId, ...extra };
  }

  private applyState(s: GameState): void {
    this.state.set(s);
    this.syncSelectedAttack(s);
  }

  private syncSelectedAttack(s: GameState): void {
    const actions = s.combat_actions;
    const current = this.selectedAttack();
    const valid = actions.some((a) => a.id === current) || current === 'punio';
    if (valid) return;
    if (actions.length) {
      const best = actions.reduce((a, b) => (a.power >= b.power ? a : b));
      this.selectedAttack.set(best.id);
    } else {
      this.selectedAttack.set('punio');
    }
  }

  private post<T>(path: string, body: Record<string, unknown> = {}): Observable<T> {
    this.loading.set(true);
    return this.http.post<T>(path, this.body(body), { headers: this.headers() }).pipe(
      tap({
        next: (res: T) => {
          const state = (res as { state?: GameState }).state;
          if (state) this.applyState(state);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      })
    );
  }

  private postQuiet<T extends { state?: GameState }>(
    path: string,
    body: Record<string, unknown> = {}
  ): Observable<T> {
    return this.http.post<T>(path, this.body(body), { headers: this.headers() }).pipe(
      tap((res) => {
        if (res.state) this.applyState(res.state);
      })
    );
  }

  initGame(): Observable<NewPlayerResponse | GameState> {
    this.loading.set(true);
    this.error.set(null);

    const savedId = this.playerId;
    if (savedId) {
      return this.http
        .get<GameState>(`${this.api}/gamestate`, { headers: this.headers() })
        .pipe(
          tap({
            next: (s) => {
              this.applyState(s);
              this.loading.set(false);
            },
            error: (err) => {
              this.error.set('No se pudo cargar la partida. ¿Está el backend activo?');
              this.loading.set(false);
              console.error(err);
            },
          })
        );
    }

    return this.http.post<NewPlayerResponse>(`${this.api}/player/new`, {}).pipe(
      tap({
        next: (res) => {
          localStorage.setItem(PLAYER_KEY, res.player_id);
          this.applyState(res.state);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set('No se pudo conectar con el servidor (puerto 5000).');
          this.loading.set(false);
          console.error(err);
        },
      })
    );
  }

  meditate(biomeId: string): Observable<MeditateResponse> {
    return this.post(`${this.api}/meditate`, { biome_id: biomeId });
  }

  combine(runeA: string, runeB: string): Observable<CombineResponse> {
    return this.post(`${this.api}/combine`, { rune_a: runeA, rune_b: runeB });
  }

  rest(): Observable<ApiResponse> {
    return this.post(`${this.api}/rest`);
  }

  arpgDefeat(enemyId: string, biomeId: string, combo = 0): Observable<ApiResponse> {
    return this.postQuiet(`${this.api}/arpg/defeat`, {
      enemy_id: enemyId,
      biome_id: biomeId,
      combo,
    });
  }

  arpgHurt(damage: number): Observable<ApiResponse> {
    return this.postQuiet(`${this.api}/arpg/hurt`, { damage });
  }

  arpgSpendMana(amount: number): Observable<ApiResponse> {
    return this.postQuiet(`${this.api}/arpg/mana`, { amount });
  }

  arpgPickup(kind: 'mana' | 'hp', amount: number): Observable<ApiResponse> {
    return this.postQuiet(`${this.api}/arpg/pickup`, { kind, amount });
  }

  requestArpgBoss(): void {
    this.bossSpawnTick.update((n) => n + 1);
  }

  setSelectedAttack(actionId: string): void {
    this.selectedAttack.set(actionId);
  }

  pushMessage(msg: string): void {
    const s = this.state();
    if (s) this.state.set({ ...s, last_message: msg });
  }

  resetGame(): Observable<GameState> {
    const id = this.playerId;
    if (!id) {
      return this.initGame() as Observable<GameState>;
    }
    this.loading.set(true);
    return this.http
      .post<GameState>(`${this.api}/player/reset`, { player_id: id })
      .pipe(
        tap({
          next: (s) => {
            this.applyState(s);
            this.worldResetTick.update((n) => n + 1);
            this.loading.set(false);
          },
          error: () => this.loading.set(false),
        })
      );
  }

  selectBiome(biomeId: string): void {
    const current = this.state();
    if (!current) return;
    this.state.set({ ...current, current_biome: biomeId });
  }

  formatLabel(id: string): string {
    return id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  pct(current: number, max: number): number {
    return max > 0 ? Math.round((current / max) * 100) : 0;
  }
}

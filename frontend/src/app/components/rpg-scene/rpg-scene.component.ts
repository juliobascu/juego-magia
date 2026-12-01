import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';
import {
  ArpgConfig,
  ArpgInput,
  ArpgWorld,
  bootstrapEnemies,
  createWorld,
  spawnBoss,
  updateWorld,
} from './arpg-engine';
import { renderArpg } from './arpg-renderer';

@Component({
  selector: 'app-rpg-scene',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rpg-scene.component.html',
  styleUrl: './rpg-scene.component.scss',
})
export class RpgSceneComponent implements AfterViewInit, OnDestroy {
  readonly game = inject(GameService);

  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly width = 640;
  readonly height = 360;

  private ctx!: CanvasRenderingContext2D;
  private world: ArpgWorld = createWorld();
  private frame = 0;
  private animId = 0;
  private keys = new Set<string>();
  private attackQueued = false;
  private dashQueued = false;
  private active = false;
  private pendingHurt = 0;
  private hurtSyncTimer = 0;
  private lastBossTick = 0;
  private lastResetTick = 0;
  private bootstrapped = false;

  constructor() {
    effect(() => {
      const reset = this.game.worldResetTick();
      if (reset > this.lastResetTick) {
        this.lastResetTick = reset;
        this.world = createWorld();
        this.bootstrapped = false;
      }
    });

    effect(() => {
      const tick = this.game.bossSpawnTick();
      if (tick > this.lastBossTick) {
        this.lastBossTick = tick;
        const cfg = this.buildConfig();
        if (cfg && spawnBoss(this.world, cfg)) {
          this.game.pushMessage('¡Un jefe aparece en la zona!');
        }
      }
    });
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.active = true;
    canvas.focus();
    this.loop();
  }

  ngOnDestroy(): void {
    this.active = false;
    cancelAnimationFrame(this.animId);
  }

  focusCanvas(): void {
    this.canvasRef?.nativeElement?.focus();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(ev: KeyboardEvent): void {
    if (!this.active || this.isTyping(ev)) return;
    const k = ev.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) {
      ev.preventDefault();
    }
    this.keys.add(k);

    if (k === 'Space' || k === 'KeyJ') this.attackQueued = true;
    if (k === 'ShiftLeft' || k === 'ShiftRight') this.dashQueued = true;

    const slot = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[k];
    if (slot !== undefined) {
      const actions = this.getHotbarActions();
      if (actions[slot]) {
        this.game.setSelectedAttack(actions[slot].id);
        this.game.pushMessage(`Magia: ${actions[slot].label}`);
      }
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(ev: KeyboardEvent): void {
    this.keys.delete(ev.code);
  }

  private isTyping(ev: KeyboardEvent): boolean {
    const t = ev.target as HTMLElement;
    return t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable;
  }

  private getHotbarActions(): { id: string; label: string }[] {
    const s = this.game.state();
    const list = s?.combat_actions ?? [];
    return [
      { id: 'punio', label: 'Puño' },
      ...list.map((a) => ({ id: a.id, label: a.label })),
    ].slice(0, 4);
  }

  private buildConfig(): ArpgConfig | null {
    const s = this.game.state();
    if (!s) return null;
    const accessible = new Set(s.biomes.filter((b) => b.accessible).map((b) => b.id));
    const action = this.game.selectedAttack() || s.combat_actions[0]?.id || 'punio';
    return {
      level: s.level,
      accessibleBiomes: accessible,
      selectedAction: action,
      maxMana: s.max_mana,
      mana: s.mana,
    };
  }

  private buildInput(): ArpgInput {
    return {
      up: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      down: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      attack: this.keys.has('Space') || this.keys.has('KeyJ'),
      attackPressed: this.attackQueued,
      dashPressed: this.dashQueued,
    };
  }

  private loop = (): void => {
    this.frame++;
    const state = this.game.state();
    const cfg = this.buildConfig();

    if (state && cfg) {
      if (!this.bootstrapped) {
        bootstrapEnemies(this.world, cfg);
        this.bootstrapped = true;
      }

      const input = this.buildInput();
      const result = updateWorld(this.world, input, cfg);
      this.attackQueued = false;
      this.dashQueued = false;

      if (result.biomeChanged) {
        this.game.selectBiome(result.biomeChanged);
      }

      if (result.manaUsed > 0) {
        this.game.arpgSpendMana(result.manaUsed).subscribe();
      }

      if (result.blockedAttack) {
        this.game.pushMessage(result.blockedAttack);
      }

      for (const kill of result.enemyKills) {
        this.game.arpgDefeat(kill.enemyId, kill.biomeId, kill.combo).subscribe();
      }

      for (const pick of result.pickupsCollected) {
        this.game.arpgPickup(pick.kind, pick.amount).subscribe();
      }

      if (result.playerHurt > 0) {
        this.pendingHurt += result.playerHurt;
      }

      this.hurtSyncTimer++;
      if (this.pendingHurt > 0 && this.hurtSyncTimer >= 8) {
        const dmg = this.pendingHurt;
        this.pendingHurt = 0;
        this.hurtSyncTimer = 0;
        this.game.arpgHurt(dmg).subscribe();
      }

      renderArpg(
        this.ctx,
        this.world,
        {
          accessibleBiomes: cfg.accessibleBiomes,
          frame: this.frame,
          hp: state.hp,
          maxHp: state.max_hp,
          mana: state.mana,
          maxMana: state.max_mana,
          selectedAction: cfg.selectedAction,
        },
        this.width,
        this.height,
      );
    }

    this.animId = requestAnimationFrame(this.loop);
  };
}

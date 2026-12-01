import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';

@Component({
  selector: 'app-combat-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './combat-panel.component.html',
  styleUrl: './combat-panel.component.scss',
})
export class CombatPanelComponent {
  readonly game = inject(GameService);

  readonly hotbar = computed(() => {
    const s = this.game.state();
    const list = s?.combat_actions ?? [];
    const items = [
      { id: 'punio', label: 'Puño', power: 5, mana: 0, slot: 1 },
      ...list.map((a, i) => ({ ...a, slot: i + 2 })),
    ];
    return items.slice(0, 4);
  });

  selectAction(id: string): void {
    this.game.setSelectedAttack(id);
  }

  rest(): void {
    this.game.rest().subscribe();
  }

  spawnBoss(): void {
    this.game.requestArpgBoss();
  }

  canSpawnBoss(): boolean {
    const s = this.game.state();
    if (!s?.current_biome) return false;
    return ['santuario', 'cueva_oscura'].includes(s.current_biome) && s.level >= 3;
  }

  isSelected(id: string): boolean {
    return this.game.selectedAttack() === id;
  }
}

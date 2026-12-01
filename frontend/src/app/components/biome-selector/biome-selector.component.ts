import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';

@Component({
  selector: 'app-biome-selector',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './biome-selector.component.html',
  styleUrl: './biome-selector.component.scss',
})
export class BiomeSelectorComponent {
  private readonly game = inject(GameService);

  readonly biomes = computed(() => this.game.state()?.biomes ?? []);
  readonly selectedId = computed(() => this.game.state()?.current_biome ?? null);

  select(biomeId: string, accessible: boolean): void {
    if (!accessible) return;
    this.game.selectBiome(biomeId);
  }
}

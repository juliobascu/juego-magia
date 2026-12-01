import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';

@Component({
  selector: 'app-meditation-action',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './meditation-action.component.html',
  styleUrl: './meditation-action.component.scss',
})
export class MeditationActionComponent {
  private readonly game = inject(GameService);

  readonly state = this.game.state;
  readonly loading = this.game.loading;

  readonly selectedBiome = computed(() => {
    const s = this.game.state();
    if (!s?.current_biome) return null;
    return s.biomes.find((b) => b.id === s.current_biome) ?? null;
  });

  meditate(): void {
    const biome = this.selectedBiome();
    if (!biome?.accessible) return;
    this.game.meditate(biome.id).subscribe();
  }
}

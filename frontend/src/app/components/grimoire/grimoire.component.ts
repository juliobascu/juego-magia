import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GameService } from '../../services/game.service';

@Component({
  selector: 'app-grimoire',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './grimoire.component.html',
  styleUrl: './grimoire.component.scss',
})
export class GrimoireComponent {
  private readonly game = inject(GameService);

  readonly state = this.game.state;
  readonly loading = this.game.loading;
  readonly runeA = signal('');
  readonly runeB = signal('');
  readonly lastCombineMsg = signal<string | null>(null);

  readonly inventory = computed(() => this.game.state()?.inventory ?? []);
  readonly runes = computed(() => this.game.state()?.runes ?? []);
  readonly spells = computed(() => this.game.state()?.spells ?? []);

  format(id: string): string {
    return this.game.formatLabel(id);
  }

  pickRune(id: string): void {
    if (!this.runeA()) {
      this.runeA.set(id);
    } else if (!this.runeB() && id !== this.runeA()) {
      this.runeB.set(id);
    } else {
      this.runeA.set(id);
      this.runeB.set('');
    }
  }

  clearSelection(): void {
    this.runeA.set('');
    this.runeB.set('');
  }

  combine(): void {
    const a = this.runeA();
    const b = this.runeB();
    if (!a || !b) return;

    this.game.combine(a, b).subscribe({
      next: (res) => {
        this.lastCombineMsg.set(res.message);
        if (res.success) this.clearSelection();
      },
    });
  }
}

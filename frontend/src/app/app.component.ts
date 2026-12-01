import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BiomeSelectorComponent } from './components/biome-selector/biome-selector.component';
import { MeditationActionComponent } from './components/meditation-action/meditation-action.component';
import { GrimoireComponent } from './components/grimoire/grimoire.component';
import { PlayerStatsComponent } from './components/player-stats/player-stats.component';
import { CombatPanelComponent } from './components/combat-panel/combat-panel.component';
import { QuestsPanelComponent } from './components/quests-panel/quests-panel.component';
import { RpgSceneComponent } from './components/rpg-scene/rpg-scene.component';
import { GameService } from './services/game.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    BiomeSelectorComponent,
    MeditationActionComponent,
    GrimoireComponent,
    PlayerStatsComponent,
    CombatPanelComponent,
    QuestsPanelComponent,
    RpgSceneComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  readonly game = inject(GameService);

  ngOnInit(): void {
    this.game.initGame().subscribe();
  }

  reset(): void {
    this.game.resetGame().subscribe();
  }
}

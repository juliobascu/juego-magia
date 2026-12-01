import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../../services/game.service';

@Component({
  selector: 'app-quests-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './quests-panel.component.html',
  styleUrl: './quests-panel.component.scss',
})
export class QuestsPanelComponent {
  readonly game = inject(GameService);
}

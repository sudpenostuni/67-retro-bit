import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { AudioEngine } from './audio-engine';
import { CharacterStage } from './character-stage';
import { VictoryScreen } from './victory-screen';
import { VoicePicker } from './voice-picker';
import {
  computeGameResult,
  ExpressionMood,
  FloatingTap,
  formatSeconds,
  GamePhase,
  GameResult,
  generateCrescendoSchedule,
  getBaseMoodForTaps,
  getExpressionLabel,
  TapEventKind,
  TARGET_TAPS,
  TOTAL_AURA_EVENTS,
  TOTAL_MAMADOU_EVENTS,
} from './game-models';

const BEST_SCORE_STORAGE_KEY = 'meme67_best_score_v1';

@Component({
  selector: 'app-root',
  imports: [MatIconModule, CharacterStage, VictoryScreen, VoicePicker],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class App {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly destroyRef = inject(DestroyRef);
  readonly audio = inject(AudioEngine);

  readonly targetTaps = TARGET_TAPS;
  readonly totalAura = TOTAL_AURA_EVENTS;
  readonly totalMamadou = TOTAL_MAMADOU_EVENTS;

  readonly phase = signal<GamePhase>('ready');
  readonly tapCount = signal(0);
  readonly isMirrored = signal(false);
  readonly pulseActive = signal(false);
  readonly activeEffect = signal<TapEventKind | null>(null);
  readonly speechText = signal('');
  readonly specialMood = signal<ExpressionMood | null>(null);
  readonly elapsedMs = signal(0);
  readonly auraCount = signal(0);
  readonly mamadouCount = signal(0);
  readonly floatingTaps = signal<FloatingTap[]>([]);
  readonly bestScore = signal(0);
  readonly finalResult = signal<GameResult | null>(null);
  readonly voicePickerOpen = signal(false);

  private specialSchedule = generateCrescendoSchedule();
  private normalTapCounter = 0;
  private startTimestamp = 0;
  private nextFloatingId = 1;
  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private pulseTimeout: ReturnType<typeof setTimeout> | null = null;
  private effectTimeout: ReturnType<typeof setTimeout> | null = null;

  readonly currentMood = computed<ExpressionMood>(
    () => this.specialMood() ?? getBaseMoodForTaps(this.tapCount())
  );

  readonly expressionLabel = computed(() =>
    getExpressionLabel(this.currentMood())
  );

  readonly progressPercent = computed(() =>
    Math.min(100, (this.tapCount() / TARGET_TAPS) * 100)
  );

  readonly formattedTimer = computed(() => formatSeconds(this.elapsedMs()));

  readonly livePace = computed(() => {
    const taps = this.tapCount();
    const sec = this.elapsedMs() / 1000;
    if (taps === 0 || sec < 0.25) return '0,0';
    return (taps / sec).toFixed(1).replace('.', ',');
  });

  readonly remainingSpecialsHint = computed(() => {
    const remAura = Math.max(0, TOTAL_AURA_EVENTS - this.auraCount());
    const remMamadou = Math.max(0, TOTAL_MAMADOU_EVENTS - this.mamadouCount());

    if (remAura === 0 && remMamadou === 0) {
      const left = TARGET_TAPS - this.tapCount();
      return left <= 1 ? 'Ultimo tocco!' : `Sprint finale (-${left})`;
    }
    return `Restano ${remAura} Aura · ${remMamadou} Mamadou`;
  });

  constructor() {
    if (this.isBrowser) {
      try {
        const stored = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
        if (stored) {
          const parsed = Number.parseInt(stored, 10);
          if (Number.isFinite(parsed) && parsed > 0) {
            this.bestScore.set(parsed);
          }
        }
      } catch {
        // Ignore storage restrictions
      }
    }

    this.destroyRef.onDestroy(() => {
      this.clearAllTimers();
      this.audio.stopAllSpeech();
    });
  }

  onStageTap(point: { x: number; y: number }): void {
    if (this.phase() === 'finished' || this.voicePickerOpen()) return;

    const now = performance.now();
    if (this.phase() === 'ready') {
      this.phase.set('playing');
      this.startTimestamp = now;
      this.startElapsedTimer();
    }

    const nextCount = this.tapCount() + 1;
    this.tapCount.set(nextCount);
    this.isMirrored.update((m) => !m);

    // Randomized crescendo schedule: 10 Aura + 3 distinct Mamaduh phrases, never consecutive
    const scheduled = this.specialSchedule.get(nextCount);
    let kind: TapEventKind;
    let label: string;
    let customSpeech: string | undefined;

    if (scheduled?.kind === 'mamadou') {
      kind = 'mamadou';
      label = scheduled.label;
      customSpeech = scheduled.speechText;
      this.mamadouCount.update((c) => c + 1);
    } else if (scheduled?.kind === 'aura') {
      kind = 'aura';
      label = scheduled.label;
      customSpeech = scheduled.speechText;
      this.auraCount.update((c) => c + 1);
    } else {
      this.normalTapCounter += 1;
      if (this.normalTapCounter % 2 === 1) {
        kind = 'six';
        label = '6';
      } else {
        kind = 'seven';
        label = '7';
      }
    }

    this.speechText.set(label);
    this.activeEffect.set(kind);
    this.triggerPulse();
    this.spawnFloatingTap(point.x, point.y, label, kind);
    this.audio.playTap(kind, customSpeech);

    if (this.effectTimeout) {
      clearTimeout(this.effectTimeout);
    }

    if (kind === 'aura' || kind === 'mamadou') {
      this.specialMood.set(kind);
      const duration = kind === 'mamadou' ? 1450 : 850;
      this.effectTimeout = setTimeout(() => {
        this.specialMood.set(null);
        if (this.activeEffect() === kind) {
          this.activeEffect.set(null);
        }
      }, duration);
    } else {
      this.specialMood.set(null);
    }

    if (nextCount >= TARGET_TAPS) {
      const totalElapsed = Math.max(now - this.startTimestamp, 500);
      this.elapsedMs.set(totalElapsed);
      this.finishGame(totalElapsed);
    }
  }

  triggerCenterTap(): void {
    this.onStageTap({ x: 180, y: 200 });
  }

  openVoicePicker(): void {
    this.audio.refreshVoices();
    this.voicePickerOpen.set(true);
  }

  resetGame(): void {
    this.clearAllTimers();
    this.audio.stopAllSpeech();
    this.specialSchedule = generateCrescendoSchedule();
    this.phase.set('ready');
    this.tapCount.set(0);
    this.normalTapCounter = 0;
    this.isMirrored.set(false);
    this.pulseActive.set(false);
    this.activeEffect.set(null);
    this.speechText.set('');
    this.specialMood.set(null);
    this.elapsedMs.set(0);
    this.auraCount.set(0);
    this.mamadouCount.set(0);
    this.floatingTaps.set([]);
    this.finalResult.set(null);
  }

  onWindowKeydown(event: KeyboardEvent): void {
    if (this.phase() === 'finished' || this.voicePickerOpen()) return;
    if (event.code === 'Space' && !event.repeat) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      event.preventDefault();
      this.triggerCenterTap();
    }
  }

  private finishGame(totalElapsedMs: number): void {
    this.stopElapsedTimer();
    const prevBest = this.bestScore();
    const result = computeGameResult(
      totalElapsedMs,
      this.auraCount(),
      this.mamadouCount(),
      prevBest
    );

    if (result.score > prevBest) {
      this.bestScore.set(result.score);
      if (this.isBrowser) {
        try {
          window.localStorage.setItem(
            BEST_SCORE_STORAGE_KEY,
            String(result.score)
          );
        } catch {
          // Ignore storage restrictions
        }
      }
    }

    this.finalResult.set(result);

    setTimeout(() => {
      this.phase.set('finished');
      this.audio.playVictory();
    }, 320);
  }

  private triggerPulse(): void {
    this.pulseActive.set(true);
    if (this.pulseTimeout) {
      clearTimeout(this.pulseTimeout);
    }
    this.pulseTimeout = setTimeout(() => {
      this.pulseActive.set(false);
    }, 135);
  }

  private spawnFloatingTap(
    x: number,
    y: number,
    label: string,
    kind: TapEventKind
  ): void {
    const id = this.nextFloatingId++;
    const item: FloatingTap = { id, x, y, label, kind };
    this.floatingTaps.update((list) => [...list.slice(-7), item]);

    setTimeout(() => {
      this.floatingTaps.update((list) => list.filter((entry) => entry.id !== id));
    }, 660);
  }

  private startElapsedTimer(): void {
    if (!this.isBrowser) return;
    this.stopElapsedTimer();
    this.timerHandle = setInterval(() => {
      this.elapsedMs.set(performance.now() - this.startTimestamp);
    }, 50);
  }

  private stopElapsedTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private clearAllTimers(): void {
    this.stopElapsedTimer();
    if (this.pulseTimeout) {
      clearTimeout(this.pulseTimeout);
      this.pulseTimeout = null;
    }
    if (this.effectTimeout) {
      clearTimeout(this.effectTimeout);
      this.effectTimeout = null;
    }
  }
}

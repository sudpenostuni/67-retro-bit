import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import {
  formatSeconds,
  GameResult,
  GIRL_IMAGE_PATH,
} from './game-models';
import { generateScorecardPng } from './scorecard-canvas';

@Component({
  selector: 'app-victory-screen',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-3.5 py-4 sm:px-6 lg:py-10"
      aria-label="Schermata punteggio finale"
    >
      <div
        class="grid grid-cols-1 items-center gap-5 bg-[#21193d] p-5 pixel-box sm:gap-8 sm:p-8 lg:grid-cols-12 lg:p-10"
      >
        <!-- Visual 8-bit framed trophy portrait -->
        <div class="flex flex-col items-center lg:col-span-5">
          <div class="relative aspect-[3/4] w-36 bg-[#fffef7] p-1 pixel-box-gold sm:w-52 lg:w-60">
            <img
              [src]="imageSrc"
              alt="Ragazza del meme 6-7 vincitrice"
              referrerpolicy="no-referrer"
              class="h-full w-full object-contain mix-blend-multiply"
            />
            <!-- 8-bit golden pixel crown anchored on top of head -->
            <svg
              class="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 300 400"
              shape-rendering="crispEdges"
              aria-hidden="true"
            >
              <rect x="135" y="27" width="30" height="5" fill="#090614" />
              <rect x="136" y="21" width="6" height="9" fill="#090614" />
              <rect x="147" y="17" width="6" height="13" fill="#090614" />
              <rect x="158" y="21" width="6" height="9" fill="#090614" />
              <rect x="137" y="28" width="26" height="3" fill="#facc15" />
              <rect x="138" y="23" width="3" height="5" fill="#facc15" />
              <rect x="148.5" y="19" width="3" height="9" fill="#facc15" />
              <rect x="159" y="23" width="3" height="5" fill="#facc15" />
              <rect x="148.5" y="26" width="3" height="3" fill="#ff3366" />
            </svg>
          </div>
          <p
            class="mt-2.5 text-center text-[10px] text-[#4ade80]"
            style="font-family: var(--font-display);"
          >
            67 / 67 CLEAR!
          </p>
        </div>

        <!-- Score breakdown & 8-bit arcade share actions -->
        <div class="flex flex-col lg:col-span-7">
          <div
            class="flex flex-wrap items-center justify-center gap-2 text-[10px] text-[#38bdf8] lg:justify-start"
            style="font-family: var(--font-display);"
          >
            <span>STAGE CLEAR</span>
            @if (result().isNewRecord) {
              <span aria-hidden="true">·</span>
              <span class="text-[#facc15]">NEW HI-SCORE!</span>
            }
          </div>

          <h2
            class="mt-2 text-center text-xl leading-snug text-[#facc15] [text-shadow:3px_3px_0_#070510] sm:text-2xl lg:text-left"
            style="font-family: var(--font-display); text-wrap: balance;"
          >
            {{ result().rankTitle }}
          </h2>

          <div class="mt-4 border-y-[3px] border-[#31255a] py-4 text-center lg:text-left">
            <p
              class="text-[10px] text-[#94a3b8]"
              style="font-family: var(--font-display);"
            >
              SCORE
            </p>
            <p
              class="mt-2 text-3xl text-[#4ade80] tabular-nums [text-shadow:3px_3px_0_#070510] sm:text-5xl"
              style="font-family: var(--font-display);"
            >
              {{ formattedScore() }}
            </p>
          </div>

          <!-- Unboxed clean 8-bit stats strip -->
          <div class="mt-4 grid grid-cols-3 gap-3 text-center lg:text-left">
            <div>
              <p class="text-base text-[#94a3b8]">Tempo</p>
              <p
                class="mt-0.5 text-xs sm:text-sm text-[#f8fafc] tabular-nums"
                style="font-family: var(--font-display);"
              >
                {{ formattedTime() }}S
              </p>
            </div>
            <div>
              <p class="text-base text-[#94a3b8]">Aura</p>
              <p
                class="mt-0.5 text-xs sm:text-sm text-[#facc15] tabular-nums"
                style="font-family: var(--font-display);"
              >
                {{ result().auraCount }}X
              </p>
            </div>
            <div>
              <p class="text-base text-[#94a3b8]">Mamaduh</p>
              <p
                class="mt-0.5 text-xs sm:text-sm text-[#ff3366] tabular-nums"
                style="font-family: var(--font-display);"
              >
                {{ result().mamadouCount }}X
              </p>
            </div>
          </div>

          <p class="mt-3 text-center text-lg text-[#cbd5e1] tabular-nums lg:text-left">
            Media {{ result().tapsPerSecond }} tocchi/s · HI-SCORE {{ bestScore().toLocaleString('it-IT') }}
          </p>

          <!-- 8-bit Arcade Buttons -->
          <div class="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              (click)="shareScore()"
              class="pixel-btn inline-flex min-h-[48px] w-full sm:w-auto sm:flex-1 items-center justify-center gap-2 bg-[#facc15] px-4 py-3 text-[11px] sm:text-xs text-[#141026] hover:bg-[#fde047] whitespace-nowrap shrink-0 cursor-pointer"
              style="font-family: var(--font-display);"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">share</mat-icon>
              <span>CONDIVIDI</span>
            </button>

            <div class="grid grid-cols-2 gap-3 sm:flex">
              <button
                type="button"
                (click)="downloadCard()"
                [disabled]="exporting()"
                class="pixel-btn-light inline-flex min-h-[48px] items-center justify-center gap-1.5 bg-[#31255a] px-3.5 py-3 text-[10px] sm:text-[11px] text-[#f8fafc] hover:bg-[#3f3173] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                style="font-family: var(--font-display);"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">download</mat-icon>
                <span>{{ exporting() ? 'CREO...' : 'CARD PNG' }}</span>
              </button>

              <button
                type="button"
                (click)="playAgain.emit()"
                class="pixel-btn inline-flex min-h-[48px] items-center justify-center gap-1.5 bg-[#4ade80] px-3.5 py-3 text-[10px] sm:text-[11px] text-[#141026] hover:bg-[#86efac] whitespace-nowrap shrink-0 cursor-pointer"
                style="font-family: var(--font-display);"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">replay</mat-icon>
                <span>RIGIOCA</span>
              </button>
            </div>
          </div>

          @if (feedbackMessage()) {
            <p
              class="mt-3 text-center text-lg text-[#4ade80] lg:text-left"
              role="status"
              aria-live="polite"
            >
              {{ feedbackMessage() }}
            </p>
          }
        </div>
      </div>
    </section>
  `,
})
export class VictoryScreen {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly result = input.required<GameResult>();
  readonly bestScore = input.required<number>();
  readonly playAgain = output<void>();

  readonly imageSrc = GIRL_IMAGE_PATH;
  readonly feedbackMessage = signal('');
  readonly exporting = signal(false);

  readonly formattedScore = computed(() =>
    this.result().score.toLocaleString('it-IT')
  );

  readonly formattedTime = computed(() =>
    formatSeconds(this.result().elapsedMs)
  );

  readonly shareText = computed(() => {
    const r = this.result();
    return `STAGE CLEAR! Ho completato 67 Meme 8-Bit con ${r.score.toLocaleString('it-IT')} punti in ${formatSeconds(r.elapsedMs)}s (${r.rankTitle})! ${r.auraCount} Aura e ${r.mamadouCount} Mamaduh. Riesci a battermi?`;
  });

  async shareScore(): Promise<void> {
    if (!this.isBrowser) return;

    const text = this.shareText();

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: '67 Meme 8-Bit Challenge',
          text,
        });
        this.showFeedback('Punteggio condiviso!');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        this.showFeedback('Copiato negli appunti! Pronto da incollare.');
        return;
      } catch {
        // Fallback below
      }
    }

    this.showFeedback(text);
  }

  async downloadCard(): Promise<void> {
    if (!this.isBrowser || this.exporting()) return;

    this.exporting.set(true);
    try {
      const blob = await generateScorecardPng(this.result());
      if (!blob) {
        this.showFeedback('Impossibile creare la card su questo browser.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `67-meme-8bit-${this.result().score}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.showFeedback('Card PNG 8-bit scaricata!');
    } finally {
      this.exporting.set(false);
    }
  }

  private showFeedback(msg: string): void {
    this.feedbackMessage.set(msg);
  }
}

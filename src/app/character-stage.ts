import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import {
  ExpressionMood,
  FloatingTap,
  GIRL_IMAGE_PATH,
  TapEventKind,
} from './game-models';

@Component({
  selector: 'app-character-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="tap-stage relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-[#fffef7] pixel-box cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
      role="button"
      tabindex="0"
      aria-label="Tocca lo schermo per far fare il meme 6-7 alla ragazza"
      [class.animate-mamadou-shake]="activeEffect() === 'mamadou'"
      (pointerdown)="onStagePointerDown($event)"
      (keydown.space)="onKeyboardTap($event)"
      (keydown.enter)="onKeyboardTap($event)"
    >
      <!-- 8-bit pixel corner frame accents -->
      <span class="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t-[3px] border-l-[3px] border-[#141026]/35" aria-hidden="true"></span>
      <span class="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t-[3px] border-r-[3px] border-[#141026]/35" aria-hidden="true"></span>
      <span class="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-[3px] border-l-[3px] border-[#141026]/35" aria-hidden="true"></span>
      <span class="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-[3px] border-r-[3px] border-[#141026]/35" aria-hidden="true"></span>

      <!-- 8-bit stepped Aura / Mamadou backdrop bursts -->
      @if (activeEffect() === 'aura') {
        <div
          class="pointer-events-none absolute left-1/2 top-[44%] h-[280px] w-[280px] sm:h-[380px] sm:w-[380px] border-4 border-[#f59e0b] animate-aura-ring"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute inset-0 bg-[#fde047]/15"
          aria-hidden="true"
        ></div>
      }

      @if (activeEffect() === 'mamadou') {
        <svg
          class="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          viewBox="0 0 400 500"
          preserveAspectRatio="xMidYMid slice"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <g stroke="#e11d48" stroke-width="4">
            <line x1="200" y1="200" x2="20" y2="10" />
            <line x1="200" y1="200" x2="110" y2="0" />
            <line x1="200" y1="200" x2="290" y2="0" />
            <line x1="200" y1="200" x2="385" y2="25" />
            <line x1="200" y1="200" x2="400" y2="140" />
            <line x1="200" y1="200" x2="400" y2="290" />
            <line x1="200" y1="200" x2="365" y2="450" />
            <line x1="200" y1="200" x2="35" y2="450" />
            <line x1="200" y1="200" x2="0" y2="290" />
            <line x1="200" y1="200" x2="0" y2="135" />
          </g>
        </svg>
      }

      <!-- Exact 3:4 locked character frame so 8-bit pixel face overlays stay pixel-aligned -->
      <div
        class="relative mx-auto aspect-[3/4] max-w-full"
        [style.width]="'min(100%, calc(var(--stage-max-h, 76dvh) * 0.75))'"
      >
        <!-- 8-bit RPG dialog box for Aura / Mamaduh variants or initial PRESS START prompt -->
        @if (specialSpeechText()) {
          @for (burst of tapBurstKey(); track burst) {
            <div
              class="pointer-events-none absolute left-1/2 top-1.5 z-30 w-[94%] max-w-[330px] animate-pop-bubble"
            >
              <div
                class="mx-auto w-fit max-w-full px-3 py-2 text-center leading-snug pixel-box-dark"
                [class]="speechBubbleClasses()"
                style="font-family: var(--font-display);"
              >
                {{ specialSpeechText() }}
              </div>
            </div>
          }
        } @else if (tapCount() === 0) {
          <div
            class="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2"
          >
            <p
              class="whitespace-nowrap bg-[#141026] px-3 py-1.5 text-[10px] sm:text-xs text-[#facc15] pixel-box-dark"
              style="font-family: var(--font-display);"
            >
              TOCCA PER INIZIARE
            </p>
          </div>
        }

        <!-- Animated original photo wrapper -->
        <div
          class="relative h-full w-full transition-transform duration-100 ease-out will-change-transform"
          [style.transform]="characterTransform()"
          [style.filter]="characterFilter()"
        >
          @if (!imageError) {
            <img
              [src]="imageSrc"
              alt="Ragazza che fa il gesto del meme 6-7 con le mani"
              referrerpolicy="no-referrer"
              draggable="false"
              class="h-full w-full object-contain select-none pointer-events-none mix-blend-multiply"
              (error)="imageError = true"
            />
          } @else {
            <div
              class="flex h-full w-full flex-col items-center justify-center border-4 border-[#141026] bg-[#fffef7] p-6 text-center"
            >
              <span
                class="text-xl text-[#141026]"
                style="font-family: var(--font-display);"
              >
                67 MEME
              </span>
              <span class="mt-2 text-lg text-slate-600">Immagine non disponibile</span>
            </div>
          }
        </div>

        <!-- 8-bit Pixel-Art Face-Anchored SVG Overlays (300x400 locked coordinates) -->
        <svg
          class="pointer-events-none absolute inset-0 z-20 h-full w-full transition-transform duration-100 ease-out"
          viewBox="0 0 300 400"
          shape-rendering="crispEdges"
          [style.transform]="overlayTransform()"
          aria-hidden="true"
        >
          <!-- HYPE (1-19): 8-bit pixel blush + pixel sparkles -->
          @if (mood() === 'hype') {
            <rect x="131" y="60" width="9" height="4" fill="#fb7185" opacity="0.65" />
            <rect x="160" y="60" width="9" height="4" fill="#fb7185" opacity="0.65" />
            <rect x="132" y="48" width="2" height="6" fill="#f59e0b" />
            <rect x="130" y="50" width="6" height="2" fill="#f59e0b" />
            <rect x="171" y="44" width="2" height="6" fill="#f59e0b" />
            <rect x="169" y="46" width="6" height="2" fill="#f59e0b" />
          }

          <!-- COOL (20-39): Classic 8-bit pixel Deal-With-It sunglasses -->
          @if (mood() === 'cool') {
            <rect x="133" y="49" width="34" height="3" fill="#090614" />
            <rect x="135" y="52" width="13" height="6" fill="#090614" />
            <rect x="152" y="52" width="13" height="6" fill="#090614" />
            <!-- Stepped white pixel glints -->
            <rect x="137" y="52" width="3" height="2" fill="#ffffff" />
            <rect x="139" y="54" width="3" height="2" fill="#ffffff" />
            <rect x="154" y="52" width="3" height="2" fill="#ffffff" />
            <rect x="156" y="54" width="3" height="2" fill="#ffffff" />
          }

          <!-- TURBO (40-59): 8-bit angry pixel brows + fire pixel eyes -->
          @if (mood() === 'turbo') {
            <rect x="135" y="46" width="5" height="3" fill="#090614" />
            <rect x="140" y="48" width="6" height="3" fill="#090614" />
            <rect x="160" y="46" width="5" height="3" fill="#090614" />
            <rect x="154" y="48" width="6" height="3" fill="#090614" />

            <rect x="139" y="51" width="6" height="5" fill="#f59e0b" />
            <rect x="141" y="52" width="2" height="3" fill="#fef08a" />
            <rect x="154" y="51" width="6" height="5" fill="#f59e0b" />
            <rect x="156" y="52" width="2" height="3" fill="#fef08a" />

            <!-- Pixel energy puffs -->
            <rect x="121" y="53" width="4" height="4" fill="#f97316" />
            <rect x="123" y="48" width="3" height="3" fill="#facc15" />
            <rect x="175" y="53" width="4" height="4" fill="#f97316" />
            <rect x="174" y="48" width="3" height="3" fill="#facc15" />
          }

          <!-- LEGEND (60-67): 8-bit gold pixel crown + pixel star eyes -->
          @if (mood() === 'legend') {
            <!-- Crown outline & gold blocks -->
            <rect x="135" y="27" width="30" height="5" fill="#090614" />
            <rect x="136" y="21" width="6" height="9" fill="#090614" />
            <rect x="147" y="17" width="6" height="13" fill="#090614" />
            <rect x="158" y="21" width="6" height="9" fill="#090614" />
            <rect x="137" y="28" width="26" height="3" fill="#facc15" />
            <rect x="138" y="23" width="3" height="5" fill="#facc15" />
            <rect x="148.5" y="19" width="3" height="9" fill="#facc15" />
            <rect x="159" y="23" width="3" height="5" fill="#facc15" />
            <rect x="148.5" y="26" width="3" height="3" fill="#ff3366" />

            <!-- Pixel star eyes -->
            <rect x="141" y="49" width="2" height="8" fill="#facc15" />
            <rect x="138" y="52" width="8" height="2" fill="#facc15" />
            <rect x="156" y="49" width="2" height="8" fill="#facc15" />
            <rect x="153" y="52" width="8" height="2" fill="#facc15" />
          }

          <!-- AURA: 8-bit floating golden pixel halo + sparkles -->
          @if (mood() === 'aura') {
            <rect x="131" y="16" width="38" height="3" fill="#f59e0b" />
            <rect x="128" y="18" width="4" height="3" fill="#f59e0b" />
            <rect x="168" y="18" width="4" height="3" fill="#f59e0b" />
            <rect x="131" y="20" width="38" height="3" fill="#f59e0b" />
            <rect x="134" y="17" width="32" height="2" fill="#fef08a" />

            <rect x="141" y="49" width="2" height="8" fill="#fef08a" />
            <rect x="138" y="52" width="8" height="2" fill="#f59e0b" />
            <rect x="156" y="49" width="2" height="8" fill="#fef08a" />
            <rect x="153" y="52" width="8" height="2" fill="#f59e0b" />

            <rect x="121" y="34" width="3" height="9" fill="#facc15" />
            <rect x="118" y="37" width="9" height="3" fill="#facc15" />
            <rect x="176" y="38" width="3" height="9" fill="#facc15" />
            <rect x="173" y="41" width="9" height="3" fill="#facc15" />
          }

          <!-- MAMADOU / MAMADUH: 8-bit pixel shocked square eyes + pixel sweat drop + pixel ! marks -->
          @if (mood() === 'mamadou') {
            <rect x="136" y="48" width="11" height="10" fill="#090614" />
            <rect x="138" y="50" width="7" height="6" fill="#ffffff" />
            <rect x="140" y="52" width="3" height="3" fill="#090614" />

            <rect x="152" y="48" width="11" height="10" fill="#090614" />
            <rect x="154" y="50" width="7" height="6" fill="#ffffff" />
            <rect x="156" y="52" width="3" height="3" fill="#090614" />

            <!-- Pixel sweat drop -->
            <rect x="170" y="41" width="3" height="3" fill="#090614" />
            <rect x="168" y="44" width="7" height="9" fill="#090614" />
            <rect x="169" y="45" width="5" height="7" fill="#38bdf8" />
            <rect x="170" y="46" width="2" height="2" fill="#ffffff" />

            <!-- Pixel exclamation sprites -->
            <rect x="117" y="25" width="4" height="10" fill="#ff3366" />
            <rect x="117" y="37" width="4" height="4" fill="#ff3366" />
            <rect x="179" y="25" width="4" height="10" fill="#ff3366" />
            <rect x="179" y="37" width="4" height="4" fill="#ff3366" />
          }
        </svg>
      </div>

      <!-- Floating 8-bit popups ONLY for special events (Aaaaaaaura / Mamaduh) -->
      @for (fx of specialFloatingTaps(); track fx.id) {
        <span
          class="pointer-events-none absolute z-40 max-w-[230px] text-center leading-tight animate-float-up"
          [style.left.px]="fx.x"
          [style.top.px]="fx.y"
          [class]="floatingLabelClasses(fx.kind)"
          style="font-family: var(--font-display);"
        >
          {{ fx.label }}
        </span>
      }
    </div>
  `,
})
export class CharacterStage {
  readonly tapCount = input.required<number>();
  readonly isMirrored = input.required<boolean>();
  readonly pulseActive = input.required<boolean>();
  readonly mood = input.required<ExpressionMood>();
  readonly activeEffect = input<TapEventKind | null>(null);
  readonly speechText = input<string>('');
  readonly floatingTaps = input<FloatingTap[]>([]);

  readonly stageTap = output<{ x: number; y: number }>();

  readonly imageSrc = GIRL_IMAGE_PATH;
  imageError = false;
  readonly tapBurstKey = computed(() => [this.tapCount()]);

  readonly specialSpeechText = computed(() => {
    const effect = this.activeEffect();
    if (effect === 'aura' || effect === 'mamadou') {
      return this.speechText();
    }
    return '';
  });

  readonly specialFloatingTaps = computed(() =>
    this.floatingTaps().filter(
      (fx) => fx.kind === 'aura' || fx.kind === 'mamadou'
    )
  );

  readonly characterTransform = computed(() => {
    const mirrorX = this.isMirrored() ? -1 : 1;
    const effect = this.activeEffect();
    const pulse = this.pulseActive();

    if (effect === 'mamadou') {
      return `scaleX(${mirrorX}) translateY(-8px) scale(1.08) rotate(${mirrorX * 2.5}deg)`;
    }
    if (effect === 'aura') {
      return `scaleX(${mirrorX}) translateY(-12px) scale(1.045)`;
    }
    if (pulse) {
      return `scaleX(${mirrorX}) translateY(-6px) scale(1.03) rotate(${mirrorX * -2}deg)`;
    }
    return `scaleX(${mirrorX}) translateY(0) scale(1)`;
  });

  readonly overlayTransform = computed(() => {
    const effect = this.activeEffect();
    const pulse = this.pulseActive();
    const mirrorX = this.isMirrored() ? -1 : 1;

    if (effect === 'mamadou') {
      return `translateY(-8px) scale(1.08) rotate(${mirrorX * 2.5}deg)`;
    }
    if (effect === 'aura') {
      return `translateY(-12px) scale(1.045)`;
    }
    if (pulse) {
      return `translateY(-6px) scale(1.03) rotate(${mirrorX * -2}deg)`;
    }
    return 'translateY(0) scale(1)';
  });

  readonly characterFilter = computed(() => {
    const effect = this.activeEffect();
    if (effect === 'aura') {
      return 'brightness(1.06) saturate(1.16) drop-shadow(0 0 18px rgba(250, 204, 21, 0.55))';
    }
    if (effect === 'mamadou') {
      return 'contrast(1.14) saturate(1.25)';
    }
    return 'none';
  });

  readonly speechBubbleClasses = computed(() => {
    const effect = this.activeEffect();
    if (effect === 'aura') {
      return 'bg-[#facc15] text-[#141026] text-xs sm:text-sm';
    }
    return 'bg-[#ff3366] text-white text-[11px] sm:text-xs';
  });

  floatingLabelClasses(kind: TapEventKind): string {
    if (kind === 'aura') {
      return 'text-[#d97706] text-xs sm:text-sm [text-shadow:2px_2px_0_#fff]';
    }
    return 'text-[#e11d48] text-[11px] sm:text-xs [text-shadow:2px_2px_0_#fff]';
  }

  onStagePointerDown(event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    // Clamp floating label X so long Mamaduh phrases never clip off screen edges
    const rawX = event.clientX - rect.left;
    const clampedX = Math.min(Math.max(rawX, 95), Math.max(95, rect.width - 95));
    const rawY = event.clientY - rect.top;
    this.stageTap.emit({
      x: clampedX,
      y: Math.max(48, rawY),
    });
  }

  onKeyboardTap(event: Event): void {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement | null;
    const width = target ? target.clientWidth : 320;
    const height = target ? target.clientHeight : 420;
    this.stageTap.emit({
      x: width * 0.5,
      y: height * 0.42,
    });
  }
}

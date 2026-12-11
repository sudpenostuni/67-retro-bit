import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AudioEngine, BrowserVoiceInfo } from './audio-engine';
import { VOICE_STYLE_OPTIONS, VoiceStyleId } from './game-models';

type LanguageFilter = 'all' | 'en' | 'it';

@Component({
  selector: 'app-voice-picker',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Selettore temporaneo voci del browser"
    >
      <button
        type="button"
        aria-label="Chiudi selettore voci"
        class="fixed inset-0 bg-[#070510]/75 cursor-default"
        (click)="closePicker.emit()"
      ></button>

      <div
        class="relative z-10 flex max-h-[84dvh] w-full max-w-lg flex-col bg-[#21193d] text-[#f8fafc] pixel-box"
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 border-b-[3px] border-[#f8fafc] bg-[#141026] px-4 py-3.5">
          <div>
            <h2
              class="text-xs sm:text-sm text-[#facc15]"
              style="font-family: var(--font-display);"
            >
              SELEZIONA VOCE
            </h2>
            <p class="mt-0.5 text-base text-[#94a3b8]">
              Voci del browser · premi Testa per six / seven
            </p>
          </div>
          <button
            type="button"
            (click)="closePicker.emit()"
            aria-label="Chiudi selettore voci"
            class="pixel-btn-light inline-flex min-h-[40px] min-w-[40px] items-center justify-center bg-[#31255a] text-[#f8fafc] hover:bg-[#3f3173] cursor-pointer"
          >
            <mat-icon class="!text-[20px] !w-5 !h-5">close</mat-icon>
          </button>
        </div>

        <!-- Voice modification style selector -->
        <div class="border-b-[3px] border-[#31255a] px-4 py-3">
          <p
            class="text-[10px] text-[#38bdf8]"
            style="font-family: var(--font-display);"
          >
            EFFETTO VOCE
          </p>
          <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            @for (opt of styleOptions; track opt.id) {
              <button
                type="button"
                (click)="onSelectStyle(opt.id)"
                class="min-h-[40px] px-2 py-1.5 text-center text-[10px] whitespace-nowrap cursor-pointer"
                [class]="
                  audio.voiceStyle() === opt.id
                    ? 'pixel-btn bg-[#facc15] text-[#141026]'
                    : 'pixel-btn-light bg-[#31255a] text-[#f8fafc] hover:bg-[#3f3173]'
                "
                style="font-family: var(--font-display);"
              >
                {{ opt.label }}
              </button>
            }
          </div>
        </div>

        <!-- Language filter bar -->
        <div class="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="langFilter.set('all')"
              class="px-2.5 py-1.5 text-[10px] whitespace-nowrap cursor-pointer"
              [class]="
                langFilter() === 'all'
                  ? 'pixel-btn bg-[#4ade80] text-[#141026]'
                  : 'pixel-btn-light bg-[#31255a] text-[#cbd5e1] hover:bg-[#3f3173]'
              "
              style="font-family: var(--font-display);"
            >
              TUTTE ({{ audio.availableVoices().length }})
            </button>
            <button
              type="button"
              (click)="langFilter.set('en')"
              class="px-2.5 py-1.5 text-[10px] whitespace-nowrap cursor-pointer"
              [class]="
                langFilter() === 'en'
                  ? 'pixel-btn bg-[#4ade80] text-[#141026]'
                  : 'pixel-btn-light bg-[#31255a] text-[#cbd5e1] hover:bg-[#3f3173]'
              "
              style="font-family: var(--font-display);"
            >
              EN ({{ englishCount() }})
            </button>
            <button
              type="button"
              (click)="langFilter.set('it')"
              class="px-2.5 py-1.5 text-[10px] whitespace-nowrap cursor-pointer"
              [class]="
                langFilter() === 'it'
                  ? 'pixel-btn bg-[#4ade80] text-[#141026]'
                  : 'pixel-btn-light bg-[#31255a] text-[#cbd5e1] hover:bg-[#3f3173]'
              "
              style="font-family: var(--font-display);"
            >
              IT ({{ italianCount() }})
            </button>
          </div>

          <button
            type="button"
            (click)="audio.refreshVoices()"
            aria-label="Aggiorna elenco voci"
            class="pixel-btn-light inline-flex min-h-[36px] min-w-[36px] items-center justify-center bg-[#31255a] text-[#f8fafc] hover:bg-[#3f3173] cursor-pointer"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">refresh</mat-icon>
          </button>
        </div>

        <!-- Scrollable voice list -->
        <div class="flex-1 overflow-y-auto px-4 py-2">
          @if (filteredVoices().length > 0) {
            <ul class="divide-y-2 divide-[#31255a]">
              @for (voice of filteredVoices(); track voice.uri) {
                <li class="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    (click)="onChooseAndPreview(voice)"
                    class="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      class="flex h-5 w-5 shrink-0 items-center justify-center border-2"
                      [class]="
                        audio.selectedVoiceUri() === voice.uri
                          ? 'border-[#facc15] bg-[#facc15] text-[#141026]'
                          : 'border-[#64748b] bg-[#141026] text-transparent'
                      "
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">check</mat-icon>
                    </span>
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-xl leading-none text-[#f8fafc]">
                        {{ voice.name }}
                      </p>
                      <p class="mt-0.5 text-base text-[#94a3b8]">
                        {{ voice.lang }} · {{ voice.localService ? 'Locale' : 'Online' }}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    (click)="onChooseAndPreview(voice)"
                    class="pixel-btn-light inline-flex min-h-[38px] items-center gap-1 bg-[#31255a] px-2.5 py-1 text-[10px] text-[#facc15] hover:bg-[#3f3173] whitespace-nowrap shrink-0 cursor-pointer"
                    style="font-family: var(--font-display);"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">play_arrow</mat-icon>
                    <span>TESTA</span>
                  </button>
                </li>
              }
            </ul>
          } @else {
            <div class="py-10 text-center">
              <p class="text-xl text-[#f8fafc]">
                Nessuna voce trovata in questa categoria.
              </p>
              <p class="mt-1 text-base text-[#94a3b8]">
                Premi "TUTTE" o aggiorna l'elenco qui sopra.
              </p>
            </div>
          }
        </div>

        <!-- Bottom confirm button -->
        <div
          class="border-t-[3px] border-[#f8fafc] bg-[#141026] px-4 py-3.5"
          style="padding-bottom: max(0.875rem, env(safe-area-inset-bottom));"
        >
          <button
            type="button"
            (click)="closePicker.emit()"
            class="pixel-btn inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#facc15] px-5 py-3 text-xs text-[#141026] hover:bg-[#fde047] whitespace-nowrap cursor-pointer"
            style="font-family: var(--font-display);"
          >
            <mat-icon class="!text-[20px] !w-5 !h-5">check</mat-icon>
            <span>USA VOCE E GIOCA</span>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class VoicePicker {
  readonly audio = inject(AudioEngine);
  readonly closePicker = output<void>();

  readonly styleOptions = VOICE_STYLE_OPTIONS;
  readonly langFilter = signal<LanguageFilter>('all');

  readonly englishCount = computed(
    () =>
      this.audio
        .availableVoices()
        .filter((v) => v.lang.toLowerCase().startsWith('en')).length
  );

  readonly italianCount = computed(
    () =>
      this.audio
        .availableVoices()
        .filter((v) => v.lang.toLowerCase().startsWith('it')).length
  );

  readonly filteredVoices = computed(() => {
    const all = this.audio.availableVoices();
    const filter = this.langFilter();
    if (filter === 'en') {
      return all.filter((v) => v.lang.toLowerCase().startsWith('en'));
    }
    if (filter === 'it') {
      return all.filter((v) => v.lang.toLowerCase().startsWith('it'));
    }
    return all;
  });

  onSelectStyle(style: VoiceStyleId): void {
    this.audio.selectVoiceStyle(style);
    const activeUri = this.audio.selectedVoiceUri();
    if (activeUri) {
      this.audio.previewVoice(activeUri, style);
    }
  }

  onChooseAndPreview(voice: BrowserVoiceInfo): void {
    this.audio.selectVoice(voice.uri);
    this.audio.previewVoice(voice.uri);
  }
}

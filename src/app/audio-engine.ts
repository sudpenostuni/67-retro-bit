import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TapEventKind, VoiceStyleId } from './game-models';

export interface BrowserVoiceInfo {
  uri: string;
  name: string;
  lang: string;
  localService: boolean;
}

const SELECTED_VOICE_KEY = 'meme67_selected_voice_uri_v1';
const SELECTED_STYLE_KEY = 'meme67_selected_voice_style_v1';

@Injectable({
  providedIn: 'root',
})
export class AudioEngine {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private audioCtx: AudioContext | null = null;
  private rawVoices: SpeechSynthesisVoice[] = [];
  private italianVoice: SpeechSynthesisVoice | null = null;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private isSpeaking = false;
  private pendingTap: {
    kind: TapEventKind;
    style: VoiceStyleId;
    customText?: string;
  } | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private cancelYieldTimer: ReturnType<typeof setTimeout> | null = null;

  readonly muted = signal(false);
  readonly availableVoices = signal<BrowserVoiceInfo[]>([]);
  readonly selectedVoiceUri = signal<string>('');
  readonly voiceStyle = signal<VoiceStyleId>('contrast');

  constructor() {
    if (this.isBrowser) {
      this.restorePreferences();
      if ('speechSynthesis' in window) {
        this.refreshVoices();
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshVoices();
        });
        setTimeout(() => this.refreshVoices(), 350);
      }
    }
  }

  refreshVoices(): void {
    if (!this.isBrowser || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;

    this.rawVoices = voices;

    const italianVoices = voices.filter((v) =>
      v.lang.toLowerCase().startsWith('it')
    );
    this.italianVoice =
      italianVoices.find((v) =>
        /alice|elsa|federica|google italiano|silvia/i.test(v.name)
      ) ??
      italianVoices[0] ??
      null;

    const japaneseVoices = voices.filter((v) =>
      v.lang.toLowerCase().startsWith('ja')
    );
    const googleJapanese =
      japaneseVoices.find((v) => /google/i.test(v.name)) ??
      japaneseVoices[0] ??
      null;

    const englishVoices = voices.filter((v) =>
      v.lang.toLowerCase().startsWith('en')
    );
    const defaultEnglish =
      englishVoices.find((v) =>
        /samantha|google us english|aria|jenny|zira|karen|daniel/i.test(v.name)
      ) ??
      englishVoices[0] ??
      null;

    this.preferredVoice = googleJapanese ?? defaultEnglish;

    const sorted = [...voices].sort((a, b) => {
      const rank = (v: SpeechSynthesisVoice): number => {
        const lower = v.lang.toLowerCase();
        if (lower.startsWith('ja') && /google/i.test(v.name)) return 0;
        if (lower.startsWith('ja')) return 1;
        if (lower.startsWith('en')) return 2;
        if (lower.startsWith('it')) return 3;
        return 4;
      };
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

    this.availableVoices.set(
      sorted.map((v) => ({
        uri: v.voiceURI,
        name: v.name,
        lang: v.lang,
        localService: v.localService,
      }))
    );

    const currentUri = this.selectedVoiceUri();
    const stillExists =
      currentUri && voices.some((v) => v.voiceURI === currentUri);
    if (!stillExists && this.preferredVoice) {
      this.selectedVoiceUri.set(this.preferredVoice.voiceURI);
    }
  }

  selectVoice(uri: string): void {
    this.selectedVoiceUri.set(uri);
    if (this.isBrowser) {
      try {
        window.localStorage.setItem(SELECTED_VOICE_KEY, uri);
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  selectVoiceStyle(style: VoiceStyleId): void {
    this.voiceStyle.set(style);
    if (this.isBrowser) {
      try {
        window.localStorage.setItem(SELECTED_STYLE_KEY, style);
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  previewVoice(uri: string, style?: VoiceStyleId): void {
    if (!this.isBrowser) return;
    if (this.muted()) {
      this.muted.set(false);
    }

    const activeStyle = style ?? this.voiceStyle();
    const voiceObj =
      this.rawVoices.find((v) => v.voiceURI === uri) ?? this.preferredVoice;

    this.stopAllSpeech();

    this.cancelYieldTimer = setTimeout(() => {
      this.playChiptuneFx('six', activeStyle);
      this.speakSingleUtterance('six', voiceObj, activeStyle, undefined, () => {
        this.playChiptuneFx('seven', activeStyle);
        this.speakSingleUtterance('seven', voiceObj, activeStyle);
      });
    }, 35);
  }

  toggleMute(): void {
    const next = !this.muted();
    this.muted.set(next);
    if (next) {
      this.stopAllSpeech();
    }
  }

  playTap(kind: TapEventKind, customSpeechText?: string): void {
    if (!this.isBrowser) return;

    this.triggerHaptics(kind);
    if (this.muted()) return;

    const style = this.voiceStyle();
    this.playChiptuneFx(kind, style);
    this.enqueueSpeech(kind, style, customSpeechText);
  }

  playVictory(): void {
    if (!this.isBrowser || this.muted()) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    // Classic 8-bit NES Stage Clear square-wave fanfare
    const now = ctx.currentTime;
    const melody = [
      { freq: 523.25, time: 0, dur: 0.1 },
      { freq: 659.25, time: 0.1, dur: 0.1 },
      { freq: 783.99, time: 0.2, dur: 0.1 },
      { freq: 1046.5, time: 0.3, dur: 0.18 },
      { freq: 783.99, time: 0.48, dur: 0.1 },
      { freq: 1046.5, time: 0.58, dur: 0.35 },
    ];
    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(n.freq, now + n.time);
      gain.gain.setValueAtTime(0.09, now + n.time);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.time + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.time);
      osc.stop(now + n.time + n.dur + 0.02);
    });
  }

  stopAllSpeech(): void {
    this.clearTimers();
    this.pendingTap = null;
    this.isSpeaking = false;
    this.currentUtterance = null;
    if (this.isBrowser && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private enqueueSpeech(
    kind: TapEventKind,
    style: VoiceStyleId,
    customText?: string
  ): void {
    if (!('speechSynthesis' in window)) return;

    const incomingIsSpecial = kind === 'aura' || kind === 'mamadou';

    if (!this.isSpeaking) {
      this.startSpeechItem(kind, style, customText);
      return;
    }

    if (incomingIsSpecial) {
      this.pendingTap = null;
      this.clearTimers();
      this.isSpeaking = false;
      this.currentUtterance = null;
      window.speechSynthesis.cancel();
      this.cancelYieldTimer = setTimeout(() => {
        this.startSpeechItem(kind, style, customText);
      }, 30);
      return;
    }

    this.pendingTap = { kind, style, customText };
  }

  private startSpeechItem(
    kind: TapEventKind,
    style: VoiceStyleId,
    customText?: string
  ): void {
    const isSpecial = kind === 'aura' || kind === 'mamadou';
    const voice = isSpecial
      ? this.italianVoice
      : this.getActiveSixSevenVoice();

    this.speakSingleUtterance(kind, voice, style, customText, () => {
      const next = this.pendingTap;
      this.pendingTap = null;
      if (next && !this.muted()) {
        this.startSpeechItem(next.kind, next.style, next.customText);
      }
    });
  }

  private speakSingleUtterance(
    kind: TapEventKind,
    voice: SpeechSynthesisVoice | null,
    style: VoiceStyleId,
    customText?: string,
    onDone?: () => void
  ): void {
    if (!('speechSynthesis' in window)) {
      onDone?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance();
    const isOnlineVoice = voice ? !voice.localService : false;

    if (kind === 'six' || kind === 'seven') {
      utterance.lang = voice?.lang || 'ja-JP';
      if (voice) {
        utterance.voice = voice;
      }
      utterance.text = kind === 'six' ? 'six' : 'seven';

      const rateScale = isOnlineVoice ? 0.92 : 1.0;

      if (style === 'contrast') {
        utterance.pitch = kind === 'six' ? 1.8 : 0.55;
        utterance.rate = (kind === 'six' ? 1.15 : 1.12) * rateScale;
      } else if (style === 'helium') {
        utterance.pitch = kind === 'six' ? 1.72 : 1.95;
        utterance.rate = 1.16 * rateScale;
      } else if (style === 'deep') {
        utterance.pitch = kind === 'six' ? 0.6 : 0.45;
        utterance.rate = 1.05 * rateScale;
      } else {
        utterance.pitch = 1.0;
        utterance.rate = 1.08 * rateScale;
      }
    } else if (kind === 'aura') {
      utterance.lang = 'it-IT';
      if (voice) {
        utterance.voice = voice;
      }
      utterance.text = customText ?? 'aaaaaaaura!';
      utterance.rate = 0.94;
      utterance.pitch = 1.4;
    } else {
      utterance.lang = 'it-IT';
      if (voice) {
        utterance.voice = voice;
      }
      utterance.text = customText ?? 'mamadou!';
      utterance.rate = 1.06;
      utterance.pitch = 0.92;
    }

    utterance.volume = 1;
    this.currentUtterance = utterance;
    this.isSpeaking = true;

    let finished = false;
    const finalize = (): void => {
      if (finished) return;
      finished = true;
      if (this.watchdogTimer) {
        clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null;
        this.isSpeaking = false;
      }
      onDone?.();
    };

    utterance.onend = finalize;
    utterance.onerror = finalize;

    const maxDurationMs =
      kind === 'mamadou'
        ? 3200
        : kind === 'aura'
          ? 1800
          : isOnlineVoice
            ? 1250
            : 900;
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
    }
    this.watchdogTimer = setTimeout(finalize, maxDurationMs);

    window.speechSynthesis.speak(utterance);
  }

  private getActiveSixSevenVoice(): SpeechSynthesisVoice | null {
    const uri = this.selectedVoiceUri();
    if (uri) {
      const match = this.rawVoices.find((v) => v.voiceURI === uri);
      if (match) return match;
    }
    return this.preferredVoice;
  }

  private clearTimers(): void {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.cancelYieldTimer) {
      clearTimeout(this.cancelYieldTimer);
      this.cancelYieldTimer = null;
    }
  }

  private restorePreferences(): void {
    try {
      const savedUri = window.localStorage.getItem(SELECTED_VOICE_KEY);
      if (savedUri) {
        this.selectedVoiceUri.set(savedUri);
      }
      const savedStyle = window.localStorage.getItem(
        SELECTED_STYLE_KEY
      ) as VoiceStyleId | null;
      if (
        savedStyle === 'contrast' ||
        savedStyle === 'helium' ||
        savedStyle === 'deep' ||
        savedStyle === 'natural'
      ) {
        this.voiceStyle.set(savedStyle);
      }
    } catch {
      // Ignore storage restrictions
    }
  }

  private triggerHaptics(kind: TapEventKind): void {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      if (kind === 'mamadou') {
        navigator.vibrate([30, 25, 45]);
      } else if (kind === 'aura') {
        navigator.vibrate([18, 20, 18]);
      } else {
        navigator.vibrate(10);
      }
    } catch {
      // Ignore vibration permission restrictions
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (!this.isBrowser) return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private playChiptuneFx(kind: TapEventKind, style: VoiceStyleId): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'six' || kind === 'seven') {
      // Authentic 8-bit square-wave stepped blip
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';

      let f1 = kind === 'six' ? 440 : 330;
      let f2 = kind === 'six' ? 587.33 : 261.63;
      if (style === 'helium') {
        f1 = kind === 'six' ? 523.25 : 659.25;
        f2 = kind === 'six' ? 783.99 : 880;
      } else if (style === 'deep') {
        f1 = kind === 'six' ? 196 : 164.81;
        f2 = kind === 'six' ? 146.83 : 130.81;
      }

      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.setValueAtTime(f2, now + 0.045);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (kind === 'aura') {
      // 8-bit Power-Up coin arpeggio
      const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      arpeggio.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.075, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
      });
      return;
    }

    // mamadou: 8-bit Boss Encounter bass + square fanfare stab
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(146.83, now);
    bass.frequency.setValueAtTime(110, now + 0.08);
    bass.frequency.setValueAtTime(82.41, now + 0.16);
    bassGain.gain.setValueAtTime(0.24, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.3);

    [293.66, 369.99, 440, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }
}

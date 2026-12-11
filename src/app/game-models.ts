export type GamePhase = 'ready' | 'playing' | 'finished';

export type TapEventKind = 'six' | 'seven' | 'aura' | 'mamadou';

export type ExpressionMood =
  | 'ready'
  | 'hype'
  | 'cool'
  | 'turbo'
  | 'legend'
  | 'aura'
  | 'mamadou';

export type VoiceStyleId = 'contrast' | 'helium' | 'deep' | 'natural';

export interface VoiceStyleOption {
  id: VoiceStyleId;
  label: string;
  description: string;
}

export interface ScheduledSpecialEvent {
  kind: 'aura' | 'mamadou';
  label: string;
  speechText: string;
}

export const VOICE_STYLE_OPTIONS: VoiceStyleOption[] = [
  {
    id: 'contrast',
    label: '6/7 MIX',
    description: 'Six acuto, seven profondo',
  },
  {
    id: 'helium',
    label: 'ELIO',
    description: 'Entrambi acuti stile meme',
  },
  {
    id: 'deep',
    label: 'BASSA',
    description: 'Voce grave e comica',
  },
  {
    id: 'natural',
    label: 'NORMALE',
    description: 'Voce originale del browser',
  },
];

export const MAMADOU_PHRASES: readonly { label: string; speechText: string }[] = [
  { label: 'MAMADOU!', speechText: 'mamadou!' },
  { label: 'M come Mamaduh!', speechText: 'M come Mamaduh!' },
  {
    label: 'A come ah, quello è Mamaduh!',
    speechText: 'A come ah, quello è Mamaduh!',
  },
];

export interface FloatingTap {
  id: number;
  x: number;
  y: number;
  label: string;
  kind: TapEventKind;
}

export interface GameResult {
  taps: number;
  elapsedMs: number;
  tapsPerSecond: number;
  auraCount: number;
  mamadouCount: number;
  score: number;
  rankTitle: string;
  isNewRecord: boolean;
}

export const TARGET_TAPS = 67;
export const TOTAL_AURA_EVENTS = 10;
export const TOTAL_MAMADOU_EVENTS = 3;
export const GIRL_IMAGE_PATH =
  '/assets/aistudio/Gemini_Generated_Image_jhgu0ijhgu0ijhgu_dbee7c54.jpeg';

/**
 * Generates a fresh randomized schedule for each run with exact totals:
 * - 10 Aaaaaaaura + 3 Mamadou variants ("MAMADOU!", "M come Mamaduh!", "A come ah, quello è Mamaduh!")
 * - Crescendo distribution: 2 early (taps 4..22), 4 mid (24..45), 7 late (47..66)
 * - Guaranteed non-adjacent (minimum 2 taps apart) and never on tap 1 or tap 67
 */
export function generateCrescendoSchedule(): Map<number, ScheduledSpecialEvent> {
  const earlySlots = pickNonAdjacentInRange(4, 22, 2);
  const midSlots = pickNonAdjacentInRange(24, 45, 4);
  const lateSlots = pickNonAdjacentInRange(47, 66, 7);

  const allSlots = [...earlySlots, ...midSlots, ...lateSlots].sort(
    (a, b) => a - b
  );

  // Pick 3 Mamadou positions spread progressively (1 early-mid, 1 mid, 1 late climax)
  const mamadouSlotIndices = [
    randomInt(1, 4),
    randomInt(5, 8),
    randomInt(9, 12),
  ];

  // Shuffle the 3 distinct Mamadou lines so each appears once per run in surprise order
  const shuffledMamadou = [...MAMADOU_PHRASES];
  for (let i = shuffledMamadou.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    const tmp = shuffledMamadou[i];
    shuffledMamadou[i] = shuffledMamadou[j];
    shuffledMamadou[j] = tmp;
  }

  const mamadouByIndex = new Map<
    number,
    { label: string; speechText: string }
  >();
  mamadouSlotIndices.forEach((slotIdx, i) => {
    mamadouByIndex.set(slotIdx, shuffledMamadou[i]);
  });

  const schedule = new Map<number, ScheduledSpecialEvent>();
  allSlots.forEach((tapNumber, idx) => {
    const mamadouVariant = mamadouByIndex.get(idx);
    if (mamadouVariant) {
      schedule.set(tapNumber, {
        kind: 'mamadou',
        label: mamadouVariant.label,
        speechText: mamadouVariant.speechText,
      });
    } else {
      schedule.set(tapNumber, {
        kind: 'aura',
        label: 'AAAAAAAURA!',
        speechText: 'aaaaaaaura!',
      });
    }
  });

  return schedule;
}

function pickNonAdjacentInRange(
  min: number,
  max: number,
  count: number
): number[] {
  const span = max - min + 1;
  const minNeeded = 2 * count - 1;
  const slack = span - minNeeded;

  const cuts: number[] = [];
  for (let i = 0; i < count; i++) {
    cuts.push(randomInt(0, slack));
  }
  cuts.sort((a, b) => a - b);

  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    result.push(min + cuts[i] + i * 2);
  }
  return result;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function getExpressionLabel(mood: ExpressionMood): string {
  switch (mood) {
    case 'ready':
      return 'LV.0 PRONTA';
    case 'hype':
      return 'LV.1 CARICA';
    case 'cool':
      return 'LV.2 8-BIT COOL';
    case 'turbo':
      return 'LV.3 TURBO';
    case 'legend':
      return 'LV.MAX LEGGENDA';
    case 'aura':
      return 'POWER AURA!';
    case 'mamadou':
      return 'BOSS MAMADUH!';
  }
}

export function getBaseMoodForTaps(taps: number): ExpressionMood {
  if (taps === 0) return 'ready';
  if (taps < 20) return 'hype';
  if (taps < 40) return 'cool';
  if (taps < 60) return 'turbo';
  return 'legend';
}

export function computeGameResult(
  elapsedMs: number,
  auraCount: number,
  mamadouCount: number,
  previousBestScore: number
): GameResult {
  const safeSeconds = Math.max(elapsedMs / 1000, 0.5);
  const tapsPerSecond = Number((TARGET_TAPS / safeSeconds).toFixed(2));
  const basePoints = 6700;
  const auraPoints = auraCount * 100;
  const mamadouPoints = mamadouCount * 350;
  const speedBonus = Math.round(
    Math.min(2500, (TARGET_TAPS / Math.max(safeSeconds, 4.2)) * 310)
  );
  const score = basePoints + auraPoints + mamadouPoints + speedBonus;

  let rankTitle = 'CAMPIONE 6-7';
  if (score >= 10300) {
    rankTitle = 'LEGGENDA 67';
  } else if (score >= 9600) {
    rankTitle = 'MAESTRO AURA';
  } else if (score >= 8900) {
    rankTitle = 'RE MAMADUH';
  }

  return {
    taps: TARGET_TAPS,
    elapsedMs,
    tapsPerSecond,
    auraCount,
    mamadouCount,
    score,
    rankTitle,
    isNewRecord: score > previousBestScore,
  };
}

export function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(2).replace('.', ',');
}

import {
  formatSeconds,
  GameResult,
  GIRL_IMAGE_PATH,
} from './game-models';

export async function generateScorecardPng(
  result: GameResult
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const width = 900;
  const height = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 8-bit deep arcade background
  ctx.fillStyle = '#141026';
  ctx.fillRect(0, 0, width, height);

  // Outer pixel cabinet border
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, width - 92, height - 92);

  // Header
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 22px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STAGE CLEAR · 67/67', width / 2, 108);

  ctx.fillStyle = '#facc15';
  ctx.font = '700 34px "Press Start 2P", monospace';
  ctx.fillText(result.rankTitle, width / 2, 164);

  // White pixel LCD frame for the girl's photo
  const boxW = 420;
  const boxH = 540;
  const boxX = (width - boxW) / 2;
  const boxY = 196;

  ctx.fillStyle = '#070510';
  ctx.fillRect(boxX + 10, boxY + 10, boxW, boxH);
  ctx.fillStyle = '#fffef7';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  const img = await loadImage(GIRL_IMAGE_PATH);
  if (img) {
    const drawH = 516;
    const drawW = (img.naturalWidth / img.naturalHeight) * drawH;
    const x = (width - drawW) / 2;
    const y = boxY + 12;
    ctx.drawImage(img, x, y, drawW, drawH);
  }

  // Score section
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px "Press Start 2P", monospace';
  ctx.fillText('FINAL SCORE', width / 2, 804);

  ctx.fillStyle = '#070510';
  ctx.font = '700 66px "Press Start 2P", monospace';
  ctx.fillText(result.score.toLocaleString('it-IT'), width / 2 + 5, 892 + 5);

  ctx.fillStyle = '#4ade80';
  ctx.fillText(result.score.toLocaleString('it-IT'), width / 2, 892);

  // 3-column retro stats strip
  const metrics = [
    { label: 'TIME', value: `${formatSeconds(result.elapsedMs)}S`, color: '#f8fafc' },
    { label: 'AURA', value: `${result.auraCount}X`, color: '#facc15' },
    { label: 'MAMADUH', value: `${result.mamadouCount}X`, color: '#ff3366' },
  ];

  const colWidth = (width - 140) / 3;
  metrics.forEach((metric, index) => {
    const cx = 70 + colWidth * index + colWidth / 2;
    ctx.fillStyle = metric.color;
    ctx.font = '700 28px "Press Start 2P", monospace';
    ctx.fillText(metric.value, cx, 1004);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px "Press Start 2P", monospace';
    ctx.fillText(metric.label, cx, 1044);
  });

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 15px "Press Start 2P", monospace';
  ctx.fillText('67 MEME 8-BIT · INSERT COIN!', width / 2, 1118);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

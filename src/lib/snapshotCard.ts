export interface SnapshotCardInput {
  brand: string;
  categoryTitle: string;
  dateLabel: string;
  summary: string;
  disclaimer: string;
  dark: boolean;
  dimensions: {
    name: string;
    short: string;
    score: number;
    max: number;
    complete: boolean;
    levelLabel: string;
    tone: 'ok' | 'warn' | 'alert' | 'none';
  }[];
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = '';
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

export function downloadSnapshotPng(input: SnapshotCardInput) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dark = input.dark;
  const bg = dark ? '#111716' : '#f6f8f7';
  const cardBg = dark ? '#18211f' : '#ffffff';
  const fg = dark ? '#ebf2ef' : '#18221f';
  const muted = dark ? '#98a9a3' : '#5f6f6a';
  const border = dark ? 'rgba(235,242,239,0.1)' : 'rgba(24,34,31,0.08)';
  const accent = dark ? '#58b6b2' : '#2d7a78';
  const accentSoft = dark ? 'rgba(88,182,178,0.18)' : '#e6f3f1';
  const rose = dark ? '#eb7878' : '#c95252';
  const amber = dark ? '#e3a154' : '#b8732a';

  // Canvas background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient soft glows
  const g1 = ctx.createRadialGradient(120, 80, 20, 120, 80, 560);
  g1.addColorStop(0, dark ? 'rgba(88,182,178,0.14)' : 'rgba(45,122,120,0.11)');
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  roundRect(ctx, 56, 56, W - 112, H - 112, 36);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const fontStack = '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif';

  // Header badge + date
  ctx.fillStyle = accentSoft;
  roundRect(ctx, 104, 108, 250, 44, 22);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = `600 20px ${fontStack}`;
  ctx.fillText(input.brand, 128, 137);

  ctx.fillStyle = muted;
  ctx.font = `500 20px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText(input.dateLabel, W - 104, 137);
  ctx.textAlign = 'left';

  // Category Title
  ctx.fillStyle = fg;
  ctx.font = `700 44px ${fontStack}`;
  ctx.fillText(input.categoryTitle, 104, 222);

  // Summary paragraph
  ctx.fillStyle = muted;
  ctx.font = `400 24px ${fontStack}`;
  const summaryLines = wrapText(ctx, input.summary, W - 208).slice(0, 3);
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, 104, 272 + idx * 36);
  });

  // Radar Chart Center
  const cx = W / 2;
  const cy = 575;
  const radius = 175;
  const n = Math.max(3, input.dimensions.length);

  // Grid rings
  for (let ring = 1; ring <= 4; ring++) {
    const r = (radius * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Axes + labels
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const lx = cx + Math.cos(angle) * (radius + 42);
    const ly = cy + Math.sin(angle) * (radius + 36);
    ctx.fillStyle = fg;
    ctx.font = `600 22px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(input.dimensions[i]?.short ?? '', lx, ly);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Data polygon
  ctx.beginPath();
  input.dimensions.forEach((d, i) => {
    const ratio = d.complete ? Math.max(0.12, d.score / d.max) : 0.12;
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const x = cx + Math.cos(angle) * radius * ratio;
    const y = cy + Math.sin(angle) * radius * ratio;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = dark ? 'rgba(88,182,178,0.28)' : 'rgba(45,122,120,0.22)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Dimension bars section
  const startY = 820;
  const rowGap = 76;
  input.dimensions.slice(0, 5).forEach((d, idx) => {
    const y = startY + idx * rowGap;
    const barColor = d.tone === 'alert' ? rose : d.tone === 'warn' ? amber : accent;

    ctx.fillStyle = fg;
    ctx.font = `600 23px ${fontStack}`;
    ctx.fillText(d.name, 104, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = barColor;
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText(d.complete ? `${d.score} / ${d.max}  ·  ${d.levelLabel}` : d.levelLabel, W - 104, y);
    ctx.textAlign = 'left';

    // Track
    const trackW = W - 208;
    roundRect(ctx, 104, y + 16, trackW, 12, 6);
    ctx.fillStyle = dark ? 'rgba(235,242,239,0.08)' : '#edf2f0';
    ctx.fill();

    // Fill
    const fillW = d.complete ? Math.max(12, trackW * (d.score / d.max)) : 0;
    if (fillW > 0) {
      roundRect(ctx, 104, y + 16, fillW, 12, 6);
      ctx.fillStyle = barColor;
      ctx.fill();
    }
  });

  // Footer
  ctx.fillStyle = muted;
  ctx.font = `400 18px ${fontStack}`;
  ctx.fillText(input.disclaimer, 104, H - 96);

  const link = document.createElement('a');
  link.download = `mindbridge-snapshot-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

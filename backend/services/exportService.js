/**
 * exportService.js
 *
 * Renders an enriched DocuMind AI presentation as a downloadable MP4 video.
 * Supports the light-first editorial palette, selective dark storytelling slides,
 * and all 16 visual layout templates + structured diagrams/charts.
 */

import { createCanvas } from 'canvas';
import fluentFfmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import {
  mkdirSync,
  writeFileSync,
  existsSync,
  unlinkSync,
  readFileSync,
  statSync,
} from 'fs';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';

fluentFfmpeg.setFfmpegPath(ffmpegPath);

const W = 1280;
const H = 720;
const PAD = 64;
const WPM = 135;
const MIN_SLIDE_SEC = 2;

const LIGHT_THEME = {
  bg: '#FAF8F5',
  bgGrad: '#F3EFE7',
  surface: '#FFFFFF',
  surfaceAlt: '#F4F1EA',
  border: '#E2DDD3',
  text: '#1E2433',
  textMuted: '#5B6478',
  textDim: '#8891A5',
  captionBg: 'rgba(30, 36, 51, 0.88)',
  captionText: '#FAF8F5',
};

const DARK_THEME = {
  bg: '#141B2D',
  bgGrad: '#1D263B',
  surface: '#1F2942',
  surfaceAlt: '#26324E',
  border: '#344263',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  textDim: '#94A3B8',
  captionBg: 'rgba(10, 14, 24, 0.86)',
  captionText: '#E2E8F0',
};

const ACCENTS = {
  indigo: '#4F46E5',
  teal: '#0D9488',
  lavender: '#7C3AED',
  slateBlue: '#2563EB',
  amber: '#D97706',
  coral: '#E11D48',
};

const estimateSeconds = (text) => {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(MIN_SLIDE_SEC, Math.round((words / WPM) * 60));
};

const wrapText = (ctx, text, maxWidth) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
};

const drawWrappedText = (ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) => {
  const lines = wrapText(ctx, text, maxWidth).slice(0, maxLines);
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
};

const roundRect = (ctx, x, y, w, h, r) => {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
};

const drawCard = (ctx, x, y, w, h, r, fill, stroke) => {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
};

const getTheme = (slide) => (slide.slideTheme === 'dark' ? DARK_THEME : LIGHT_THEME);
const getAccent = (slide) => ACCENTS[slide.accentTheme] || ACCENTS.indigo;

const drawBackground = (ctx, theme, accent) => {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(1, theme.bgGrad);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle editorial top stripe
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 6);
};

const drawHeader = (ctx, slide, theme, accent) => {
  const tag = (slide.sectionTag || slide.visualType || 'lesson').replace(/_/g, ' ').toUpperCase();
  ctx.font = 'bold 12px sans-serif';
  const tagW = ctx.measureText(tag).width + 24;
  drawCard(ctx, PAD, 26, tagW, 26, 13, accent + '1F', accent + '4D');
  ctx.fillStyle = accent;
  ctx.fillText(tag, PAD + 12, 43);

  // Slide number pill on top-right
  const numText = `SLIDE ${slide.slideNumber || ''}`;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = theme.textDim;
  ctx.textAlign = 'right';
  ctx.fillText(numText, W - PAD, 43);
  ctx.textAlign = 'left';

  // Title
  ctx.fillStyle = theme.text;
  ctx.font = 'bold 34px sans-serif';
  const titleLines = wrapText(ctx, slide.title || '', W - PAD * 2).slice(0, 2);
  let y = 88;
  for (const line of titleLines) {
    ctx.fillText(line, PAD, y);
    y += 40;
  }

  if (slide.subtitle) {
    ctx.fillStyle = theme.textMuted;
    ctx.font = '18px sans-serif';
    const subLines = wrapText(ctx, slide.subtitle, W - PAD * 2).slice(0, 1);
    for (const line of subLines) {
      ctx.fillText(line, PAD, y);
      y += 24;
    }
  }

  y += 6;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(W - PAD, y);
  ctx.stroke();

  return y + 20;
};

const drawFooter = (ctx, slide, theme) => {
  if (slide.sourcePages?.length) {
    ctx.font = '12px sans-serif';
    ctx.fillStyle = theme.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(`Source: p. ${slide.sourcePages.join(', ')}`, W - PAD, H - 56);
    ctx.textAlign = 'left';
  }
  if (slide.caption) {
    const barH = 42;
    ctx.fillStyle = theme.captionBg;
    ctx.fillRect(0, H - barH, W, barH);
    ctx.fillStyle = theme.captionText;
    ctx.font = 'italic 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slide.caption, W / 2, H - 15);
    ctx.textAlign = 'left';
  }
};

// ── Layout Renderers ──────────────────────────────────────────────────────────

const renderHeroTitle = (ctx, slide, theme, accent) => {
  drawCard(ctx, PAD, 110, W - PAD * 2, 470, 24, theme.surface, theme.border);
  ctx.fillStyle = accent;
  ctx.fillRect(PAD, 110, 12, 470);

  ctx.fillStyle = accent;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText((slide.sectionTag || 'GUIDED PRESENTATION').toUpperCase(), PAD + 48, 175);

  ctx.fillStyle = theme.text;
  ctx.font = 'bold 44px sans-serif';
  let y = drawWrappedText(ctx, slide.title || '', PAD + 48, 232, W - PAD * 2 - 96, 54, 3);

  if (slide.subtitle) {
    ctx.fillStyle = theme.textMuted;
    ctx.font = '22px sans-serif';
    y = drawWrappedText(ctx, slide.subtitle, PAD + 48, y + 14, W - PAD * 2 - 96, 32, 2);
  }

  const chips = slide.visualSpec?.highlights || slide.bullets?.slice(0, 3) || [];
  let cx = PAD + 48;
  const cy = Math.max(y + 24, 470);
  ctx.font = 'bold 14px sans-serif';
  for (const chip of chips.slice(0, 3)) {
    const shortChip = chip.length > 32 ? `${chip.slice(0, 31)}…` : chip;
    const cw = Math.min(320, ctx.measureText(shortChip).width + 28);
    if (cx + cw > W - PAD - 32) break;
    drawCard(ctx, cx, cy, cw, 36, 18, accent + '18', accent + '55');
    ctx.fillStyle = accent;
    ctx.fillText(shortChip, cx + 14, cy + 23);
    cx += cw + 12;
  }
};

const renderBigStatement = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const statement = slide.visualSpec?.statement || slide.takeaway || slide.caption || slide.title;
  const cardH = H - contentY - 96;
  drawCard(ctx, PAD, contentY, W - PAD * 2, cardH, 20, theme.surface, accent + '55');

  ctx.fillStyle = accent;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('“', PAD + 36, contentY + 72);

  ctx.fillStyle = theme.text;
  ctx.font = 'bold 30px sans-serif';
  let y = drawWrappedText(ctx, statement, PAD + 44, contentY + 120, W - PAD * 2 - 88, 42, 4);

  if (slide.visualSpec?.supportingContext) {
    ctx.fillStyle = theme.textMuted;
    ctx.font = '20px sans-serif';
    drawWrappedText(ctx, slide.visualSpec.supportingContext, PAD + 44, y + 20, W - PAD * 2 - 88, 30, 3);
  }
};

const renderSplitVisual = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const leftW = (W - PAD * 2 - 28) * 0.56;
  const rightX = PAD + leftW + 28;
  const rightW = W - PAD - rightX;

  let y = contentY + 10;
  for (const b of (slide.bullets || []).slice(0, 4)) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(PAD + 8, y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.text;
    ctx.font = '20px sans-serif';
    y = drawWrappedText(ctx, b, PAD + 24, y, leftW - 24, 28, 3);
    y += 12;
  }

  // Right visual card
  const cardH = H - contentY - 90;
  drawCard(ctx, rightX, contentY, rightW, cardH, 18, theme.surface, theme.border);
  const calloutTitle = slide.visualSpec?.calloutTitle || (slide.analogy ? 'Everyday Analogy' : 'Visual Insight');
  const calloutText = slide.visualSpec?.calloutText || slide.analogy || slide.takeaway || slide.caption;

  ctx.fillStyle = accent;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(calloutTitle.toUpperCase(), rightX + 24, contentY + 38);

  ctx.fillStyle = theme.text;
  ctx.font = '20px sans-serif';
  drawWrappedText(ctx, calloutText, rightX + 24, contentY + 74, rightW - 48, 30, 6);
};

const renderComparisonOrPair = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const colW = (W - PAD * 2 - 28) / 2;
  const boxH = H - contentY - 90;
  const rightX = PAD + colW + 28;
  const spec = slide.visualSpec || {};

  let leftTitle = spec.leftTitle || spec.beforeTitle || spec.problemTitle || 'Option A';
  let rightTitle = spec.rightTitle || spec.afterTitle || spec.solutionTitle || 'Option B';
  let leftItems = spec.beforePoints || spec.problemPoints || [];
  let rightItems = spec.afterPoints || spec.solutionPoints || [];

  if (Array.isArray(spec.rows) && spec.rows.length > 0) {
    leftItems = spec.rows.map((r) => `${r.criterion}: ${r.leftValue}`);
    rightItems = spec.rows.map((r) => `${r.criterion}: ${r.rightValue}`);
  } else if (leftItems.length === 0) {
    const mid = Math.ceil((slide.bullets || []).length / 2);
    leftItems = (slide.bullets || []).slice(0, mid);
    rightItems = (slide.bullets || []).slice(mid);
  }

  drawCard(ctx, PAD, contentY, colW, boxH, 18, theme.surface, theme.border);
  drawCard(ctx, rightX, contentY, colW, boxH, 18, theme.surface, accent + '66');

  ctx.fillStyle = theme.textMuted;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(leftTitle, PAD + 24, contentY + 36);

  ctx.fillStyle = accent;
  ctx.fillText(rightTitle, rightX + 24, contentY + 36);

  const drawCol = (items, sx) => {
    let y = contentY + 72;
    ctx.font = '18px sans-serif';
    ctx.fillStyle = theme.text;
    for (const item of items.slice(0, 4)) {
      y = drawWrappedText(ctx, `• ${item}`, sx + 24, y, colW - 48, 26, 3);
      y += 12;
    }
  };

  drawCol(leftItems, PAD);
  drawCol(rightItems, rightX);
};

const renderStepOrFlow = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const spec = slide.visualSpec || {};
  const items = Array.isArray(spec.steps)
    ? spec.steps.map((s) => `${s.label}: ${s.detail}`)
    : Array.isArray(spec.nodes)
    ? spec.nodes.map((n) => (n.role ? `${n.label} — ${n.role}` : n.label))
    : Array.isArray(spec.events)
    ? spec.events.map((e) => `${e.marker}: ${e.title} — ${e.description}`)
    : slide.bullets || [];

  const list = items.slice(0, 5);
  const count = Math.max(1, list.length);
  const gap = 16;
  const cardW = (W - PAD * 2 - gap * (count - 1)) / count;
  const cardH = Math.min(310, H - contentY - 120);

  for (let i = 0; i < list.length; i++) {
    const x = PAD + i * (cardW + gap);
    drawCard(ctx, x, contentY + 20, cardW, cardH, 16, theme.surface, accent + '55');

    // Step circle
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + 28, contentY + 52, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x + 28, contentY + 57);
    ctx.textAlign = 'left';

    ctx.fillStyle = theme.text;
    ctx.font = '16px sans-serif';
    drawWrappedText(ctx, list[i], x + 16, contentY + 94, cardW - 32, 24, 7);

    // Arrow to next
    if (i < list.length - 1) {
      const ax = x + cardW + 2;
      const ay = contentY + 20 + cardH / 2;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 6);
      ctx.lineTo(ax + gap - 4, ay);
      ctx.lineTo(ax, ay + 6);
      ctx.closePath();
      ctx.fill();
    }
  }
};

const renderDataChart = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const points = (slide.visualSpec?.dataPoints || []).slice(0, 6);
  if (points.length === 0) {
    return renderSplitVisual(ctx, slide, theme, accent);
  }

  drawCard(ctx, PAD, contentY, W - PAD * 2, H - contentY - 90, 18, theme.surface, theme.border);
  const maxVal = Math.max(...points.map((p) => Math.abs(Number(p.value) || 0)), 1);
  const unit = slide.visualSpec?.unit || '';

  const chartX = PAD + 48;
  const chartY = contentY + 54;
  const chartW = W - PAD * 2 - 96;
  const chartH = H - contentY - 210;
  const barW = Math.min(90, (chartW / points.length) * 0.55);
  const slotW = chartW / points.length;

  points.forEach((pt, idx) => {
    const val = Math.max(0, Number(pt.value) || 0);
    const bh = (val / maxVal) * chartH;
    const bx = chartX + idx * slotW + (slotW - barW) / 2;
    const by = chartY + chartH - bh;

    drawCard(ctx, bx, by, barW, Math.max(6, bh), 8, accent, null);

    ctx.fillStyle = theme.text;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pt.displayValue || `${val}${unit}`, bx + barW / 2, by - 10);

    ctx.fillStyle = theme.textMuted;
    ctx.font = '14px sans-serif';
    drawWrappedText(ctx, pt.label, bx + barW / 2, chartY + chartH + 24, slotW - 10, 18, 2);
  });
  ctx.textAlign = 'left';
};

const renderConceptMap = (ctx, slide, theme, accent) => {
  const contentY = drawHeader(ctx, slide, theme, accent);
  const nodes = (slide.visualSpec?.nodes || []).slice(0, 7);
  if (nodes.length < 2) return renderSplitVisual(ctx, slide, theme, accent);

  const centerNode = nodes.find((n) => n.isCenter) || nodes[0];
  const satellites = nodes.filter((n) => n.id !== centerNode.id);
  const cx = W / 2;
  const cy = contentY + (H - contentY - 90) / 2;
  const rx = 340;
  const ry = 155;

  satellites.forEach((sat, idx) => {
    const angle = (idx / satellites.length) * Math.PI * 2 - Math.PI / 2;
    const sx = cx + Math.cos(angle) * rx;
    const sy = cy + Math.sin(angle) * ry;

    ctx.strokeStyle = accent + '88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, sy);
    ctx.stroke();

    drawCard(ctx, sx - 105, sy - 26, 210, 52, 14, theme.surface, accent + '66');
    ctx.fillStyle = theme.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sat.label.slice(0, 26), sx, sy + 5);
  });

  drawCard(ctx, cx - 130, cy - 34, 260, 68, 18, accent, null);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(centerNode.label.slice(0, 28), cx, cy + 6);
  ctx.textAlign = 'left';
};

export const renderSlideToPng = async (slide, index, outPath) => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const theme = getTheme(slide);
  const accent = getAccent(slide);

  drawBackground(ctx, theme, accent);

  switch (slide.visualType) {
    case 'hero_title':
      renderHeroTitle(ctx, slide, theme, accent);
      break;
    case 'big_statement':
    case 'key_takeaway':
      renderBigStatement(ctx, slide, theme, accent);
      break;
    case 'comparison':
    case 'before_after':
    case 'problem_solution':
    case 'real_world_example':
      renderComparisonOrPair(ctx, slide, theme, accent);
      break;
    case 'step_process':
    case 'timeline':
    case 'flowchart':
    case 'architecture':
    case 'infographic':
      renderStepOrFlow(ctx, slide, theme, accent);
      break;
    case 'data_chart':
      renderDataChart(ctx, slide, theme, accent);
      break;
    case 'concept_map':
      renderConceptMap(ctx, slide, theme, accent);
      break;
    default:
      renderSplitVisual(ctx, slide, theme, accent);
      break;
  }

  drawFooter(ctx, slide, theme);
  writeFileSync(outPath, canvas.toBuffer('image/png'));
};

/**
 * Generate a valid silent PCM WAV file of the given duration in pure Node.js.
 * Used as a reliable cross-platform fallback on Linux/container hosts without SAPI/espeak.
 */
const writeSilentWav = (wavPath, durationSec) => {
  const sampleRate = 16000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const sec = Math.max(MIN_SLIDE_SEC, Number(durationSec) || MIN_SLIDE_SEC);
  const numSamples = Math.round(sampleRate * sec);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  writeFileSync(wavPath, buffer);
};

const tryLinuxEspeakBatch = (manifest) => {
  const candidates = ['espeak-ng', 'espeak'];
  let bin = null;
  for (const cmd of candidates) {
    try {
      execFileSync(cmd, ['--version'], { timeout: 3000, stdio: 'ignore' });
      bin = cmd;
      break;
    } catch {
      // not installed
    }
  }
  if (!bin) return false;

  for (const item of manifest) {
    execFileSync(bin, ['-s', '150', '-w', item.wavPath, item.text], { timeout: 30000 });
  }
  return true;
};

export const generateSlideAudio = (text, outWavPath) => {
  const est = estimateSeconds(text);
  if (process.platform !== 'win32') {
    const ok = tryLinuxEspeakBatch([{ text: String(text || 'Slide'), wavPath: outWavPath }]);
    if (!ok || !existsSync(outWavPath) || statSync(outWavPath).size < 100) {
      writeSilentWav(outWavPath, est);
    }
    return est;
  }

  const safe = (text || '').replace(/'/g, "''").replace(/[^\x20-\x7E\r\n]/g, ' ');

  const ps1Content = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
$synth.SetOutputToWaveFile('${outWavPath.replace(/\\/g, '\\\\')}')
$synth.Speak('${safe}')
$synth.Dispose()
`.trim();

  const ps1Path = outWavPath.replace('.wav', '.ps1');
  writeFileSync(ps1Path, ps1Content, 'utf8');

  try {
    execFileSync(
      'powershell',
      ['-ExecutionPolicy', 'Bypass', '-NonInteractive', '-File', ps1Path],
      { timeout: 60000 }
    );
  } catch {
    writeSilentWav(outWavPath, est);
  } finally {
    try {
      unlinkSync(ps1Path);
    } catch {
      /* ignore */
    }
  }

  if (!existsSync(outWavPath) || statSync(outWavPath).size < 100) {
    writeSilentWav(outWavPath, est);
  }

  return est;
};

/**
 * Synthesize narration WAV files for all slides.
 * Uses PowerShell SAPI on Windows, espeak-ng/espeak on Linux if present,
 * and falls back cleanly to timed silent PCM WAV so MP4 export works in any container.
 */
export const generateBatchSlideAudio = (slides, tmpDir) => {
  const manifest = slides.map((s, i) => ({
    text: String(s.narration || s.caption || s.title || 'Slide').replace(/[^\x20-\x7E\r\n]/g, ' '),
    wavPath: join(tmpDir, `slide_${i}.wav`),
  }));

  if (process.platform === 'win32') {
    const manifestPath = join(tmpDir, 'tts_manifest.json');
    const ps1Path = join(tmpDir, 'tts_batch.ps1');
    writeFileSync(manifestPath, JSON.stringify(manifest), 'utf8');

    const ps1Content = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$items = Get-Content -Raw -Encoding UTF8 '${manifestPath.replace(/'/g, "''")}' | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
foreach ($item in $items) {
  $synth.SetOutputToWaveFile($item.wavPath)
  $synth.Speak([string]$item.text)
}
$synth.SetOutputToNull()
$synth.Dispose()
`.trim();

    writeFileSync(ps1Path, ps1Content, 'utf8');

    try {
      execFileSync(
        'powershell',
        ['-ExecutionPolicy', 'Bypass', '-NonInteractive', '-File', ps1Path],
        { timeout: Math.max(90000, slides.length * 15000) }
      );
    } catch (err) {
      console.warn('[exportService] Windows SAPI TTS failed, falling back to silent audio tracks:', err.message);
    } finally {
      try { unlinkSync(ps1Path); } catch { /* ignore */ }
      try { unlinkSync(manifestPath); } catch { /* ignore */ }
    }
  } else {
    let usedEspeak = false;
    try {
      usedEspeak = tryLinuxEspeakBatch(manifest);
    } catch (err) {
      console.warn('[exportService] Linux espeak TTS failed, falling back to silent audio tracks:', err.message);
    }
    if (!usedEspeak) {
      console.info('[exportService] No local TTS binary found on Linux; generating silent timed audio tracks for MP4 export.');
    }
  }

  return manifest.map((m) => {
    const est = estimateSeconds(m.text);
    if (!existsSync(m.wavPath) || statSync(m.wavPath).size < 100) {
      writeSilentWav(m.wavPath, est);
    }
    return est;
  });
};

const probeAudioDuration = (wavPath, fallbackSec) => {
  try {
    if (!ffmpegPath) return fallbackSec;
    const ffprobePath = ffmpegPath.endsWith('ffmpeg.exe')
      ? ffmpegPath.replace(/ffmpeg\.exe$/, 'ffprobe.exe')
      : ffmpegPath.replace(/ffmpeg$/, 'ffprobe');
    if (!existsSync(ffprobePath)) return fallbackSec;
    const out = execFileSync(
      ffprobePath,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        wavPath,
      ],
      { timeout: 10000 }
    )
      .toString()
      .trim();
    const parsed = parseFloat(out);
    return isFinite(parsed) && parsed > 0 ? parsed : fallbackSec;
  } catch {
    return fallbackSec;
  }
};

export const buildSlideVideo = (pngPath, wavPath, durationSec, _caption, outMp4Path) =>
  new Promise((resolve, reject) => {
    const dur = durationSec + 0.4;

    fluentFfmpeg()
      .input(pngPath)
      .inputOptions(['-framerate 2', '-loop 1', `-t ${dur}`])
      .input(wavPath)
      .audioCodec('aac')
      .audioBitrate('128k')
      .videoCodec('libx264')
      .outputOptions([
        '-tune stillimage',
        '-preset ultrafast',
        '-threads 1',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 2',
        '-shortest',
        `-t ${dur}`,
      ])
      .output(outMp4Path)
      .on('end', resolve)
      .on('error', (err) => reject(new Error(`ffmpeg slide error: ${err.message}`)))
      .run();
  });

export const concatVideos = (clipPaths, outPath) =>
  new Promise((resolve, reject) => {
    const listPath = outPath.replace('.mp4', '_list.txt');
    const listContent = clipPaths
      .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
      .join('\n');
    writeFileSync(listPath, listContent, 'utf8');

    fluentFfmpeg()
      .input(listPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions(['-c copy', '-movflags +faststart'])
      .output(outPath)
      .on('end', () => {
        try {
          unlinkSync(listPath);
        } catch {
          /* ignore */
        }
        resolve();
      })
      .on('error', (err) => {
        try {
          unlinkSync(listPath);
        } catch {
          /* ignore */
        }
        reject(new Error(`ffmpeg concat error: ${err.message}`));
      })
      .run();
  });

const runBounded = async (items, limit, fn) => {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
};

/**
 * Render an entire lesson into an MP4 file on disk (or Buffer if returnFilePath is false).
 */
export const exportLessonToFile = async (lesson, exportId, onProgress = () => {}) => {
  const slides = lesson.slides;
  if (!slides?.length) throw new Error('Lesson has no slides.');

  const tmpDir = join(tmpdir(), `lesson_export_${exportId}`);
  mkdirSync(tmpDir, { recursive: true });
  const totalSlides = slides.length;

  try {
    onProgress(5, `Rendering ${totalSlides} slide visuals…`);
    for (let i = 0; i < totalSlides; i++) {
      const pngPath = join(tmpDir, `slide_${i}.png`);
      await renderSlideToPng(slides[i], i, pngPath);
      const renderPct = 5 + Math.round(((i + 1) / totalSlides) * 15);
      onProgress(renderPct, `Rendered slide ${i + 1} of ${totalSlides}`);
    }

    onProgress(22, `Synthesizing narration audio for ${totalSlides} slides…`);
    const estimatedSecs = generateBatchSlideAudio(slides, tmpDir);

    // Keep ffmpeg concurrency bounded (default 1) so memory stays well under 512MB container limits
    const ffmpegConcurrency = Math.max(1, Number(process.env.EXPORT_FFMPEG_CONCURRENCY || 1));
    let completedClips = 0;
    const clipPaths = await runBounded(slides, ffmpegConcurrency, async (slide, i) => {
      const pngPath = join(tmpDir, `slide_${i}.png`);
      const wavPath = join(tmpDir, `slide_${i}.wav`);
      const mp4Path = join(tmpDir, `slide_${i}.mp4`);
      const actualSec = probeAudioDuration(wavPath, estimatedSecs[i]);
      await buildSlideVideo(pngPath, wavPath, actualSec, slide.caption, mp4Path);
      try { unlinkSync(pngPath); } catch { /* ignore */ }
      try { unlinkSync(wavPath); } catch { /* ignore */ }
      completedClips += 1;
      const pct = 30 + Math.round((completedClips / totalSlides) * 55);
      onProgress(pct, `Encoded slide ${completedClips} of ${totalSlides}`);
      return mp4Path;
    });

    onProgress(88, 'Stitching slides into final MP4…');
    const finalPath = join(tmpDir, 'lesson_final.mp4');
    await concatVideos(clipPaths, finalPath);
    for (const clip of clipPaths) {
      try { unlinkSync(clip); } catch { /* ignore */ }
    }

    onProgress(100, 'Export complete.');
    return { finalPath, tmpDir };
  } catch (err) {
    rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
};

export const exportLesson = async (lesson, exportId, onProgress = () => {}) => {
  let tmpDir = null;
  try {
    const res = await exportLessonToFile(lesson, exportId, onProgress);
    tmpDir = res.tmpDir;
    return readFileSync(res.finalPath);
  } finally {
    if (tmpDir) {
      rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
};

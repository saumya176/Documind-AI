/**
 * Quick smoke test for export dependencies.
 * Run: node test_export_deps.mjs
 */
import ffmpegPath from 'ffmpeg-static';
import { createCanvas } from 'canvas';
import { existsSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { execSync } from 'child_process';

console.log('\n=== Dependency check ===\n');

// 1. ffmpeg-static
console.log('ffmpeg path:', ffmpegPath);
console.log('ffmpeg exists:', existsSync(ffmpegPath));

// 2. node-canvas
const canvas = createCanvas(1280, 720);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#0f172a';
ctx.fillRect(0, 0, 1280, 720);
ctx.fillStyle = '#38bdf8';
ctx.font = 'bold 48px sans-serif';
ctx.fillText('Test Slide', 100, 360);
const pngPath = join(tmpdir(), 'test_slide.png');
writeFileSync(pngPath, canvas.toBuffer('image/png'));
console.log('canvas OK — PNG written to:', pngPath);

// 3. ffmpeg version
try {
  const ver = execSync(`"${ffmpegPath}" -version 2>&1`).toString().split('\n')[0];
  console.log('ffmpeg version:', ver);
} catch (e) {
  console.error('ffmpeg exec error:', e.message);
}

// 4. Windows SAPI via PowerShell
const wavPath = join(tmpdir(), 'test_speech.wav');
const ps1 = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SetOutputToWaveFile('${wavPath.replace(/\\/g, '\\\\')}')
$synth.Speak('Hello world this is a test of Windows speech synthesis.')
$synth.Dispose()
Write-Host "WAV written: $(Get-Item '${wavPath.replace(/\\/g, '\\\\')}').Length bytes"
`.trim();

const ps1Path = join(tmpdir(), 'test_sapi.ps1');
writeFileSync(ps1Path, ps1);
try {
  const out = execSync(`powershell -ExecutionPolicy Bypass -File "${ps1Path}"`, { timeout: 15000 }).toString();
  console.log('SAPI output:', out.trim());
  console.log('WAV exists:', existsSync(wavPath));
} catch (e) {
  console.error('SAPI error:', e.message);
}

console.log('\n=== All checks done ===\n');

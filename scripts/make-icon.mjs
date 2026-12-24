// Renders the Nyanko Voice Changer app icon (cat + sound waves) to build/icon.png.
// Run with: npm run icon
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'build');

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="56" y1="36" x2="456" y2="480" gradientUnits="userSpaceOnUse">
      <stop stop-color="#7c3aed"/>
      <stop offset="0.48" stop-color="#a855f7"/>
      <stop offset="1" stop-color="#ec4899"/>
    </linearGradient>
    <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(150 100) rotate(45) scale(280)">
      <stop stop-color="#ffffff" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shade" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(380 450) rotate(-90) scale(260)">
      <stop stop-color="#831843" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#831843" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="face" x1="256" y1="150" x2="256" y2="420" gradientUnits="userSpaceOnUse">
      <stop stop-color="#ffffff"/>
      <stop offset="1" stop-color="#f5ecff"/>
    </linearGradient>
    <linearGradient id="eye" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#4c1d95"/>
      <stop offset="1" stop-color="#2e1065"/>
    </linearGradient>
  </defs>

  <rect x="16" y="16" width="480" height="480" rx="124" fill="url(#bg)"/>
  <rect x="16" y="16" width="480" height="480" rx="124" fill="url(#shade)"/>
  <rect x="16" y="16" width="480" height="480" rx="124" fill="url(#glow)"/>
  <rect x="26" y="26" width="460" height="460" rx="116" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="4"/>

  <!-- sound waves behind the head -->
  <g fill="none" stroke="#ffffff" stroke-linecap="round">
    <path d="M96 232 Q64 292 96 352" stroke-opacity="0.55" stroke-width="18"/>
    <path d="M416 232 Q448 292 416 352" stroke-opacity="0.55" stroke-width="18"/>
  </g>

  <!-- ears -->
  <path d="M136 244 L106 108 L232 170 Z" fill="#ffffff"/>
  <path d="M376 244 L406 108 L280 170 Z" fill="#ffffff"/>
  <path d="M154 210 L142 148 L196 176 Z" fill="#f9a8d4"/>
  <path d="M358 210 L370 148 L316 176 Z" fill="#f9a8d4"/>

  <!-- head -->
  <path d="M256 160 C168 160 116 216 116 292 C116 368 178 416 256 416 C334 416 396 368 396 292 C396 216 344 160 256 160 Z" fill="url(#face)"/>

  <!-- cheeks -->
  <ellipse cx="164" cy="338" rx="24" ry="13" fill="#f9a8d4" opacity="0.7"/>
  <ellipse cx="348" cy="338" rx="24" ry="13" fill="#f9a8d4" opacity="0.7"/>

  <!-- eyes -->
  <ellipse cx="196" cy="292" rx="21" ry="26" fill="url(#eye)"/>
  <ellipse cx="316" cy="292" rx="21" ry="26" fill="url(#eye)"/>
  <circle cx="204" cy="281" r="8" fill="#ffffff"/>
  <circle cx="324" cy="281" r="8" fill="#ffffff"/>
  <circle cx="190" cy="302" r="4" fill="#ffffff" opacity="0.75"/>
  <circle cx="310" cy="302" r="4" fill="#ffffff" opacity="0.75"/>

  <!-- nose + mouth -->
  <path d="M243 330 Q256 322 269 330 Q263 343 256 343 Q249 343 243 330 Z" fill="#f472b6"/>
  <path d="M230 352 Q256 374 282 352" fill="none" stroke="#4c1d95" stroke-width="10" stroke-linecap="round"/>

  <!-- whiskers -->
  <g stroke="#ffffff" stroke-width="11" stroke-linecap="round" fill="none">
    <path d="M128 312 L62 298"/>
    <path d="M130 336 L66 344"/>
    <path d="M384 312 L450 298"/>
    <path d="M382 336 L446 344"/>
  </g>
</svg>`;

const resvg = new Resvg(SVG, {
  fitTo: { mode: 'width', value: 512 },
  background: 'rgba(0,0,0,0)',
});
const png = resvg.render().asPng();

mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, 'icon.png'), png);
writeFileSync(path.join(outDir, 'icon.svg'), SVG, 'utf8');
console.log(`Wrote ${path.join(outDir, 'icon.png')} (${png.length} bytes)`);

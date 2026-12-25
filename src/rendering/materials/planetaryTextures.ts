/**
 * ASTRAVERSA Ω — Planetary Surface Textures
 *
 * Generates scientifically grounded procedural equirectangular albedo textures
 * calibrated to NASA PDS, USGS Astrogeology, and IAU planetary cartography.
 *
 * Epistemic Classification: PROCEDURAL_SIMULATION (derived from OBSERVED USGS/PDS colorimetry)
 */

import * as THREE from 'three';
import type { CelestialBody } from '../../universe/CelestialBody';
import { getPlanetarySurfaceManifest } from '../../astronomy/planetarySurfaces';

const textureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Check if HTML5 Canvas 2D is available in current runtime environment.
 */
function isCanvasSupported(): boolean {
  try {
    return typeof document !== 'undefined' && !!document.createElement('canvas').getContext('2d');
  } catch {
    return false;
  }
}

/**
 * Retrieve or generate an equirectangular albedo CanvasTexture for a celestial body.
 * Returns null if canvas rendering is not supported (e.g. headless unit tests).
 */
export function getPlanetaryTexture(body: CelestialBody): THREE.CanvasTexture | null {
  if (!isCanvasSupported()) return null;

  const cacheKey = `${body.id}-${body.color}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const manifest = getPlanetarySurfaceManifest(body.id);
  const baseColor = manifest?.baseColor ?? body.color;
  const secondaryColor = manifest?.secondaryColor ?? '#444444';

  const bodyId = body.id.toLowerCase();

  if (bodyId === 'mars') {
    renderMarsTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'moon' || bodyId === 'luna') {
    renderMoonTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'mercury') {
    renderMercuryTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'earth') {
    renderEarthTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'venus') {
    renderVenusTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'jupiter') {
    renderJupiterTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'saturn') {
    renderSaturnTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'uranus') {
    renderUranusTexture(ctx, canvas.width, canvas.height);
  } else if (bodyId === 'neptune') {
    renderNeptuneTexture(ctx, canvas.width, canvas.height);
  } else if (body.type === 'STAR') {
    renderStarTexture(ctx, canvas.width, canvas.height, body.color);
  } else {
    renderGenericBodyTexture(ctx, canvas.width, canvas.height, baseColor, secondaryColor, body.seed);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(cacheKey, texture);

  return texture;
}

/**
 * Release GPU texture handles and WebGLRenderer dispose listeners for all cached
 * planetary CanvasTextures while keeping the decoded CPU canvases cached across
 * scene/Canvas transitions.
 */
export function releasePlanetaryTexturesGpu(): void {
  for (const texture of textureCache.values()) {
    texture.dispose();
  }
}

/**
 * Dispose all shared procedural planetary CanvasTextures and clear the cache.
 */
export function disposePlanetaryTextures(): void {
  releasePlanetaryTexturesGpu();
  textureCache.clear();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Body-Specific Equirectangular Albedo Renderers
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function renderMarsTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Base iron oxide red
  ctx.fillStyle = '#c1440e';
  ctx.fillRect(0, 0, w, h);

  // Northern smooth plains (lighter orange-tan) vs Southern highlands (darker red-brown)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#d96e38');
  grad.addColorStop(0.48, '#c1440e');
  grad.addColorStop(0.52, '#9a350b');
  grad.addColorStop(1.0, '#802b08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dark albedo features (Syrtis Major ~10°N, 70°E -> x ~ 200, y ~ 227)
  ctx.fillStyle = '#421a08';
  ctx.beginPath();
  ctx.ellipse(w * (70 / 360), h * (1 - (10 + 90) / 180), w * 0.08, h * 0.12, 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Acidalia Planitia (~47°N, 335°E -> x ~ 950, y ~ 122)
  ctx.beginPath();
  ctx.ellipse(w * (335 / 360), h * (1 - (47 + 90) / 180), w * 0.09, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sinus Meridiani & Mare Erythraeum (~15°S, 350°E)
  ctx.beginPath();
  ctx.ellipse(w * (350 / 360), h * (1 - (-15 + 90) / 180), w * 0.12, h * 0.07, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Tharsis volcanic plateau (high albedo reddish dust, ~0°N, 250°E)
  const tharsisGrad = ctx.createRadialGradient(
    w * (250 / 360), h * 0.5, 5,
    w * (250 / 360), h * 0.5, w * 0.16
  );
  tharsisGrad.addColorStop(0, '#e27b46');
  tharsisGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = tharsisGrad;
  ctx.fillRect(w * 0.5, h * 0.2, w * 0.4, h * 0.6);

  // Polar ice caps (North: water ice/CO2, South: CO2 ice)
  // North polar cap (> 75°N -> y < h * 0.083)
  ctx.fillStyle = '#f8fbff';
  ctx.fillRect(0, 0, w, h * 0.065);
  // South polar cap (< -75°S -> y > h * 0.917)
  ctx.fillRect(0, h * 0.935, w, h * 0.065);
}

function renderMoonTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Anorthositic silicate highland grey base
  ctx.fillStyle = '#9e9e9e';
  ctx.fillRect(0, 0, w, h);

  // Nearside darker volcanic maria basalt (centered around lon 0° / 360°)
  // In equirectangular, lon 0 is at x = 0 and x = w
  ctx.fillStyle = '#404040';

  // Oceanus Procellarum (~18°N, 300°E)
  ctx.beginPath();
  ctx.ellipse(w * (300 / 360), h * (1 - (18 + 90) / 180), w * 0.12, h * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Mare Imbrium (~35°N, 343°E)
  ctx.beginPath();
  ctx.arc(w * (343 / 360), h * (1 - (35 + 90) / 180), w * 0.07, 0, Math.PI * 2);
  ctx.fill();

  // Mare Serenitatis (~28°N, 17°E)
  ctx.beginPath();
  ctx.arc(w * (17 / 360), h * (1 - (28 + 90) / 180), w * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Mare Tranquillitatis (~8°N, 31°E)
  ctx.beginPath();
  ctx.arc(w * (31 / 360), h * (1 - (8 + 90) / 180), w * 0.055, 0, Math.PI * 2);
  ctx.fill();

  // Mare Crisium (~17°N, 59°E)
  ctx.beginPath();
  ctx.arc(w * (59 / 360), h * (1 - (17 + 90) / 180), w * 0.035, 0, Math.PI * 2);
  ctx.fill();

  // South Pole-Aitken basin on farside (~53°S, 191°E)
  ctx.fillStyle = '#525252';
  ctx.beginPath();
  ctx.ellipse(w * (191 / 360), h * (1 - (-53 + 90) / 180), w * 0.14, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tycho crater bright rayed impact (~43°S, 349°E)
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath();
  ctx.arc(w * (349 / 360), h * (1 - (-43 + 90) / 180), 4, 0, Math.PI * 2);
  ctx.fill();
}

function renderMercuryTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Dark silicate grey-brown
  ctx.fillStyle = '#827a72';
  ctx.fillRect(0, 0, w, h);

  // Northern smooth plains (lighter grey)
  ctx.fillStyle = '#948c84';
  ctx.fillRect(0, 0, w, h * 0.35);

  // Caloris Planitia (~30.5°N, 189.8°E, diam 1550 km)
  ctx.fillStyle = '#6b645d';
  ctx.beginPath();
  ctx.arc(w * (189.8 / 360), h * (1 - (30.5 + 90) / 180), w * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Rembrandt Basin (~-33.2°N, 88.2°E)
  ctx.beginPath();
  ctx.arc(w * (88.2 / 360), h * (1 - (-33.2 + 90) / 180), w * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Kuiper Crater bright rayed crater (~-11.3°N, 328.5°E)
  ctx.fillStyle = '#d4cdc6';
  ctx.beginPath();
  ctx.arc(w * (328.5 / 360), h * (1 - (-11.3 + 90) / 180), 3, 0, Math.PI * 2);
  ctx.fill();
}

function renderEarthTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Deep ocean blue base
  ctx.fillStyle = '#142d5e';
  ctx.fillRect(0, 0, w, h);

  // Continents (approximate continental landmass shapes)
  ctx.fillStyle = '#2d6a4f';

  // Eurasia & Africa
  ctx.beginPath();
  ctx.ellipse(w * 0.58, h * 0.38, w * 0.18, h * 0.16, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a6b43'; // Sahara / Desert
  ctx.beginPath();
  ctx.ellipse(w * 0.54, h * 0.52, w * 0.09, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Americas
  ctx.fillStyle = '#2d6a4f';
  ctx.beginPath();
  ctx.ellipse(w * 0.22, h * 0.36, w * 0.08, h * 0.14, -0.2, 0, Math.PI * 2); // North America
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.28, h * 0.65, w * 0.06, h * 0.14, 0.3, 0, Math.PI * 2); // South America
  ctx.fill();

  // Australia
  ctx.fillStyle = '#9e7845';
  ctx.beginPath();
  ctx.ellipse(w * 0.85, h * 0.72, w * 0.05, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Polar ice caps (Greenland & Antarctica)
  ctx.fillStyle = '#f0f8ff';
  ctx.fillRect(0, 0, w, h * 0.08); // Arctic
  ctx.fillRect(0, h * 0.90, w, h * 0.10); // Antarctica

  // Subtle swirl cloud bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(0, h * 0.38, w, h * 0.06);
  ctx.fillRect(0, h * 0.60, w, h * 0.05);
}

function renderVenusTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Dense sulfuric acid cloud deck
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f0cf98');
  grad.addColorStop(0.3, '#e0a96d');
  grad.addColorStop(0.5, '#deb079');
  grad.addColorStop(0.7, '#c99355');
  grad.addColorStop(1.0, '#f0cf98');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle UV chevron absorption bands
  ctx.fillStyle = 'rgba(180, 130, 80, 0.15)';
  for (let y = h * 0.2; y < h * 0.8; y += 40) {
    ctx.fillRect(0, y, w, 16);
  }
}

function renderJupiterTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Distinct Jovian atmospheric belts and zones
  const belts = [
    { y: 0.00, h: 0.15, color: '#7a5a3a' }, // North Polar Hood
    { y: 0.15, h: 0.10, color: '#c7a378' }, // North Temperate Zone
    { y: 0.25, h: 0.08, color: '#8f4a21' }, // North Temperate Belt
    { y: 0.33, h: 0.10, color: '#deb98e' }, // North Tropical Zone
    { y: 0.43, h: 0.09, color: '#7d3817' }, // North Equatorial Belt (NEB)
    { y: 0.52, h: 0.08, color: '#ecd8be' }, // Equatorial Zone (EZ)
    { y: 0.60, h: 0.09, color: '#883a1a' }, // South Equatorial Belt (SEB)
    { y: 0.69, h: 0.08, color: '#d9b68e' }, // South Tropical Zone
    { y: 0.77, h: 0.08, color: '#995933' }, // South Temperate Belt
    { y: 0.85, h: 0.15, color: '#704f32' }, // South Polar Hood
  ];

  for (const b of belts) {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, b.y * h, w, b.h * h);
  }

  // Great Red Spot (~22°S, 300°E -> y ~ 0.62 * h, x ~ 0.83 * w)
  const grsX = w * (300 / 360);
  const grsY = h * (1 - (-22 + 90) / 180);
  ctx.fillStyle = '#b8421c'; // GRS core
  ctx.beginPath();
  ctx.ellipse(grsX, grsY, w * 0.045, h * 0.038, 0, 0, Math.PI * 2);
  ctx.fill();

  // GRS pale surrounding halo
  ctx.strokeStyle = '#ecd6ba';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function renderSaturnTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Subtle golden butterscotch latitudinal cloud bands
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8f9479');   // Hexagonal North Polar Hood
  grad.addColorStop(0.18, '#c9b996');
  grad.addColorStop(0.35, '#dec99d');
  grad.addColorStop(0.50, '#edd8b1'); // Equatorial Zone
  grad.addColorStop(0.65, '#dfc597');
  grad.addColorStop(0.85, '#baa47d');
  grad.addColorStop(1.0, '#7d806a');   // South Polar Hood
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Micro-band ripples
  ctx.fillStyle = 'rgba(160, 140, 105, 0.08)';
  for (let y = 0; y < h; y += 12) {
    ctx.fillRect(0, y, w, 5);
  }
}

function renderUranusTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8ec2ff');
  grad.addColorStop(0.5, '#6da1f2');
  grad.addColorStop(1.0, '#8ec2ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function renderNeptuneTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Deep azure blue with storm bands
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#224082');
  grad.addColorStop(0.45, '#2e56b8');
  grad.addColorStop(0.55, '#26489c');
  grad.addColorStop(1.0, '#1c336b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Bright white methane cirrus cloud streaks
  ctx.fillStyle = 'rgba(210, 235, 255, 0.45)';
  ctx.fillRect(w * 0.2, h * 0.42, w * 0.35, 4);
  ctx.fillRect(w * 0.6, h * 0.58, w * 0.25, 3);
}

function renderStarTexture(ctx: CanvasRenderingContext2D, w: number, h: number, starColor: string): void {
  ctx.fillStyle = starColor;
  ctx.fillRect(0, 0, w, h);

  // Solar limb darkening gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.3)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.15)');
  grad.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function renderGenericBodyTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseColor: string,
  secondaryColor: string,
  seed: number
): void {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // Deterministic pseudo-random crater spots
  ctx.fillStyle = secondaryColor;
  let s = seed || 42;
  const nextRng = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let i = 0; i < 30; i++) {
    const cx = nextRng() * w;
    const cy = nextRng() * h;
    const cr = 5 + nextRng() * 25;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
}

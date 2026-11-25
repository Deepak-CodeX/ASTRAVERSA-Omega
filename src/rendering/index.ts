/**
 * ASTRAVERSA Ω — Rendering Module Index
 */

export { Scene } from './Scene';
export { StarRenderer } from './StarRenderer';
export { PlanetRenderer } from './PlanetRenderer';
export { OrbitRenderer } from './OrbitRenderer';
export { CelestialBodyRenderer } from './CelestialBodyRenderer';
export { HabitableZoneRenderer } from './HabitableZoneRenderer';

// Mission 005B Phase 2 — 3D Terrain, Rings & Surfaces
export { RingRenderer } from './rings/RingRenderer';
export { PlanetaryTerrainMesh } from './terrain/PlanetaryTerrainMesh';
export { createDisplacedTerrainGeometry, DEFAULT_TERRAIN_EXAGGERATION } from './terrain/planetaryTerrainGeometry';
export { getPlanetaryTexture } from './materials/planetaryTextures';
export { getRingTexture } from './rings/ringTextures';

// Mission 002 — Galaxy Rendering & Cinematic Observatory
export {
  GalaxyRenderer,
  DEFAULT_LAYER_VISIBILITY,
  type GalaxyLayerVisibility,
} from './GalaxyRenderer';
export {
  GalaxyScene,
  type CameraPreset,
  type GalaxyTelemetry,
} from './GalaxyScene';
export {
  type GalaxyObservatorySettings,
  DEFAULT_OBSERVATORY_SETTINGS,
  createDefaultObservatorySettings,
  computeActiveRenderedStars,
} from './GalaxyObservatoryTypes';


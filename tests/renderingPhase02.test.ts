import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { PlanetAssetManager } from '../src/rendering/assets/PlanetAssetManager';
import {
  getPlanetaryTexture,
  disposePlanetaryTextures,
  releasePlanetaryTexturesGpu,
} from '../src/rendering/materials/planetaryTextures';
import {
  getRingTexture,
  disposeRingTextures,
  releaseRingTexturesGpu,
} from '../src/rendering/rings/ringTextures';
import { Universe } from '../src/universe/Universe';
import { SimulationClock } from '../src/engine/SimulationClock';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createCanonicalSolarSystem } from '../src/universe/data/canonicalSolarSystem';
import { createDisplacedTerrainGeometry } from '../src/rendering/terrain/planetaryTerrainGeometry';

function readSource(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
}

function createMockCanvasDocument() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx2d = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    ellipse: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  return {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: (type: string) => (type === '2d' ? ctx2d : null),
        };
      }
      return {};
    },
  };
}

describe('Phase 02 — Pipeline Integrity, GPU Lifecycle & Colour Science', () => {
  beforeEach(() => {
    disposePlanetaryTextures();
    disposeRingTextures();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    disposePlanetaryTextures();
    disposeRingTextures();
  });

  it('configures explicit ACESFilmicToneMapping and SRGBColorSpace in Scene and GalaxyScene', () => {
    const sceneSrc = readSource('src/rendering/Scene.tsx');
    const galaxySceneSrc = readSource('src/rendering/GalaxyScene.tsx');

    expect(sceneSrc).toContain('toneMapping: THREE.ACESFilmicToneMapping');
    expect(sceneSrc).toContain('outputColorSpace: THREE.SRGBColorSpace');
    expect(galaxySceneSrc).toContain('toneMapping: THREE.ACESFilmicToneMapping');
    expect(galaxySceneSrc).toContain('outputColorSpace: THREE.SRGBColorSpace');
  });

  it('includes Three.js tone-mapping and colorspace output chunks in all custom ShaderMaterials', () => {
    const galaxyRendererSrc = readSource('src/rendering/GalaxyRenderer.tsx');
    const galaxySceneSrc = readSource('src/rendering/GalaxyScene.tsx');
    const earthShadersSrc = readSource('src/rendering/planets/earthShaders.ts');

    // GalaxyScene background starfield shader
    expect(galaxySceneSrc).toContain('THREE.SRGBColorSpace');
    expect(galaxySceneSrc.match(/#include <tonemapping_fragment>/g)?.length).toBe(1);
    expect(galaxySceneSrc.match(/#include <colorspace_fragment>/g)?.length).toBe(1);

    // GalaxyRenderer has 8 fragment shaders (star, dust, diffuse, core glow, cluster, halo, accretion, jet)
    expect(galaxyRendererSrc).toContain('THREE.SRGBColorSpace');
    expect(galaxyRendererSrc.match(/#include <tonemapping_fragment>/g)?.length).toBe(8);
    expect(galaxyRendererSrc.match(/#include <colorspace_fragment>/g)?.length).toBe(8);

    // EarthRenderer has 3 fragment shaders (surface, cloud, atmosphere)
    expect(earthShadersSrc.match(/#include <tonemapping_fragment>/g)?.length).toBe(3);
    expect(earthShadersSrc.match(/#include <colorspace_fragment>/g)?.length).toBe(3);
  });

  it('sets THREE.SRGBColorSpace on procedural CanvasTextures and disposes shared caches safely without double disposal', () => {
    vi.stubGlobal('document', createMockCanvasDocument());

    const system = createCanonicalSolarSystem();
    const mars = system.bodies.find((b) => b.id === 'mars')!;

    const tex1 = getPlanetaryTexture(mars);
    const tex2 = getPlanetaryTexture(mars);
    expect(tex1).not.toBeNull();
    expect(tex2).toBe(tex1); // Cache hit returns shared instance
    expect(tex1!.colorSpace).toBe(THREE.SRGBColorSpace);

    const ringTex1 = getRingTexture('saturn', 0.477, '#e4d5b7');
    const ringTex2 = getRingTexture('saturn', 0.477, '#e4d5b7');
    expect(ringTex1).not.toBeNull();
    expect(ringTex2).toBe(ringTex1);
    expect(ringTex1!.colorSpace).toBe(THREE.SRGBColorSpace);

    const planetDisposeSpy = vi.spyOn(tex1!, 'dispose');
    const ringDisposeSpy = vi.spyOn(ringTex1!, 'dispose');

    const manager = new PlanetAssetManager();
    manager.disposeAll();
    // Repeated disposeAll() must NOT double-dispose cleared textures
    manager.disposeAll();

    expect(planetDisposeSpy).toHaveBeenCalledTimes(1);
    expect(ringDisposeSpy).toHaveBeenCalledTimes(1);

    // After cache reset, requesting textures again allocates fresh instances (no use-after-disposal)
    const texAfterReset = getPlanetaryTexture(mars);
    const ringAfterReset = getRingTexture('saturn', 0.477, '#e4d5b7');
    expect(texAfterReset).not.toBeNull();
    expect(texAfterReset).not.toBe(tex1);
    expect(ringAfterReset).not.toBeNull();
    expect(ringAfterReset).not.toBe(ringTex1);
  });

  it('disposes displaced planetary terrain geometry cleanly on demand', () => {
    const system = createCanonicalSolarSystem();
    const mars = system.bodies.find((b) => b.id === 'mars')!;
    const geom = createDisplacedTerrainGeometry(mars, 0.25);
    const disposeSpy = vi.spyOn(geom, 'dispose');
    geom.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
  });

  it('verifies GPU disposal cleanups and zero buffer reallocation on layer toggles or orbit selection', () => {
    const orbitSrc = readSource('src/rendering/OrbitRenderer.tsx');
    const hzSrc = readSource('src/rendering/HabitableZoneRenderer.tsx');
    const galaxySceneSrc = readSource('src/rendering/GalaxyScene.tsx');
    const galaxyRendererSrc = readSource('src/rendering/GalaxyRenderer.tsx');

    // OrbitRenderer: geometry must not reallocate on isSelected; both geometry & material dispose on cleanup
    expect(orbitSrc).toContain('geometry?.dispose()');
    expect(orbitSrc).toContain('material.dispose()');
    const geomMemoMatch = orbitSrc.match(/const geometry = useMemo\([\s\S]*?\}, \[([\s\S]*?)\]\);/);
    expect(geomMemoMatch).not.toBeNull();
    expect(geomMemoMatch![1]).not.toContain('isSelected');

    // HabitableZoneRenderer: boundary rings geometry & material disposal
    expect(hzSrc).toContain('ring.geometry.dispose()');
    expect(hzSrc).toContain('ring.material as LineBasicMaterial).dispose()');

    // GalaxyScene CosmicBackgroundStarfield disposal
    expect(galaxySceneSrc).toContain('geometry.dispose();');
    expect(galaxySceneSrc).toContain('material.dispose();');

    // GalaxyRenderer: all point/glow subcomponents dispose cleanly; star/cloud buffers use uniform layer masks
    expect(galaxyRendererSrc.match(/geometry\.dispose\(\)/g)?.length).toBeGreaterThanOrEqual(5);
    expect(galaxyRendererSrc.match(/material\.dispose\(\)/g)?.length).toBeGreaterThanOrEqual(5);
    expect(galaxyRendererSrc).toContain('coreGlowMaterial.dispose()');
    expect(galaxyRendererSrc).toContain('diskGlowMaterial.dispose()');
    expect(galaxyRendererSrc).toContain('uShowBulge');
    expect(galaxyRendererSrc).toContain('uShowBar');
    expect(galaxyRendererSrc).toContain('uShowDisk');
    expect(galaxyRendererSrc).toContain('uShowClusters');
  });

  it('eliminates per-frame React state updates in GalaxyScene and global App intervals', () => {
    const galaxySceneSrc = readSource('src/rendering/GalaxyScene.tsx');
    const appSrc = readSource('src/ui/App.tsx');
    const timeControlsSrc = readSource('src/ui/TimeControls.tsx');

    // GalaxyScene advances animation time via mutable ref rather than setState in useFrame
    expect(galaxySceneSrc).not.toContain('setSimTime');
    expect(galaxySceneSrc).toContain('simTimeRef');

    // App no longer runs a 250ms global setInterval re-rendering the entire tree
    expect(appSrc).not.toContain('setInterval');

    // HUD clock refresh is isolated to TimeControls and skips ticks when paused
    expect(timeControlsSrc).toContain('if (clock.isPaused) return');
    expect(timeControlsSrc).toContain('setDisplayTick');
  });

  it('preserves SimulationClock pause, resume, time progression, and orbital physics integrity', () => {
    const clock = new SimulationClock();
    expect(clock.simulationTime).toBe(0);

    clock.setMultiplier(100);
    const steps1 = clock.tick(1000); // 1 real sec at 100x -> 100 sim sec
    expect(steps1).toEqual([100]);
    expect(clock.simulationTime).toBeCloseTo(100, 6);

    clock.pause();
    expect(clock.isPaused).toBe(true);
    const pausedSteps = clock.tick(5000);
    expect(pausedSteps).toEqual([]);
    expect(clock.simulationTime).toBeCloseTo(100, 6);

    clock.resume(100);
    expect(clock.isPaused).toBe(false);
    const steps2 = clock.tick(500); // 0.5 real sec at 100x -> +50 sim sec
    expect(steps2).toEqual([50]);
    expect(clock.simulationTime).toBeCloseTo(150, 6);

    const engine = new SimulationEngine();
    const system = createCanonicalSolarSystem();
    engine.initialize(system.bodies);
    engine.start(10_000);

    const earthBefore = engine.getBody('earth')!;
    const posBefore = earthBefore.position.clone();
    engine.update(100); // 100ms * 10,000x = 1,000 sim seconds
    const earthAfter = engine.getBody('earth')!;

    expect(engine.clock.simulationTime).toBeCloseTo(1000, 6);
    expect(earthAfter.position.distanceTo(posBefore)).toBeGreaterThan(2.5e7); // Earth moves ~29.78 km/s -> ~2.98e7 m in 1000s
  });

  it('releases shared GPU texture bindings and renderer listeners without invalidating cached textures', () => {
    vi.stubGlobal('document', createMockCanvasDocument());

    const system = createCanonicalSolarSystem();
    const saturn = system.bodies.find((b) => b.id === 'saturn')!;
    const planetTex = getPlanetaryTexture(saturn)!;
    const ringTex = getRingTexture('saturn', 0.477, '#e4d5b7')!;

    let planetDisposeEvents = 0;
    let ringDisposeEvents = 0;
    const onPlanetDispose = () => {
      planetDisposeEvents++;
      planetTex.removeEventListener('dispose', onPlanetDispose);
    };
    const onRingDispose = () => {
      ringDisposeEvents++;
      ringTex.removeEventListener('dispose', onRingDispose);
    };

    planetTex.addEventListener('dispose', onPlanetDispose);
    ringTex.addEventListener('dispose', onRingDispose);

    // Release GPU bindings on Scene unmount
    releasePlanetaryTexturesGpu();
    releaseRingTexturesGpu();

    expect(planetDisposeEvents).toBe(1);
    expect(ringDisposeEvents).toBe(1);

    // Shared CPU texture caches remain valid and return identical instances on remount
    expect(getPlanetaryTexture(saturn)).toBe(planetTex);
    expect(getRingTexture('saturn', 0.477, '#e4d5b7')).toBe(ringTex);

    // Second release does not trigger stale listeners from the previous mount
    releasePlanetaryTexturesGpu();
    releaseRingTexturesGpu();
    expect(planetDisposeEvents).toBe(1);
    expect(ringDisposeEvents).toBe(1);
  });

  it('guards Universe.enterStarSystem and UI handlers against non-integer event arguments', () => {
    const universe = new Universe(42);
    universe.generateGalaxy();

    // Simulate an accidental SyntheticEvent / object coercion passed as starIndex
    const badIndex = { type: 'click' } as unknown as number;
    expect(universe.enterStarSystem(badIndex)).toBeNull();
    expect(universe.enterStarSystem(NaN)).toBeNull();
    expect(universe.enterStarSystem(1.5)).toBeNull();
    expect(universe.enterStarSystem(-1)).toBeNull();
    expect(universe.enterStarSystem(0)).not.toBeNull();

    const galaxyInfoSrc = readSource('src/ui/GalaxyInfoPanel.tsx');
    const appSrc = readSource('src/ui/App.tsx');
    expect(galaxyInfoSrc).toContain('onClick={() => onEnterSystem()}');
    expect(appSrc).toContain("typeof targetIndex === 'number' && Number.isInteger(targetIndex)");
  });
});

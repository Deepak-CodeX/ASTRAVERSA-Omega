import { describe, it, expect } from 'vitest';
import {
  EARTH_OBLIQUITY_RAD,
  EARTH_SIDEREAL_PERIOD_SEC,
  computeEarthRotationAngle,
  computeSolarDirection,
  computeTerminatorDayWeight,
} from '../src/rendering/planets/earthLighting';
import {
  EARTH_ATMOSPHERE_FRAGMENT_SHADER,
  EARTH_SURFACE_FRAGMENT_SHADER,
  EARTH_SURFACE_VERTEX_SHADER,
} from '../src/rendering/planets/earthShaders';
import { createCanonicalSolarSystem } from '../src/universe/data/canonicalSolarSystem';

describe('Project Prometheus — Earth Multi-Layer Lighting, Rotation & Scientific Integrity', () => {
  it('computes normalized solar illumination vector from Earth toward the Sun', () => {
    const sunAtOrigin = { x: 0, y: 0, z: 0 };

    const dir1 = computeSolarDirection({ x: 10, y: 0, z: 0 }, sunAtOrigin);
    expect(dir1.x).toBeCloseTo(-1, 6);
    expect(dir1.y).toBeCloseTo(0, 6);
    expect(dir1.z).toBeCloseTo(0, 6);

    const dir2 = computeSolarDirection({ x: 3, y: 0, z: 4 }, sunAtOrigin);
    expect(dir2.length()).toBeCloseTo(1, 6);
    expect(dir2.x).toBeCloseTo(-0.6, 6);
    expect(dir2.z).toBeCloseTo(-0.8, 6);
  });

  it('uses authentic J2000 Earth obliquity (23.439281°) and sidereal period', () => {
    const deg = (EARTH_OBLIQUITY_RAD * 180) / Math.PI;
    expect(deg).toBeCloseTo(23.439281, 5);
    expect(EARTH_SIDEREAL_PERIOD_SEC).toBeCloseTo(86164.0905, 4);
  });

  it('synchronizes sidereal rotation angle with simulation elapsed time', () => {
    expect(computeEarthRotationAngle(0)).toBeCloseTo(0, 6);
    expect(computeEarthRotationAngle(EARTH_SIDEREAL_PERIOD_SEC * 0.5)).toBeCloseTo(Math.PI, 6);
    expect(computeEarthRotationAngle(EARTH_SIDEREAL_PERIOD_SEC * 1.25)).toBeCloseTo(Math.PI * 0.5, 6);
  });

  it('computes smooth twilight terminator transition between day and night hemispheres', () => {
    expect(computeTerminatorDayWeight(1.0)).toBe(1);
    expect(computeTerminatorDayWeight(-1.0)).toBe(0);
    expect(computeTerminatorDayWeight(0.0)).toBeCloseTo(0.5, 6);
  });

  it('includes required multi-layer uniforms in Earth GLSL shaders', () => {
    expect(EARTH_SURFACE_VERTEX_SHADER).toContain('vWorldNormal');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uDayMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uNightMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uNormalMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uSpecularMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform vec3 uSunDirection');
    expect(EARTH_ATMOSPHERE_FRAGMENT_SHADER).toContain('uniform vec3 uAtmosphereColor');
  });

  it('preserves immutable physical radius and mass for Earth in canonical Solar System', () => {
    const system = createCanonicalSolarSystem();
    const earth = system.bodies.find((b) => b.id === 'earth');
    expect(earth).toBeDefined();
    expect(earth!.radius).toBeCloseTo(6.371e6, -2);
    expect(earth!.mass).toBeCloseTo(5.9722e24, -20);
  });
});

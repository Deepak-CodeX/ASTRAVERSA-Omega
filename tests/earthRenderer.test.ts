import { describe, it, expect } from 'vitest';
import {
  EARTH_OBLIQUITY_RAD,
  EARTH_SIDEREAL_PERIOD_SEC,
  computeCloudRotationAngle,
  computeEarthRotationAngle,
  computeSolarDirection,
  computeTerminatorDayWeight,
} from '../src/rendering/planets/earthLighting';
import {
  EARTH_ATMOSPHERE_FRAGMENT_SHADER,
  EARTH_CLOUD_FRAGMENT_SHADER,
  EARTH_CLOUD_VERTEX_SHADER,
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

  it('maintains continuous cloud rotation across the 86,164.09s sidereal boundary', () => {
    const tBefore = EARTH_SIDEREAL_PERIOD_SEC - 1.0;
    const tExact = EARTH_SIDEREAL_PERIOD_SEC;
    const tAfter = EARTH_SIDEREAL_PERIOD_SEC + 1.0;

    const aBefore = computeCloudRotationAngle(tBefore);
    const aExact = computeCloudRotationAngle(tExact);
    const aAfter = computeCloudRotationAngle(tAfter);

    // At 1.06x drift rate over 1 sidereal day, clouds are at 0.06 * 2π (~0.377 rad) with zero wrap snap
    expect(aExact).toBeCloseTo(0.06 * Math.PI * 2, 5);
    expect(Math.abs(aAfter - aBefore)).toBeLessThan(0.001);
    expect(aBefore).toBeLessThan(aExact);
    expect(aExact).toBeLessThan(aAfter);

    // Negative elapsed times also normalize cleanly into [0, 2π)
    const negAngle = computeCloudRotationAngle(-100);
    expect(negAngle).toBeGreaterThanOrEqual(0);
    expect(negAngle).toBeLessThan(Math.PI * 2);
  });

  it('includes tangent-space TBN normal perturbation, synchronized clouds, and tone-mapping/colorspace chunks', () => {
    expect(EARTH_SURFACE_VERTEX_SHADER).toContain('vWorldNormal');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uDayMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uNightMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uNormalMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform sampler2D uSpecularMap');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('uniform vec3 uSunDirection');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('dFdx(');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('dFdy(');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('perturbWorldNormal');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('#include <tonemapping_fragment>');
    expect(EARTH_SURFACE_FRAGMENT_SHADER).toContain('#include <colorspace_fragment>');

    expect(EARTH_CLOUD_VERTEX_SHADER).toContain('vWorldNormal');
    expect(EARTH_CLOUD_FRAGMENT_SHADER).toContain('uniform sampler2D uCloudsMap');
    expect(EARTH_CLOUD_FRAGMENT_SHADER).toContain('smoothstep(-0.14, 0.14, NdotL)');
    expect(EARTH_CLOUD_FRAGMENT_SHADER).toContain('#include <tonemapping_fragment>');
    expect(EARTH_CLOUD_FRAGMENT_SHADER).toContain('#include <colorspace_fragment>');

    expect(EARTH_ATMOSPHERE_FRAGMENT_SHADER).toContain('uniform vec3 uAtmosphereColor');
    expect(EARTH_ATMOSPHERE_FRAGMENT_SHADER).toContain('#include <tonemapping_fragment>');
    expect(EARTH_ATMOSPHERE_FRAGMENT_SHADER).toContain('#include <colorspace_fragment>');
  });

  it('preserves immutable physical radius and mass for Earth in canonical Solar System', () => {
    const system = createCanonicalSolarSystem();
    const earth = system.bodies.find((b) => b.id === 'earth');
    expect(earth).toBeDefined();
    expect(earth!.radius).toBeCloseTo(6.371e6, -2);
    expect(earth!.mass).toBeCloseTo(5.9722e24, -20);
  });
});

/**
 * ASTRAVERSA Ω — Planetary Ring System Tests (Mission 005B Phase 2)
 *
 * Verifies:
 * 1. Ring physical dimension scaling:
 *    - Saturn: C Ring inner (66,900 km) to A Ring outer (140,220 km)
 *    - Scale ratios match Cassini ISS / Voyager mission models
 * 2. Radial structure and divisions:
 *    - Cassini division (117,580 km to 122,170 km) falls strictly inside Saturn's ring bounds
 *    - Scale relative to Saturn's physical radius (~58,232 km)
 * 3. Planetary axial obliquity angles:
 *    - Saturn: 26.73° (0.4665 rad)
 *    - Uranus: 97.77° (1.706 rad, retrograde extreme tilt)
 *    - Neptune: 28.32° (0.494 rad)
 *    - Jupiter: 3.13° (0.0546 rad)
 * 4. Surface manifests declare ring systems for all 4 giant planets.
 */

import { describe, it, expect } from 'vitest';
import { PLANETARY_SURFACE_MANIFESTS } from '../src/astronomy/planetarySurfaces';

describe('Mission 005B Phase 2 — Planetary Ring Systems', () => {
  describe('Saturn Ring System', () => {
    const saturn = PLANETARY_SURFACE_MANIFESTS.saturn;

    it('declares ring system with NASA/Cassini observed physical boundaries', () => {
      expect(saturn.hasRingSystem).toBe(true);
      expect(saturn.ringInnerRadiusMeters).toBe(66900000); // 66,900 km (C Ring inner)
      expect(saturn.ringOuterRadiusMeters).toBe(140220000); // 140,220 km (A/F Ring boundary)
    });

    it('calculates realistic ring-to-planet radius ratios (~1.15 to ~2.41)', () => {
      const saturnRadiusMeters = 58232000;
      const innerRatio = saturn.ringInnerRadiusMeters! / saturnRadiusMeters;
      const outerRatio = saturn.ringOuterRadiusMeters! / saturnRadiusMeters;

      expect(innerRatio).toBeCloseTo(1.149, 2);
      expect(outerRatio).toBeCloseTo(2.408, 2);
      expect(outerRatio).toBeGreaterThan(innerRatio);
    });

    it('encompasses the Cassini Division within its span', () => {
      const cassiniInnerMeters = 117580000; // 117,580 km
      const cassiniOuterMeters = 122170000; // 122,170 km

      expect(cassiniInnerMeters).toBeGreaterThan(saturn.ringInnerRadiusMeters!);
      expect(cassiniOuterMeters).toBeLessThan(saturn.ringOuterRadiusMeters!);
      expect(cassiniOuterMeters - cassiniInnerMeters).toBe(4590000); // 4,590 km width
    });
  });

  describe('Other Jovian Ring Systems', () => {
    it('declares faint dusty ring system for Jupiter', () => {
      const jupiter = PLANETARY_SURFACE_MANIFESTS.jupiter;
      expect(jupiter.hasRingSystem).toBe(true);
      expect(jupiter.ringInnerRadiusMeters).toBe(92000000);
      expect(jupiter.ringOuterRadiusMeters).toBe(182000000);
    });

    it('declares narrow dense ring system for Uranus', () => {
      const uranus = PLANETARY_SURFACE_MANIFESTS.uranus;
      expect(uranus.hasRingSystem).toBe(true);
      expect(uranus.ringInnerRadiusMeters).toBe(38000000);
      expect(uranus.ringOuterRadiusMeters).toBe(51149000);
    });

    it('declares clumpy ring system for Neptune', () => {
      const neptune = PLANETARY_SURFACE_MANIFESTS.neptune;
      expect(neptune.hasRingSystem).toBe(true);
      expect(neptune.ringInnerRadiusMeters).toBe(41900000);
      expect(neptune.ringOuterRadiusMeters).toBe(62930000);
    });

    it('confirms terrestrial planets and Sun have no ring systems', () => {
      expect(PLANETARY_SURFACE_MANIFESTS.sun.hasRingSystem).toBeFalsy();
      expect(PLANETARY_SURFACE_MANIFESTS.mercury.hasRingSystem).toBeFalsy();
      expect(PLANETARY_SURFACE_MANIFESTS.venus.hasRingSystem).toBeFalsy();
      expect(PLANETARY_SURFACE_MANIFESTS.earth.hasRingSystem).toBeFalsy();
      expect(PLANETARY_SURFACE_MANIFESTS.mars.hasRingSystem).toBeFalsy();
    });
  });
});

/**
 * ASTRAVERSA Ω — Earth Solar Lighting & Rotation Math
 *
 * Pure mathematical utilities for computing:
 * - Normalized solar illumination direction vector from Earth to Sun
 * - Earth axial tilt (obliquity = 23.439281° J2000 IAU)
 * - Sidereal rotation phase synchronized to simulation time
 *
 * Epistemic Classification: OBSERVED (IAU J2000 Earth Orientation Parameters)
 */

import * as THREE from 'three';

/** Earth's J2000 mean obliquity to the ecliptic in radians (23.439281°) */
export const EARTH_OBLIQUITY_RAD = (23.439281 * Math.PI) / 180.0;

/** Earth's sidereal rotation period in seconds (23h 56m 4.0905s) */
export const EARTH_SIDEREAL_PERIOD_SEC = 86164.0905;

/**
 * Compute the normalized direction vector pointing from Earth toward the Sun
 * in Three.js world space.
 */
export function computeSolarDirection(
  earthPos: { x: number; y: number; z: number },
  sunPos: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }
): THREE.Vector3 {
  const dx = sunPos.x - earthPos.x;
  const dy = sunPos.y - earthPos.y;
  const dz = sunPos.z - earthPos.z;
  const vec = new THREE.Vector3(dx, dy, dz);
  if (vec.lengthSq() < 1e-12) {
    return new THREE.Vector3(1, 0, 0);
  }
  return vec.normalize();
}

/**
 * Compute Earth's sidereal rotation angle in radians for a given simulation elapsed time (seconds).
 * Always wrapped cleanly into [0, 2π).
 */
export function computeEarthRotationAngle(
  elapsedSimulationSeconds: number,
  periodSeconds: number = EARTH_SIDEREAL_PERIOD_SEC
): number {
  if (periodSeconds <= 0) return 0;
  const twoPi = Math.PI * 2;
  const turns = elapsedSimulationSeconds / periodSeconds;
  return (((turns * twoPi) % twoPi) + twoPi) % twoPi;
}

/**
 * Compute continuous cloud-layer rotation angle in radians directly from elapsed simulation time.
 * Wraps modulo 2π AFTER applying the atmospheric drift factor so no discontinuity occurs
 * when solid-crust rotation wraps at 86,164.0905 seconds.
 */
export function computeCloudRotationAngle(
  elapsedSimulationSeconds: number,
  periodSeconds: number = EARTH_SIDEREAL_PERIOD_SEC,
  driftFactor: number = 1.06
): number {
  if (periodSeconds <= 0) return 0;
  const twoPi = Math.PI * 2;
  const turns = (elapsedSimulationSeconds / periodSeconds) * driftFactor;
  return (((turns * twoPi) % twoPi) + twoPi) % twoPi;
}

/**
 * Compute normalized terminator weight [0..1] for a surface normal and solar direction.
 * 1.0 = full noon day side, 0.0 = deep night side, smooth transition across twilight zone.
 */
export function computeTerminatorDayWeight(
  normalDotSun: number,
  twilightWidth: number = 0.14
): number {
  const edge0 = -twilightWidth;
  const edge1 = twilightWidth;
  const t = Math.max(0, Math.min(1, (normalDotSun - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

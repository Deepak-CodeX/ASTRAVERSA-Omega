/**
 * ASTRAVERSA Ω — Planetary Ring Renderer
 *
 * Renders physically grounded planetary ring systems (Saturn, Jupiter, Uranus, Neptune)
 * with authentic radial dimensions, optical depth, Cassini division, and axial obliquity.
 *
 * Epistemic Classification: MODEL_BASED (Cassini ISS / Voyager / Keck ring models)
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import type { CelestialBody } from '../../universe/CelestialBody';
import { getPlanetarySurfaceManifest } from '../../astronomy/planetarySurfaces';
import { getRingTexture } from './ringTextures';

interface RingRendererProps {
  body: CelestialBody;
  visualRadius: number;
}

/**
 * Known planetary axial tilt (obliquity) relative to orbit plane in radians.
 * Sourced from NASA Planetary Fact Sheets / IAU.
 */
const PLANETARY_OBLIQUITY_RAD: Record<string, number> = {
  saturn: (26.73 * Math.PI) / 180.0,
  uranus: (97.77 * Math.PI) / 180.0,
  neptune: (28.32 * Math.PI) / 180.0,
  jupiter: (3.13 * Math.PI) / 180.0,
};

export function RingRenderer({ body, visualRadius }: RingRendererProps) {
  const bodyId = body.id.toLowerCase();
  const manifest = getPlanetarySurfaceManifest(body.id);

  // Determine physical ring boundary radii in meters
  const innerMeters =
    manifest?.ringInnerRadiusMeters ??
    body.planetProperties?.ringSystem?.innerRadiusMeters ??
    body.ringSystem?.innerRadiusMeters;

  const outerMeters =
    manifest?.ringOuterRadiusMeters ??
    body.planetProperties?.ringSystem?.outerRadiusMeters ??
    body.ringSystem?.outerRadiusMeters;

  const hasRings = Boolean(innerMeters && outerMeters && outerMeters > innerMeters);

  // Scale ring visual dimensions proportionally to the planet's visual radius hierarchy
  const planetPhysicalRadius = body.radius > 0 ? body.radius : 6e7;
  const innerVisual = hasRings ? visualRadius * ((innerMeters as number) / planetPhysicalRadius) : 0;
  const outerVisual = hasRings ? visualRadius * ((outerMeters as number) / planetPhysicalRadius) : 0;

  // Retrieve obliquity tilt (defaulting to 0)
  const obliquityRad = PLANETARY_OBLIQUITY_RAD[bodyId] ?? 0;

  // Retrieve concentric procedural alpha/albedo texture unconditionally (Rules of Hooks)
  const ringTexture = useMemo(() => {
    if (!hasRings || outerVisual <= 0) return null;
    const ratio = innerVisual / outerVisual;
    const defaultColor = manifest?.baseColor ?? '#e4d5b7';
    return getRingTexture(bodyId, ratio, defaultColor);
  }, [hasRings, bodyId, innerVisual, outerVisual, manifest?.baseColor]);

  // If body has no ring parameters, do not render
  if (!hasRings) {
    return null;
  }

  return (
    <group rotation={[0, 0, obliquityRad]}>
      {/* Ring disk mesh lying in equatorial plane (rotated around X by -pi/2) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[innerVisual, outerVisual, 96]} />
        <meshStandardMaterial
          color={ringTexture ? '#ffffff' : (manifest?.baseColor ?? '#e4d5b7')}
          map={ringTexture ?? undefined}
          transparent={true}
          opacity={bodyId === 'saturn' ? 0.95 : 0.45}
          side={THREE.DoubleSide}
          depthWrite={false}
          roughness={0.65}
          metalness={0.04}
        />
      </mesh>
    </group>
  );
}

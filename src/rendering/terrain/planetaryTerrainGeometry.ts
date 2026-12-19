/**
 * ASTRAVERSA Ω — Planetary Terrain Geometry Generator
 *
 * Generates 3D vertex-displaced spherical terrain geometries based on
 * calibrated Digital Elevation Models (NASA PDS / MOLA / LOLA / MLA).
 *
 * Epistemic Classification: DERIVED_FROM_OBSERVATIONS (calibrated altimetry + perceptual relief scaling)
 */

import * as THREE from 'three';
import type { CelestialBody } from '../../universe/CelestialBody';
import { sampleElevationMeters } from '../../astronomy/planetaryGeology';

/**
 * Standard perceptual vertical exaggeration factor for planetary-scale relief.
 * True topography (e.g. Olympus Mons ~21 km on Mars radius 3390 km is ~0.6%) is
 * imperceptible without vertical exaggeration at planetary scale.
 * 15× exaggeration highlights topographic provinces and crater basins clearly.
 */
export const DEFAULT_TERRAIN_EXAGGERATION = 15.0;

/**
 * Construct a 3D vertex-displaced BufferGeometry for a celestial body using its DEM.
 * If the body has no geology attached, returns a standard unperturbed SphereGeometry.
 */
export function createDisplacedTerrainGeometry(
  body: CelestialBody,
  visualRadius: number,
  verticalExaggeration: number = DEFAULT_TERRAIN_EXAGGERATION
): THREE.BufferGeometry {
  const geology = body.geology;

  // Unperturbed sphere fallback for bodies without DEM datasets
  if (!geology) {
    return new THREE.SphereGeometry(visualRadius, 32, 32);
  }

  // 64x64 segments provides crisp topographic relief at ~4k vertices
  const geometry = new THREE.SphereGeometry(visualRadius, 64, 64);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const count = position.count;

  const bodyRadiusMeters = (geology.meanRadiusKm > 0 ? geology.meanRadiusKm : 3390) * 1000.0;

  for (let i = 0; i < count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);

    const r = Math.sqrt(x * x + y * y + z * z);
    if (r < 1e-6) continue;

    const ux = x / r;
    const uy = y / r;
    const uz = z / r;

    // Convert unit vector & UV to IAU planetocentric spherical coordinates aligned with equirectangular textures:
    // Latitude in [-90, +90] degrees (North pole along +Y)
    const latDeg = Math.asin(Math.max(-1, Math.min(1, uy))) * (180.0 / Math.PI);
    // East Longitude in [0, 360) degrees aligned with SphereGeometry UVs (u = lon / 360, atan2(uz, -ux))
    const lonDeg = uv
      ? ((uv.getX(i) * 360.0) % 360.0 + 360.0) % 360.0
      : ((Math.atan2(uz, -ux) * (180.0 / Math.PI)) + 360.0) % 360.0;

    // Sample analytical digital elevation model (in meters relative to datum)
    const elevationMeters = sampleElevationMeters(geology, latDeg, lonDeg) ?? 0;

    // Compute fractional radial elevation offset
    const reliefFraction = elevationMeters / bodyRadiusMeters;
    const displacedRadius = visualRadius * (1.0 + verticalExaggeration * reliefFraction);

    position.setXYZ(i, ux * displacedRadius, uy * displacedRadius, uz * displacedRadius);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return geometry;
}

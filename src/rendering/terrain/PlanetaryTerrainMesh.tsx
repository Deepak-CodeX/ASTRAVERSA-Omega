/**
 * ASTRAVERSA Ω — Planetary Terrain Mesh
 *
 * Reusable Three.js mesh component combining:
 * 1. Laser-altimetry 3D vertex displacement (MOLA / LOLA / MLA)
 * 2. USGS / PDS-calibrated procedural equirectangular albedo textures
 * 3. Photometric specular and roughness shading
 */

import { useEffect, useMemo, useRef } from 'react';
import type { Mesh } from 'three';
import type { CelestialBody } from '../../universe/CelestialBody';
import { createDisplacedTerrainGeometry } from './planetaryTerrainGeometry';
import { getPlanetaryTexture } from '../materials/planetaryTextures';

interface PlanetaryTerrainMeshProps {
  body: CelestialBody;
  visualRadius: number;
  isSelected: boolean;
  onClick: () => void;
  isGasGiant?: boolean;
}

export function PlanetaryTerrainMesh({
  body,
  visualRadius,
  isSelected,
  onClick,
  isGasGiant = false,
}: PlanetaryTerrainMeshProps) {
  const meshRef = useRef<Mesh>(null);

  // Memoize displaced geometry based on body ID, geology DEM product, and visual radius
  const geometry = useMemo(() => {
    return createDisplacedTerrainGeometry(body, visualRadius);
  }, [body.id, body.geology?.dem?.productId, visualRadius]);

  // Dispose displaced BufferGeometry on change or unmount to avoid GPU memory leaks
  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  // Retrieve or generate procedural albedo texture
  const texture = useMemo(() => {
    return getPlanetaryTexture(body);
  }, [body.id, body.color]);

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <meshStandardMaterial
        color={texture ? '#ffffff' : body.color}
        map={texture ?? undefined}
        roughness={isGasGiant ? 0.45 : 0.84}
        metalness={0.05}
        emissive={isSelected ? body.color : '#000000'}
        emissiveIntensity={isSelected ? 0.3 : 0}
      />
    </mesh>
  );
}

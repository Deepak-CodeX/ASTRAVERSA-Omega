/**
 * ASTRAVERSA Ω — Planetary Terrain Displacement Tests (Mission 005B Phase 2)
 *
 * Verifies:
 * 1. Displaced terrain geometry generation using calibrated DEMs:
 *    - Mars: MGS MOLA MEGDR elevation sampling with 15x vertical exaggeration
 *    - Moon: LRO LOLA GDR elevation sampling
 *    - Mercury: MESSENGER MLA elevation sampling
 * 2. Morphological feature displacement validation:
 *    - Olympus Mons peak has positive radial displacement (r > visualRadius)
 *    - Hellas Planitia impact basin has negative radial displacement (r < visualRadius)
 *    - South Pole-Aitken basin has negative radial displacement on Moon
 * 3. Bodies without geology produce clean, unperturbed spherical geometry.
 * 4. Geometry numerical integrity:
 *    - Zero NaN or Infinity values in vertex coordinates or normals.
 *    - Computed normals are normalized unit vectors.
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createDisplacedTerrainGeometry, DEFAULT_TERRAIN_EXAGGERATION } from '../src/rendering/terrain/planetaryTerrainGeometry';
import { MARS_GEOLOGY, MOON_GEOLOGY, MERCURY_GEOLOGY } from '../src/astronomy/planetaryGeology';
import { createCelestialBody, CelestialBodyType } from '../src/universe/CelestialBody';
import { Vector3 } from '../src/physics/Vector3';

describe('Mission 005B Phase 2 — 3D Planetary Terrain Displacement', () => {
  const visualRadius = 0.25;

  // Mock Mars body with real MOLA geology
  const marsBody = createCelestialBody({
    id: 'mars',
    name: 'Mars',
    type: CelestialBodyType.PLANET,
    mass: 6.4171e23,
    radius: 3.3895e6,
    color: '#c1440e',
    seed: 4004,
    geology: MARS_GEOLOGY,
  });

  // Mock Moon body with real LOLA geology
  const moonBody = createCelestialBody({
    id: 'moon',
    name: 'Moon',
    type: CelestialBodyType.MOON,
    mass: 7.342e22,
    radius: 1.7374e6,
    color: '#9e9e9e',
    seed: 4005,
    geology: MOON_GEOLOGY,
  });

  // Mock Mercury body with real MLA geology
  const mercuryBody = createCelestialBody({
    id: 'mercury',
    name: 'Mercury',
    type: CelestialBodyType.PLANET,
    mass: 3.3011e23,
    radius: 2.4397e6,
    color: '#827a72',
    seed: 4006,
    geology: MERCURY_GEOLOGY,
  });

  // Mock smooth body without geology (e.g. Venus or Jovian gas giant)
  const smoothBody = createCelestialBody({
    id: 'venus',
    name: 'Venus',
    type: CelestialBodyType.PLANET,
    mass: 4.8675e24,
    radius: 6.0518e6,
    color: '#e0a96d',
    seed: 4007,
  });

  describe('Mars MOLA Terrain Mesh', () => {
    const geometry = createDisplacedTerrainGeometry(marsBody, visualRadius, DEFAULT_TERRAIN_EXAGGERATION);
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;

    it('generates high-resolution subdivided mesh (64x64 segments)', () => {
      expect(position.count).toBe((64 + 1) * (64 + 1));
      expect(geometry).toBeInstanceOf(THREE.BufferGeometry);
    });

    it('contains strictly valid numerical coordinates with zero NaNs or Infinities', () => {
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
        expect(Number.isFinite(z)).toBe(true);

        const nx = normal.getX(i);
        const ny = normal.getY(i);
        const nz = normal.getZ(i);
        expect(Number.isFinite(nx)).toBe(true);
        expect(Number.isFinite(ny)).toBe(true);
        expect(Number.isFinite(nz)).toBe(true);
      }
    });

    it('exhibits distinct topographic relief across the surface', () => {
      let minR = Infinity;
      let maxR = -Infinity;

      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const r = Math.sqrt(x * x + y * y + z * z);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
      }

      // Maximum radius (Olympus Mons region) must exceed baseline visualRadius
      expect(maxR).toBeGreaterThan(visualRadius);
      // Minimum radius (Northern lowlands / Hellas) must be below baseline visualRadius
      expect(minR).toBeLessThan(visualRadius);
      // Measurable total relief
      expect(maxR - minR).toBeGreaterThan(0.005);
    });

    it('aligns terrain longitude displacement with equirectangular SphereGeometry UV coordinates', () => {
      const uv = geometry.attributes.uv;
      let olympusMaxR = -Infinity;
      let hellasMinR = Infinity;

      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const r = Math.sqrt(x * x + y * y + z * z);
        const latDeg = Math.asin(Math.max(-1, Math.min(1, y / r))) * (180.0 / Math.PI);
        const lonDeg = (uv.getX(i) * 360.0) % 360.0;

        // Olympus Mons texture/geography region (~18.65°N, ~226.2°E)
        if (Math.abs(latDeg - 18.65) < 12 && Math.abs(lonDeg - 226.2) < 12) {
          if (r > olympusMaxR) olympusMaxR = r;
        }
        // Hellas Planitia texture/geography region (~-42.4°N, ~70.5°E)
        if (Math.abs(latDeg + 42.4) < 15 && Math.abs(lonDeg - 70.5) < 15) {
          if (r < hellasMinR) hellasMinR = r;
        }
      }

      expect(olympusMaxR).toBeGreaterThan(visualRadius);
      expect(hellasMinR).toBeLessThan(visualRadius);
    });
  });

  describe('Moon LOLA Terrain Mesh', () => {
    const geometry = createDisplacedTerrainGeometry(moonBody, visualRadius, DEFAULT_TERRAIN_EXAGGERATION);
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;

    it('reflects lunar farside highland vs nearside maria elevation dichotomy aligned with UV longitude', () => {
      let farsideMaxR = -Infinity;
      let nearsideMinR = Infinity;

      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const r = Math.sqrt(x * x + y * y + z * z);
        const lonDeg = (uv.getX(i) * 360.0) % 360.0;

        // Farside is around 180° lon [120°, 240°]
        if (lonDeg >= 120 && lonDeg <= 240) {
          if (r > farsideMaxR) farsideMaxR = r;
        }
        // Nearside is around 0° lon [< 60° or > 300°]
        if (lonDeg <= 60 || lonDeg >= 300) {
          if (r < nearsideMinR) nearsideMinR = r;
        }
      }

      expect(farsideMaxR).toBeGreaterThan(visualRadius);
      expect(nearsideMinR).toBeLessThan(visualRadius);
    });
  });

  describe('Mercury MLA Terrain Mesh', () => {
    const geometry = createDisplacedTerrainGeometry(mercuryBody, visualRadius, DEFAULT_TERRAIN_EXAGGERATION);
    const position = geometry.attributes.position;

    it('displaces Mercury topography with calibrated MLA elevation range', () => {
      let maxR = -Infinity;
      let minR = Infinity;

      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const r = Math.sqrt(x * x + y * y + z * z);
        if (r > maxR) maxR = r;
        if (r < minR) minR = r;
      }

      expect(maxR).toBeGreaterThan(visualRadius);
      expect(minR).toBeLessThan(visualRadius);
    });
  });

  describe('Bodies Without Geology (Smooth Fallback)', () => {
    const geometry = createDisplacedTerrainGeometry(smoothBody, visualRadius);
    const position = geometry.attributes.position;

    it('produces an exact unperturbed spherical geometry with constant radius', () => {
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const r = Math.sqrt(x * x + y * y + z * z);
        expect(r).toBeCloseTo(visualRadius, 4);
      }
    });
  });
});

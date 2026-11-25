import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PlanetAssetManager } from '../src/rendering/assets/PlanetAssetManager';
import type { PlanetaryAssetMetadata } from '../src/rendering/assets/types';

describe('Project Prometheus — PlanetAssetManager & Earth Asset Manifest', () => {
  let manager: PlanetAssetManager;

  beforeEach(() => {
    manager = new PlanetAssetManager();
  });

  afterEach(() => {
    manager.disposeAll();
  });

  it('resolves canonical metadata URLs without hardcoded paths', () => {
    expect(manager.getMetadataUrl('earth')).toBe('/assets/celestial/earth/metadata.json');
    expect(manager.getMetadataUrl('Mars')).toBe('/assets/celestial/mars/metadata.json');
  });

  it('registers, caches, and reports loaded external asset metadata', () => {
    const sampleMeta: PlanetaryAssetMetadata = {
      id: 'earth',
      name: 'Earth',
      version: '1.0.0',
      visual: {
        meshPath: '/assets/celestial/earth/earth_nasa.glb',
        baseRadiusSceneUnits: 0.22,
        modelNativeRadius: 500,
        rotationAxisTiltDeg: 23.439281,
        rotationPeriodHours: 23.9344696,
        materials: {
          dayAlbedo: '/assets/celestial/earth/day_albedo_2k.jpg',
          nightLights: '/assets/celestial/earth/night_lights_2k.png',
        },
      },
      provenance: {
        source: 'NASA Science 3D Resources',
        sourceUrl: 'https://science.nasa.gov/resource/earth-with-clouds-3d-model/',
        creator: 'NASA / JPL-Caltech',
        license: 'Public Domain',
        licenseUrl: 'https://www.nasa.gov/multimedia/guidelines/index.html',
        attribution: 'Courtesy of NASA',
        verificationStatus: 'VERIFIED_ACCURATE',
      },
    };

    manager.registerMetadata(sampleMeta);
    expect(manager.getCachedMetadata('earth')).toEqual(sampleMeta);

    const status = manager.getAssetStatus('earth');
    expect(status?.status).toBe('LOADED');
    expect(status?.hasExternalModel).toBe(true);
  });

  it('supports quality profile switching without throwing', () => {
    expect(manager.getQualityProfile()).toBe('HIGH');
    manager.setQualityProfile('ULTRA');
    expect(manager.getQualityProfile()).toBe('ULTRA');
  });

  it('returns null gracefully when loading textures in headless Node environment', () => {
    const tex = manager.loadTexture('/assets/celestial/earth/day_albedo_2k.jpg', {
      isColorMap: true,
    });
    expect(tex).toBeNull();
  });

  it('verifies Earth GLB asset, textures, and metadata.json exist on disk and are valid', () => {
    const earthDir = path.resolve(process.cwd(), 'public/assets/celestial/earth');
    const metadataPath = path.join(earthDir, 'metadata.json');
    expect(fs.existsSync(metadataPath)).toBe(true);

    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8')) as PlanetaryAssetMetadata;
    expect(metadata.id).toBe('earth');
    expect(metadata.provenance.verificationStatus).toBe('VERIFIED_ACCURATE');
    expect(metadata.visual.modelNativeRadius).toBe(500);

    // Verify GLB binary magic header ('glTF', version 2)
    const glbPath = path.join(earthDir, 'earth_nasa.glb');
    expect(fs.existsSync(glbPath)).toBe(true);
    const glbHeader = fs.readFileSync(glbPath).subarray(0, 8);
    expect(glbHeader.toString('ascii', 0, 4)).toBe('glTF');
    expect(glbHeader.readUInt32LE(4)).toBe(2);

    // Verify all 5 multi-layer Earth textures exist and are non-empty
    const textureFiles = [
      'day_albedo_2k.jpg',
      'night_lights_2k.png',
      'clouds_1k.png',
      'normal_2k.jpg',
      'specular_mask_2k.jpg',
    ];
    for (const file of textureFiles) {
      const filePath = path.join(earthDir, file);
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(100_000);
    }
  });
});

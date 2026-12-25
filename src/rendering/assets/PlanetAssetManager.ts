/**
 * ASTRAVERSA Ω — Planetary Asset Manager
 *
 * Centralized asset-loading pipeline for external 3D planetary models (GLB/glTF),
 * metadata manifests, and PBR textures.
 *
 * Responsibilities:
 * - Resolving per-planet metadata.json and manifest paths (no scattered hardcoded paths)
 * - Caching Three.js Textures and asset descriptors to prevent duplicate GPU uploads
 * - Graceful fallback handling in headless/offline/missing-asset scenarios
 * - Resource lifetime management and GPU memory disposal
 */

import * as THREE from 'three';
import { disposePlanetaryTextures, releasePlanetaryTexturesGpu } from '../materials/planetaryTextures';
import { disposeRingTextures, releaseRingTexturesGpu } from '../rings/ringTextures';
import type {
  AssetQualityProfile,
  LoadedPlanetAsset,
  PlanetaryAssetMetadata,
} from './types';

export class PlanetAssetManager {
  private metadataCache = new Map<string, PlanetaryAssetMetadata>();
  private loadedAssets = new Map<string, LoadedPlanetAsset>();
  private textureCache = new Map<string, THREE.Texture>();
  private textureLoader: THREE.TextureLoader | null = null;
  private qualityProfile: AssetQualityProfile = 'HIGH';

  private getTextureLoader(): THREE.TextureLoader | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return null;
    }
    if (!this.textureLoader) {
      this.textureLoader = new THREE.TextureLoader();
    }
    return this.textureLoader;
  }

  /**
   * Set the active rendering quality profile (LOW | MEDIUM | HIGH | ULTRA).
   */
  setQualityProfile(profile: AssetQualityProfile): void {
    this.qualityProfile = profile;
  }

  getQualityProfile(): AssetQualityProfile {
    return this.qualityProfile;
  }

  /**
   * Resolve the metadata URL for a celestial body ID.
   */
  getMetadataUrl(bodyId: string): string {
    return `/assets/celestial/${bodyId.toLowerCase()}/metadata.json`;
  }

  /**
   * Register metadata programmatically (useful for testing or preloaded manifests).
   */
  registerMetadata(metadata: PlanetaryAssetMetadata): void {
    const id = metadata.id.toLowerCase();
    this.metadataCache.set(id, metadata);
    this.loadedAssets.set(id, {
      metadata,
      loadedAt: Date.now(),
      hasExternalModel: Boolean(metadata.visual.meshPath),
      status: 'LOADED',
    });
  }

  /**
   * Retrieve cached metadata synchronously if already loaded.
   */
  getCachedMetadata(bodyId: string): PlanetaryAssetMetadata | null {
    return this.metadataCache.get(bodyId.toLowerCase()) ?? null;
  }

  /**
   * Fetch and validate metadata.json for a celestial body.
   * Returns null if unavailable or in a headless environment without fetch/DOM.
   */
  async loadMetadata(bodyId: string): Promise<PlanetaryAssetMetadata | null> {
    const id = bodyId.toLowerCase();
    const cached = this.metadataCache.get(id);
    if (cached) return cached;

    if (typeof fetch === 'undefined') {
      return null;
    }

    try {
      const url = this.getMetadataUrl(id);
      const response = await fetch(url);
      if (!response.ok) {
        this.recordFallback(id, `HTTP ${response.status} fetching ${url}`);
        return null;
      }

      const data = (await response.json()) as PlanetaryAssetMetadata;
      if (!data || !data.id || !data.visual) {
        this.recordFallback(id, `Invalid metadata schema at ${url}`);
        return null;
      }

      this.registerMetadata(data);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.recordFallback(id, msg);
      return null;
    }
  }

  private recordFallback(bodyId: string, errorMessage: string): void {
    const existing = this.loadedAssets.get(bodyId);
    if (existing) return;

    this.loadedAssets.set(bodyId, {
      metadata: {
        id: bodyId,
        name: bodyId,
        version: '0.0.0',
        visual: {
          baseRadiusSceneUnits: 0.24,
          rotationAxisTiltDeg: 0,
          rotationPeriodHours: 24,
          materials: {},
        },
        provenance: {
          source: 'Procedural Fallback',
          sourceUrl: '',
          creator: 'ASTRAVERSA Engine',
          license: 'Internal',
          licenseUrl: '',
          attribution: 'Procedural fallback',
          verificationStatus: 'FALLBACK_ONLY',
        },
      },
      loadedAt: Date.now(),
      hasExternalModel: false,
      status: 'FALLBACK',
      errorMessage,
    });
  }

  /**
   * Load and cache a Three.js Texture with proper colorSpace, flipY, and wrapping.
   */
  loadTexture(
    path: string,
    options: { isColorMap?: boolean; flipY?: boolean } = {}
  ): THREE.Texture | null {
    if (!path) return null;

    const flipY = options.flipY ?? true;
    const cacheKey = `${path}::flipY=${flipY}`;
    const cached = this.textureCache.get(cacheKey);
    if (cached) return cached;

    const loader = this.getTextureLoader();
    if (!loader) return null;

    const texture = loader.load(path);
    texture.flipY = flipY;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = options.isColorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = this.qualityProfile === 'ULTRA' ? 16 : this.qualityProfile === 'HIGH' ? 8 : 4;

    this.textureCache.set(cacheKey, texture);
    return texture;
  }

  getAssetStatus(bodyId: string): LoadedPlanetAsset | null {
    return this.loadedAssets.get(bodyId.toLowerCase()) ?? null;
  }

  /**
   * Release WebGL texture bindings and dead WebGLRenderer dispose listeners for
   * cached textures when unmounting a Canvas, while preserving the CPU texture
   * and metadata caches so re-mounting reuses already-decoded assets cleanly.
   */
  releaseGpuBindings(): void {
    for (const texture of this.textureCache.values()) {
      texture.dispose();
    }
    releasePlanetaryTexturesGpu();
    releaseRingTexturesGpu();
  }

  /**
   * Dispose all cached GPU textures (external and procedural) and reset caches.
   */
  disposeAll(): void {
    for (const texture of this.textureCache.values()) {
      texture.dispose();
    }
    this.textureCache.clear();
    disposePlanetaryTextures();
    disposeRingTextures();
    this.metadataCache.clear();
    this.loadedAssets.clear();
  }
}

/**
 * Shared singleton instance for the planetary rendering pipeline.
 */
export const planetAssetManager = new PlanetAssetManager();

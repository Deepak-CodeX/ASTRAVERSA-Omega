/**
 * ASTRAVERSA Ω — Planetary Asset Pipeline Types
 *
 * Defines schema and runtime interfaces for external 3D planetary models,
 * PBR texture channels, atmospheric parameters, and provenance metadata.
 */

export type AssetQualityProfile = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface PlanetaryMaterialChannels {
  dayAlbedo?: string;
  nightLights?: string;
  clouds?: string;
  normalMap?: string;
  roughnessMap?: string;
  specularMask?: string;
  emissionMap?: string;
  ringPattern?: string;
  roughness?: number;
  metalness?: number;
}

export interface PlanetaryAtmosphereConfig {
  enabled: boolean;
  scale: number;
  color: string;
  scatteringStrength: number;
}

export interface PlanetaryVisualConfig {
  meshPath?: string;
  baseRadiusSceneUnits: number;
  /**
   * Native radius of the external GLB mesh in its local model units.
   * Used to normalize external meshes to `visualRadius` without mutating physical radius.
   */
  modelNativeRadius?: number;
  rotationAxisTiltDeg: number;
  rotationPeriodHours: number;
  materials: PlanetaryMaterialChannels;
  atmosphere?: PlanetaryAtmosphereConfig;
}

export interface PlanetaryAssetProvenance {
  source: string;
  sourceUrl: string;
  creator: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  verificationStatus: 'VERIFIED_ACCURATE' | 'PENDING_VERIFICATION' | 'FALLBACK_ONLY';
}

export interface PlanetaryAssetMetadata {
  id: string;
  name: string;
  version: string;
  visual: PlanetaryVisualConfig;
  provenance: PlanetaryAssetProvenance;
}

export interface LoadedPlanetAsset {
  metadata: PlanetaryAssetMetadata;
  loadedAt: number;
  hasExternalModel: boolean;
  status: 'LOADED' | 'FALLBACK' | 'ERROR';
  errorMessage?: string;
}

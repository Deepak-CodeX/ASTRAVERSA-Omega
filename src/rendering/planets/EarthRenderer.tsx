/**
 * ASTRAVERSA Ω — Multi-Layer Earth Renderer (Project Prometheus — Milestone A)
 *
 * Renders Earth using:
 * 1. Validated external NASA 3D GLB mesh (EarthClouds_1_12756.glb, oblate spheroid)
 * 2. Day-side MODIS Blue Marble albedo + ocean specular mask + normal relief
 * 3. Dynamic night-side Black Marble city lights driven by live Sun direction vector
 * 4. Rotating translucent cloud layer
 * 5. Rayleigh atmospheric limb scattering shell
 * 6. Authentic J2000 23.44° axial obliquity and sidereal rotation
 *
 * Strictly decoupled from physics: never modifies body.radius, mass, or orbital state.
 */

import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { CelestialBody } from '../../universe/CelestialBody';
import { AU, RENDER_SCALE_AU } from '../../astronomy/constants';
import { planetAssetManager } from '../assets/PlanetAssetManager';
import { PlanetaryTerrainMesh } from '../terrain/PlanetaryTerrainMesh';
import {
  EARTH_OBLIQUITY_RAD,
  computeCloudRotationAngle,
  computeEarthRotationAngle,
  computeSolarDirection,
} from './earthLighting';
import {
  EARTH_ATMOSPHERE_FRAGMENT_SHADER,
  EARTH_ATMOSPHERE_VERTEX_SHADER,
  EARTH_CLOUD_FRAGMENT_SHADER,
  EARTH_CLOUD_VERTEX_SHADER,
  EARTH_SURFACE_FRAGMENT_SHADER,
  EARTH_SURFACE_VERTEX_SHADER,
} from './earthShaders';

const DEFAULT_EARTH_MODEL_PATH = '/assets/celestial/earth/earth_nasa.glb';
const DEFAULT_NATIVE_RADIUS = 500;

interface EarthRendererProps {
  body: CelestialBody;
  visualRadius: number;
  isSelected: boolean;
  onClick: () => void;
  parentBody?: CelestialBody;
  getSimulationTime?: () => number;
}

class EarthAssetErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface EarthMultiLayerSceneProps {
  body: CelestialBody;
  visualRadius: number;
  isSelected: boolean;
  onClick: () => void;
  parentBody?: CelestialBody;
  getSimulationTime?: () => number;
  meshPath: string;
  nativeRadius: number;
}

function EarthMultiLayerScene({
  body,
  visualRadius,
  isSelected,
  onClick,
  parentBody,
  getSimulationTime,
  meshPath,
  nativeRadius,
}: EarthMultiLayerSceneProps) {
  const surfaceMeshRef = useRef<THREE.Mesh>(null);
  const cloudMeshRef = useRef<THREE.Mesh>(null);

  // Load validated external NASA GLB geometry
  const gltf = useGLTF(meshPath);

  // Extract BufferGeometry from the first mesh node in the GLB
  const earthGeometry = useMemo(() => {
    let extracted: THREE.BufferGeometry | null = null;
    gltf.scene.traverse((child) => {
      if (!extracted && (child as THREE.Mesh).isMesh) {
        extracted = (child as THREE.Mesh).geometry;
      }
    });
    return extracted ?? new THREE.SphereGeometry(nativeRadius, 64, 64);
  }, [gltf.scene, nativeRadius]);

  // Normalize external mesh scale to target visualRadius without altering physical radius
  const meshScale = visualRadius / (nativeRadius > 0 ? nativeRadius : DEFAULT_NATIVE_RADIUS);

  // Load calibrated Earth PBR & multi-layer textures via PlanetAssetManager.
  // Note: earth_nasa.glb uses standard glTF 2.0 UVs (V=0 at North Pole -> flipY: false),
  // whereas Three.js SphereGeometry (clouds shell) uses V=1 at North Pole -> flipY: true.
  const textures = useMemo(() => {
    const meta = planetAssetManager.getCachedMetadata('earth');
    const mats = meta?.visual.materials;
    return {
      dayMap: planetAssetManager.loadTexture(
        mats?.dayAlbedo ?? '/assets/celestial/earth/day_albedo_2k.jpg',
        { isColorMap: true, flipY: false }
      ),
      nightMap: planetAssetManager.loadTexture(
        mats?.nightLights ?? '/assets/celestial/earth/night_lights_2k.png',
        { isColorMap: true, flipY: false }
      ),
      normalMap: planetAssetManager.loadTexture(
        mats?.normalMap ?? '/assets/celestial/earth/normal_2k.jpg',
        { isColorMap: false, flipY: false }
      ),
      specularMap: planetAssetManager.loadTexture(
        mats?.specularMask ?? '/assets/celestial/earth/specular_mask_2k.jpg',
        { isColorMap: false, flipY: false }
      ),
      cloudsMap: planetAssetManager.loadTexture(
        mats?.clouds ?? '/assets/celestial/earth/clouds_1k.png',
        { isColorMap: true, flipY: true }
      ),
    };
  }, []);

  // Custom ShaderMaterial for Day/Night Terminator + Ocean Specular + TBN Relief + City Lights
  const surfaceMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uDayMap: { value: textures.dayMap },
        uNightMap: { value: textures.nightMap },
        uNormalMap: { value: textures.normalMap },
        uSpecularMap: { value: textures.specularMap },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uSelected: { value: isSelected ? 1.0 : 0.0 },
        uNormalScale: { value: 0.85 },
      },
      vertexShader: EARTH_SURFACE_VERTEX_SHADER,
      fragmentShader: EARTH_SURFACE_FRAGMENT_SHADER,
    });
  }, [textures]);

  // Update selection uniform cleanly
  useEffect(() => {
    surfaceMaterial.uniforms.uSelected.value = isSelected ? 1.0 : 0.0;
  }, [isSelected, surfaceMaterial]);

  // Custom ShaderMaterial for Terminator-Synchronized Cloud Layer (no artificial night glow)
  const cloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCloudsMap: { value: textures.cloudsMap },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uOpacity: { value: 0.78 },
      },
      vertexShader: EARTH_CLOUD_VERTEX_SHADER,
      fragmentShader: EARTH_CLOUD_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
  }, [textures.cloudsMap]);

  // Custom ShaderMaterial for Rayleigh Atmospheric Limb Scattering
  const atmosphereMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uAtmosphereColor: { value: new THREE.Color('#4da6ff') },
        uIntensity: { value: 0.72 },
      },
      vertexShader: EARTH_ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: EARTH_ATMOSPHERE_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
  }, []);

  // Synchronously dispose custom shader materials and release geometry GPU
  // buffers/listeners on unmount before R3F destroys the WebGL context.
  // Note: BufferGeometry.dispose() emits 'dispose' to delete GL buffers and detach
  // onGeometryDispose without discarding cached GLB CPU attribute arrays.
  useLayoutEffect(() => {
    return () => {
      surfaceMaterial.dispose();
      cloudMaterial.dispose();
      atmosphereMaterial.dispose();
      earthGeometry.dispose();
    };
  }, [surfaceMaterial, cloudMaterial, atmosphereMaterial, earthGeometry]);

  // Synchronize Sun-driven terminator direction and sidereal rotation with simulation time
  useFrame(() => {
    const earthScenePos = {
      x: (body.position.x / AU) * RENDER_SCALE_AU,
      y: (body.position.y / AU) * RENDER_SCALE_AU,
      z: (body.position.z / AU) * RENDER_SCALE_AU,
    };
    const sunScenePos = parentBody
      ? {
          x: (parentBody.position.x / AU) * RENDER_SCALE_AU,
          y: (parentBody.position.y / AU) * RENDER_SCALE_AU,
          z: (parentBody.position.z / AU) * RENDER_SCALE_AU,
        }
      : { x: 0, y: 0, z: 0 };

    const sunDir = computeSolarDirection(earthScenePos, sunScenePos);
    surfaceMaterial.uniforms.uSunDirection.value.copy(sunDir);
    cloudMaterial.uniforms.uSunDirection.value.copy(sunDir);
    atmosphereMaterial.uniforms.uSunDirection.value.copy(sunDir);

    // Synchronize axial rotation directly with SimulationClock elapsed time (pauses when sim pauses)
    const simTimeSec = getSimulationTime ? getSimulationTime() : 0;
    const rotAngle = computeEarthRotationAngle(simTimeSec);
    const cloudAngle = computeCloudRotationAngle(simTimeSec);

    if (surfaceMeshRef.current) {
      surfaceMeshRef.current.rotation.y = rotAngle;
    }
    if (cloudMeshRef.current) {
      // Clouds drift continuously ahead of the solid crust without wrapping jumps
      cloudMeshRef.current.rotation.y = cloudAngle;
    }
  });

  return (
    <group rotation={[0, 0, EARTH_OBLIQUITY_RAD]}>
      {/* Layer 1: NASA External GLB Surface with Day/Night Terminator & City Lights */}
      <mesh
        ref={surfaceMeshRef}
        geometry={earthGeometry}
        scale={[meshScale, meshScale, meshScale]}
        material={surfaceMaterial}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      />

      {/* Layer 2: Translucent Rotating Cloud Shell (Synchronized Day/Night Terminator) */}
      {textures.cloudsMap && (
        <mesh ref={cloudMeshRef} material={cloudMaterial}>
          <sphereGeometry args={[visualRadius * 1.014, 48, 48]} />
        </mesh>
      )}

      {/* Layer 3: Rayleigh Atmospheric Limb Scattering */}
      <mesh material={atmosphereMaterial}>
        <sphereGeometry args={[visualRadius * 1.038, 48, 48]} />
      </mesh>
    </group>
  );
}

export function EarthRenderer({
  body,
  visualRadius,
  isSelected,
  onClick,
  parentBody,
  getSimulationTime,
}: EarthRendererProps) {
  useEffect(() => {
    void planetAssetManager.loadMetadata('earth');
  }, []);

  const cachedMeta = planetAssetManager.getCachedMetadata('earth');
  const meshPath = cachedMeta?.visual.meshPath ?? DEFAULT_EARTH_MODEL_PATH;
  const nativeRadius = cachedMeta?.visual.modelNativeRadius ?? DEFAULT_NATIVE_RADIUS;

  const fallbackMesh = (
    <PlanetaryTerrainMesh
      body={body}
      visualRadius={visualRadius}
      isSelected={isSelected}
      onClick={onClick}
      isGasGiant={false}
    />
  );

  return (
    <EarthAssetErrorBoundary fallback={fallbackMesh}>
      <Suspense fallback={fallbackMesh}>
        <EarthMultiLayerScene
          body={body}
          visualRadius={visualRadius}
          isSelected={isSelected}
          onClick={onClick}
          parentBody={parentBody}
          getSimulationTime={getSimulationTime}
          meshPath={meshPath}
          nativeRadius={nativeRadius}
        />
      </Suspense>
    </EarthAssetErrorBoundary>
  );
}

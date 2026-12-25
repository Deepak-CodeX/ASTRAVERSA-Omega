/**
 * ASTRAVERSA Ω — Galaxy Renderer
 *
 * Renders the entire procedural galaxy using layered GPU techniques:
 * - Points geometry for stars with custom optical dual-profile shader
 * - Smooth radial core glow shader
 * - Procedural dark dust extinction lanes tracing spiral arms
 * - Stellar cluster field highlighting active star-forming nurseries
 * - 3D diffuse galactic halo population
 * - Temperature-based and population-based spectral coloring
 *
 * This component only handles visualization — no simulation logic.
 */

import { useMemo, useRef, useCallback, useEffect, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Galaxy, GalaxyStar } from '../universe/Galaxy';
import { RENDER_SCALE_KPC } from '../astronomy/constants';
import { SeededRandom } from '../universe/SeededRandom';
import {
  type GalaxyObservatorySettings,
  DEFAULT_OBSERVATORY_SETTINGS,
} from './GalaxyObservatoryTypes';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Layer Visibility Interface
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface GalaxyLayerVisibility {
  disk: boolean;
  bar: boolean;
  bulge: boolean;
  dust: boolean;
  clusters: boolean;
  halo: boolean;
  nucleus: boolean;
  jets: boolean;
  accretion: boolean;
}

export const DEFAULT_LAYER_VISIBILITY: GalaxyLayerVisibility = {
  disk: true,
  bar: true,
  bulge: true,
  dust: true,
  clusters: true,
  halo: true,
  nucleus: true,
  jets: false,
  accretion: true,
};

function writeLinearRgbFromSrgb(
  target: Float32Array,
  index: number,
  r: number,
  g: number,
  b: number,
  scratch: THREE.Color
): void {
  scratch.setRGB(r, g, b, THREE.SRGBColorSpace);
  target[index * 3] = scratch.r;
  target[index * 3 + 1] = scratch.g;
  target[index * 3 + 2] = scratch.b;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Stellar Field
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const STAR_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aLuminosity;
  attribute float aSeed;
  attribute float aLayer;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSizeMul;
  uniform float uShowBulge;
  uniform float uShowBar;
  uniform float uShowDisk;

  varying vec3 vColor;
  varying float vLuminosity;
  varying float vTwinkle;

  void main() {
    float layerVisible = 1.0;
    if (aLayer < 0.5) {
      layerVisible = uShowBulge;
    } else if (aLayer < 1.5) {
      layerVisible = uShowBar;
    } else {
      layerVisible = uShowDisk;
    }

    if (layerVisible < 0.5) {
      vColor = vec3(0.0);
      vLuminosity = 0.0;
      vTwinkle = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vColor = aColor;
    vLuminosity = aLuminosity;

    // Organic twinkle phase based on star seed and luminosity
    float twinkleSpeed = 2.0 + fract(aSeed * 7.1) * 2.0;
    float twinkle = 0.85 + 0.15 * sin(uTime * twinkleSpeed + aSeed * 37.0);
    vTwinkle = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = length(mvPosition.xyz);

    // Physically-inspired attenuation with distance
    float attenuation = 2400.0 / (dist + 750.0);
    float size = aSize * uSizeMul * uPixelRatio * attenuation * twinkle;

    // Clamp point size so distant stars stay crisp and luminous stars maintain presence
    gl_PointSize = clamp(size, 1.2, 42.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vLuminosity;
  varying float vTwinkle;

  void main() {
    if (vTwinkle <= 0.0) discard;
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    if (dist > 0.5) discard;

    // Dual-component optical profile:
    // 1. Crisp, concentrated stellar diffraction core
    float core = smoothstep(0.48, 0.0, dist);
    core = core * core * core; // Cubic falloff for ultra-sharp core

    // 2. Exponential airy-disk atmospheric halo
    float halo = exp(-dist * 6.5) * 0.65;

    float intensity = core + halo;

    // Luminous stars saturate towards diamond-white optical center
    float whiteHot = smoothstep(0.18, 0.0, dist) * clamp(vLuminosity * 0.32, 0.0, 0.90);
    vec3 saturatedColor = mix(vColor, vec3(1.0, 1.0, 1.0), whiteHot);

    float alpha = intensity * clamp(vLuminosity * 0.35 + 0.40, 0.35, 1.0);

    if (alpha < 0.02) discard;

    gl_FragColor = vec4(saturatedColor * intensity, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Dust Extinction Field
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const DUST_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aOpacity;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vColor = aColor;
    vOpacity = aOpacity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = length(mvPosition.xyz);

    float attenuation = 2600.0 / (dist + 800.0);
    gl_PointSize = clamp(aSize * uPixelRatio * attenuation, 2.0, 48.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DUST_FRAGMENT_SHADER = `
  uniform float uOpacityMultiplier;
  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    if (dist > 0.5) discard;

    // Smooth volumetric filament falloff with dense core
    float falloff = 1.0 - smoothstep(0.0, 0.5, dist);
    float alpha = pow(falloff, 1.6) * vOpacity * uOpacityMultiplier;

    gl_FragColor = vec4(vColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Diffuse Galactic Body & Arm Emission
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const DIFFUSE_EMISSION_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aOpacity;
  attribute float aLayer;

  uniform float uPixelRatio;
  uniform float uShowBulge;
  uniform float uShowBar;
  uniform float uShowDisk;
  uniform float uShowClusters;

  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    float layerVisible = 1.0;
    if (aLayer < 0.5) {
      layerVisible = uShowBulge;
    } else if (aLayer < 1.5) {
      layerVisible = uShowBar;
    } else if (aLayer < 2.5) {
      layerVisible = uShowDisk;
    } else {
      layerVisible = uShowClusters * uShowDisk;
    }

    if (layerVisible < 0.5) {
      vColor = vec3(0.0);
      vOpacity = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vColor = aColor;
    vOpacity = aOpacity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = length(mvPosition.xyz);

    float attenuation = 2800.0 / (dist + 800.0);
    gl_PointSize = clamp(aSize * uPixelRatio * attenuation, 2.0, 48.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DIFFUSE_EMISSION_FRAGMENT_SHADER = `
  uniform float uOpacityMultiplier;
  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    if (vOpacity <= 0.0) discard;
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    if (dist > 0.5) discard;

    // Ultra-smooth exponential falloff for silky, seamless nebular continuum
    float falloff = exp(-dist * 5.0);
    float alpha = falloff * vOpacity * uOpacityMultiplier;

    if (alpha < 0.005) discard;

    gl_FragColor = vec4(vColor * alpha, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Galactic Core Glow
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const CORE_GLOW_VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CORE_GLOW_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    vec2 center = vUv - vec2(0.5);
    float dist = length(center) * 2.0;

    if (dist > 1.0) discard;

    float falloff = 1.0 - smoothstep(0.0, 1.0, dist);
    float intensity = pow(falloff, 2.2);

    gl_FragColor = vec4(uColor, 1.0) * (intensity * uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Cluster H II Emission Nebulae
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const CLUSTER_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aOpacity;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vColor = aColor;
    vOpacity = aOpacity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = length(mvPosition.xyz);

    float attenuation = 2200.0 / (dist + 800.0);
    gl_PointSize = clamp(aSize * uPixelRatio * attenuation, 2.0, 68.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CLUSTER_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    if (dist > 0.5) discard;

    float falloff = 1.0 - smoothstep(0.0, 0.5, dist);
    float alpha = pow(falloff, 2.0) * vOpacity;

    gl_FragColor = vec4(vColor * alpha, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Galactic Halo
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const HALO_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aOpacity;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vColor = aColor;
    vOpacity = aOpacity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = length(mvPosition.xyz);

    float attenuation = 1800.0 / (dist + 800.0);
    gl_PointSize = clamp(aSize * uPixelRatio * attenuation, 1.0, 24.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HALO_FRAGMENT_SHADER = `
  uniform float uOpacityMultiplier;
  varying vec3 vColor;
  varying float vOpacity;

  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    if (dist > 0.5) discard;

    // Smooth airy falloff for faint Population II envelope
    float falloff = exp(-dist * 5.2);
    float alpha = falloff * vOpacity * uOpacityMultiplier;

    if (alpha < 0.01) discard;

    gl_FragColor = vec4(vColor * alpha, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Galaxy Star Field (Disk, Bar, Bulge, & Arms)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface GalaxyStarFieldProps {
  galaxy: Galaxy;
  timeRef?: RefObject<number>;
  time?: number;
  orbitalMotionSpeed?: number;
  layers: GalaxyLayerVisibility;
  onStarClick: (index: number) => void;
  starSizeMultiplier?: number;
}

function GalaxyStarField({
  galaxy,
  timeRef,
  time = 0,
  orbitalMotionSpeed = 1.0,
  layers,
  onStarClick,
  starSizeMultiplier = 1.0,
}: GalaxyStarFieldProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const { camera } = useThree();

  // Build star vertex buffer once per galaxy (layer toggles update shader uniforms cleanly without reallocation)
  const { geometry, material } = useMemo(() => {
    const stars = galaxy.stars;
    const count = stars.length;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const luminosities = new Float32Array(count);
    const seeds = new Float32Array(count);
    const layerIds = new Float32Array(count);
    const tmpColor = new THREE.Color();

    const isBarred = galaxy.bar !== undefined;
    const bulgeCount = isBarred ? Math.floor(count * 0.10) : Math.floor(count * 0.15);
    const barCount = isBarred ? Math.floor(count * 0.16) : 0;
    const armCount = isBarred ? Math.floor(count * 0.54) : Math.floor(count * 0.60);

    for (let i = 0; i < count; i++) {
      const star = stars[i];

      // Convert galactic kpc to scene units
      positions[i * 3] = star.x * RENDER_SCALE_KPC;
      positions[i * 3 + 1] = star.y * RENDER_SCALE_KPC;
      positions[i * 3 + 2] = star.z * RENDER_SCALE_KPC;

      const isBulge = i < bulgeCount;
      const isBar = isBarred && i >= bulgeCount && i < bulgeCount + barCount;
      const isArm = i >= bulgeCount + barCount && i < bulgeCount + barCount + armCount;
      const isField = i >= bulgeCount + barCount + armCount;
      const inCluster = star.clusterIndex >= 0;

      layerIds[i] = isBulge ? 0.0 : isBar ? 1.0 : 2.0;

      let r = 1.0;
      let g = 1.0;
      let b = 1.0;
      let baseSize = 1.0;
      let lum = Math.min(6.0, Math.log10(Math.max(star.luminositySolar, 0.01)) + 1.8);

      // Deterministic stochastic factor from star seed
      const starRand = (star.seed % 1000) / 1000.0;

      if (isBulge) {
        // Mature Population II stars: dense warm golden / amber core
        r = 1.0;
        g = 0.82 + starRand * 0.12;
        b = 0.52 + starRand * 0.22;
        baseSize = 1.2 + starRand * 1.0;
        lum += 0.8;
      } else if (isBar) {
        // Triaxial Stellar Bar: mature Population II / intermediate old disk stars
        r = 1.0;
        g = 0.86 + starRand * 0.08;
        b = 0.55 + starRand * 0.18;
        baseSize = 1.15 + starRand * 0.95;
        lum += 0.7;
      } else if (isArm) {
        // Density wave star formation: massive young OB associations define arm ridges
        const isOB = starRand < 0.38 || star.spectralClass === 'O' || star.spectralClass === 'B' || star.spectralClass === 'A';
        if (isOB) {
          r = 0.72 + starRand * 0.12;
          g = 0.84 + starRand * 0.10;
          b = 1.0;
          baseSize = 2.4 + starRand * 1.8;
          lum += 1.6;
        } else {
          r = 1.0;
          g = 0.90 + starRand * 0.08;
          b = 0.76 + starRand * 0.18;
          baseSize = 1.1 + starRand * 0.9;
          lum += 0.5;
        }
      } else if (isField) {
        r = 1.0;
        g = 0.78 + starRand * 0.14;
        b = 0.50 + starRand * 0.20;
        baseSize = 0.75 + starRand * 0.65;
        lum = Math.min(2.2, lum);
      }

      if (inCluster) {
        // Star nurseries pop out as luminous radiant knots
        r = 0.76;
        g = 0.88;
        b = 1.0;
        baseSize = Math.max(baseSize, 2.8 + starRand * 1.6);
        lum += 1.8;
      }

      writeLinearRgbFromSrgb(colors, i, r, g, b, tmpColor);
      sizes[i] = Math.max(0.0, Math.min(5.2, baseSize));
      luminosities[i] = lum;
      seeds[i] = (star.seed % 10000) / 10000.0;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aLuminosity', new THREE.BufferAttribute(luminosities, 1));
    geom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geom.setAttribute('aLayer', new THREE.BufferAttribute(layerIds, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uSizeMul: { value: 1.0 },
        uShowBulge: { value: layers.bulge ? 1.0 : 0.0 },
        uShowBar: { value: layers.bar ? 1.0 : 0.0 },
        uShowDisk: { value: layers.disk ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geom, material: mat };
  }, [galaxy]);

  // Dispose GPU geometry and shader material on galaxy switch or unmount
  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // Update layer visibility uniforms cleanly without buffer reallocation
  useEffect(() => {
    material.uniforms.uShowBulge.value = layers.bulge ? 1.0 : 0.0;
    material.uniforms.uShowBar.value = layers.bar ? 1.0 : 0.0;
    material.uniforms.uShowDisk.value = layers.disk ? 1.0 : 0.0;
  }, [material, layers.bulge, layers.bar, layers.disk]);

  // Update time and size uniforms
  useFrame(() => {
    if (material && material.uniforms) {
      const baseTime = timeRef ? timeRef.current : time;
      material.uniforms.uTime.value = baseTime * orbitalMotionSpeed;
      if (material.uniforms.uSizeMul) {
        material.uniforms.uSizeMul.value = starSizeMultiplier;
      }
    }
  });

  // Set up raycaster threshold for star picking
  raycasterRef.current.params.Points = { threshold: 1.5 };

  // Handle pointer for star selection via manual raycasting
  const handlePointerDown = useCallback((e: any) => {
    if (!pointsRef.current) return;

    const domEvent = e.nativeEvent || e;
    const canvas = (domEvent.target as HTMLCanvasElement) || e.gl?.domElement;
    if (!canvas || !canvas.getBoundingClientRect) return;

    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((domEvent.clientX - rect.left) / rect.width) * 2 - 1,
      -((domEvent.clientY - rect.top) / rect.height) * 2 + 1
    );

    raycasterRef.current.setFromCamera(pointer, camera);
    const intersects = raycasterRef.current.intersectObject(pointsRef.current);

    if (intersects.length > 0 && intersects[0].index !== undefined) {
      e.stopPropagation?.();
      onStarClick(intersects[0].index);
    }
  }, [camera, onStarClick]);

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        if (e.index !== undefined) {
          e.stopPropagation();
          onStarClick(e.index);
        }
      }}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Dark Dust Extinction Lanes (Tracing Spiral Arms & Bar Shocks)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface DustFieldProps {
  galaxy: Galaxy;
  dustCount?: number;
  dustCoverage?: number;
  opacityMultiplier?: number;
}

function DustField({
  galaxy,
  dustCount = 4800,
  dustCoverage = 1.0,
  opacityMultiplier = 1.0,
}: DustFieldProps) {
  const { geometry, material } = useMemo(() => {
    const rng = new SeededRandom(galaxy.seed + 777);
    const armDefs = galaxy.spiralArmDefinitions;
    const armCount = armDefs && armDefs.length > 0 ? armDefs.length : galaxy.spiralArms.armCount;
    const windingFactor = galaxy.spiralArms.windingFactor;
    const galaxyRadius = galaxy.radius;
    const bar = galaxy.bar;

    // Configurable dark dust tracers tracing spiral arm compression and bar shocks
    const actualDustCount = Math.max(1000, Math.min(20000, dustCount));
    const positions = new Float32Array(actualDustCount * 3);
    const colors = new Float32Array(actualDustCount * 3);
    const sizes = new Float32Array(actualDustCount);
    const opacities = new Float32Array(actualDustCount);

    const barDustCount = bar ? Math.floor(actualDustCount * 0.25) : 0;
    const armDustCount = actualDustCount - barDustCount;
    const tmpColor = new THREE.Color();

    // 1. Bar-leading shock dust lanes (curved dust lanes on leading edges of the rotating bar)
    if (bar && barDustCount > 0) {
      const a = bar.length * 0.5;
      const b = bar.width * 0.5;
      const phi = bar.angle;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      for (let i = 0; i < barDustCount; i++) {
        // Parametric position along the bar major axis u in [-a, a]
        const u = rng.range(-a * 0.95, a * 0.95);
        // Leading edge: shock lane offset v on leading side relative to rotation
        const sideSign = u >= 0 ? 1 : -1;
        const v = sideSign * b * 0.42 * dustCoverage + rng.gaussian(0, b * 0.16 * dustCoverage);
        const w = rng.gaussian(0, bar.thickness * 0.18);

        // Rotate into galactic plane coordinates
        const x = u * cosPhi - v * sinPhi;
        const z = u * sinPhi + v * cosPhi;
        const y = w;

        positions[i * 3] = x * RENDER_SCALE_KPC;
        positions[i * 3 + 1] = y * RENDER_SCALE_KPC;
        positions[i * 3 + 2] = z * RENDER_SCALE_KPC;

        // Warm-amber forward scattering on dark dust filaments (converted from sRGB to linear)
        const tone = rng.range(0.08, 0.20);
        writeLinearRgbFromSrgb(colors, i, tone * 2.8, tone * 1.3, tone * 0.6, tmpColor);

        sizes[i] = rng.range(8.0, 18.0) * Math.sqrt(dustCoverage);
        opacities[i] = rng.range(0.40, 0.70);
      }
    }

    // 2. Spiral arm compression dust lanes (situated along the inner concave edges of arms)
    for (let i = 0; i < armDustCount; i++) {
      const idx = barDustCount + i;
      const rFraction = Math.pow(rng.next(), 0.62);
      const rMin = bar ? bar.length * 0.48 : 2.0;
      const r = rMin + rFraction * (galaxyRadius * 0.88 - rMin);

      let theta = 0;
      if (armDefs && armDefs.length > 0) {
        const armIndex = i % armDefs.length;
        const arm = armDefs[armIndex];
        const idealAngle = arm.startAngle + (1.0 / Math.tan(arm.pitchAngleRad)) * Math.log(Math.max(r, 0.1) / Math.max(arm.startRadius, 0.1));
        const armWidthKpc = (arm.startRadius * 0.08 + arm.widthExpansionCoeff * 0.70 * r) * dustCoverage;
        // Shift to inner concave edge of the density wave
        const dustOffset = -armWidthKpc * 0.40 + rng.gaussian(0, armWidthKpc * 0.20);
        theta = idealAngle + dustOffset / Math.max(r, 0.5);
      } else {
        const armIndex = i % armCount;
        const armPhase = galaxy.spiralArms.armOffset + (armIndex * Math.PI * 2) / armCount;
        const idealAngle = windingFactor * Math.log(Math.max(r, 0.1) / 0.5) + armPhase;
        const armWidthKpc = galaxy.spiralArms.armWidth * galaxyRadius * 0.65 * dustCoverage;
        const dustOffset = -armWidthKpc * 0.40 + rng.gaussian(0, armWidthKpc * 0.20);
        theta = idealAngle + dustOffset / Math.max(r, 0.5);
      }

      positions[idx * 3] = r * Math.cos(theta) * RENDER_SCALE_KPC;
      positions[idx * 3 + 1] = rng.gaussian(0, 0.14) * RENDER_SCALE_KPC;
      positions[idx * 3 + 2] = r * Math.sin(theta) * RENDER_SCALE_KPC;

      // Dark soot absorption with subtle warm forward-scattering starlight
      const tone = rng.range(0.06, 0.16);
      writeLinearRgbFromSrgb(colors, idx, tone * 2.6, tone * 1.2, tone * 0.55, tmpColor);

      sizes[idx] = rng.range(7.0, 16.0) * Math.sqrt(dustCoverage);
      opacities[idx] = rng.range(0.35, 0.65);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));

    // Normal blending allows dust to absorb and silhouette background star light
    const mat = new THREE.ShaderMaterial({
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uOpacityMultiplier: { value: opacityMultiplier },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    return { geometry: geom, material: mat };
  }, [galaxy, dustCount, dustCoverage]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    if (material && material.uniforms && material.uniforms.uOpacityMultiplier) {
      material.uniforms.uOpacityMultiplier.value = opacityMultiplier;
    }
  });

  return <points geometry={geometry} material={material} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Stellar Clusters Field (Active Nurseries)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ClusterFieldProps {
  galaxy: Galaxy;
  densityMultiplier?: number;
}

function ClusterField({ galaxy, densityMultiplier = 1.0 }: ClusterFieldProps) {
  const { geometry, material } = useMemo(() => {
    const clusters = galaxy.clusters;
    const particlesPerCluster = Math.max(8, Math.min(96, Math.round(32 * densityMultiplier)));
    const totalCount = clusters.length * particlesPerCluster;

    const positions = new Float32Array(totalCount * 3);
    const colors = new Float32Array(totalCount * 3);
    const sizes = new Float32Array(totalCount);
    const opacities = new Float32Array(totalCount);

    const rng = new SeededRandom(galaxy.seed + 3333);
    const tmpColor = new THREE.Color();

    let idx = 0;
    for (let c = 0; c < clusters.length; c++) {
      const cluster = clusters[c];
      for (let p = 0; p < particlesPerCluster; p++) {
        // Tight scatter inside the cluster radius
        const offsetR = rng.gaussian(0, cluster.radius * 0.38);
        const phi = rng.range(0, Math.PI * 2);
        const theta = rng.range(-Math.PI * 0.4, Math.PI * 0.4);

        positions[idx * 3] = (cluster.x + offsetR * Math.cos(theta) * Math.cos(phi)) * RENDER_SCALE_KPC;
        positions[idx * 3 + 1] = (cluster.y + offsetR * Math.sin(theta)) * RENDER_SCALE_KPC;
        positions[idx * 3 + 2] = (cluster.z + offsetR * Math.cos(theta) * Math.sin(phi)) * RENDER_SCALE_KPC;

        // Ionized hydrogen emission (pink/cyan H II glow) + diamond white OB stars
        if (p < Math.round(10 * (particlesPerCluster / 32))) {
          writeLinearRgbFromSrgb(colors, idx, 1.0, 0.32, 0.62, tmpColor);
          sizes[idx] = rng.range(16.0, 32.0);
          opacities[idx] = 0.24;
        } else if (p < Math.round(14 * (particlesPerCluster / 32))) {
          writeLinearRgbFromSrgb(colors, idx, 0.30, 0.92, 0.95, tmpColor);
          sizes[idx] = rng.range(12.0, 24.0);
          opacities[idx] = 0.28;
        } else {
          writeLinearRgbFromSrgb(colors, idx, 0.72, 0.88, 1.0, tmpColor);
          sizes[idx] = rng.range(4.5, 9.5);
          opacities[idx] = 0.88;
        }
        idx++;
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: CLUSTER_VERTEX_SHADER,
      fragmentShader: CLUSTER_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geom, material: mat };
  }, [galaxy, densityMultiplier]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return <points geometry={geometry} material={material} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Galactic Halo (Population II Stellar Halo — Continuous Radial Profile)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface GalacticHaloProps {
  galaxy: Galaxy;
  opacityMultiplier?: number;
}

function GalacticHalo({ galaxy, opacityMultiplier = 0.35 }: GalacticHaloProps) {
  const { geometry, material } = useMemo(() => {
    const rng = new SeededRandom(galaxy.seed + 9999);
    const haloCount = 3600;

    const positions = new Float32Array(haloCount * 3);
    const colors = new Float32Array(haloCount * 3);
    const sizes = new Float32Array(haloCount);
    const opacities = new Float32Array(haloCount);
    const tmpColor = new THREE.Color();

    const maxHaloR = galaxy.diskStructure?.extendedHaloRadiusKpc ?? galaxy.radius * 1.5;

    for (let i = 0; i < haloCount; i++) {
      // Smooth power-law radial sampling without any hollow shell or ring
      const u = rng.next();
      const r = 2.5 + Math.pow(u, 2.2) * (maxHaloR - 2.5);
      const th = rng.range(0, Math.PI * 2);
      const ph = Math.acos(2 * rng.next() - 1);

      positions[i * 3] = r * Math.sin(ph) * Math.cos(th) * RENDER_SCALE_KPC;
      positions[i * 3 + 1] = r * Math.cos(ph) * 0.68 * RENDER_SCALE_KPC; // Spheroidal flattening
      positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) * RENDER_SCALE_KPC;

      // Ancient Population II stars: faint warm cream / pale amber (converted to linear)
      writeLinearRgbFromSrgb(colors, i, 0.96, 0.88, 0.72, tmpColor);

      // Smooth radial falloff towards halo periphery
      const radialFalloff = 1.0 - (r / maxHaloR) * 0.60;
      sizes[i] = rng.range(1.6, 3.4);
      opacities[i] = rng.range(0.12, 0.30) * radialFalloff;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uOpacityMultiplier: { value: opacityMultiplier },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geom, material: mat };
  }, [galaxy]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    if (material && material.uniforms && material.uniforms.uOpacityMultiplier) {
      material.uniforms.uOpacityMultiplier.value = opacityMultiplier;
    }
  });

  return <points geometry={geometry} material={material} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Diffuse Galactic Body & Spiral Arm Emission
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface DiffuseGalacticEmissionProps {
  galaxy: Galaxy;
  layers: GalaxyLayerVisibility;
  cloudCount?: number;
  cloudCoverage?: number;
  cloudOpacity?: number;
}

function DiffuseGalacticEmission({
  galaxy,
  layers,
  cloudCount = 14000,
  cloudCoverage = 1.0,
  cloudOpacity = 1.0,
}: DiffuseGalacticEmissionProps) {
  // Build emission cloud buffer once per structural config; layer toggles update uniforms cleanly
  const { geometry, material } = useMemo(() => {
    const rng = new SeededRandom(galaxy.seed + 5555);
    const count = Math.max(2000, Math.min(40000, cloudCount));
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const opacities = new Float32Array(count);
    const layerIds = new Float32Array(count);
    const tmpColor = new THREE.Color();

    const galaxyRadius = galaxy.radius;
    const bar = galaxy.bar;
    const armDefs = galaxy.spiralArmDefinitions;
    const armCount = armDefs && armDefs.length > 0 ? armDefs.length : 4;
    const windingFactor = galaxy.spiralArms.windingFactor;

    const bulgeCount = Math.floor(count * 0.15);
    const barCount = bar ? Math.floor(count * 0.20) : 0;
    const armCountPts = Math.floor(count * 0.52);
    const hiiCount = count - bulgeCount - barCount - armCountPts;

    const cosPhi = bar ? Math.cos(bar.angle) : 1;
    const sinPhi = bar ? Math.sin(bar.angle) : 0;

    let idx = 0;

    // 1. Bulge core emission (Warm golden amber, strictly oblate morphology)
    const bulgeRadius = galaxyRadius * galaxy.bulge.radiusFraction;
    const bulgeVScale = galaxy.bulge.verticalScale <= 1.0 ? galaxy.bulge.verticalScale : 0.35;
    for (let i = 0; i < bulgeCount; i++) {
      const u = rng.gaussian(0, bulgeRadius * 0.40 * cloudCoverage);
      const v = rng.gaussian(0, bulgeRadius * 0.40 * cloudCoverage);
      const w = rng.gaussian(0, bulgeRadius * bulgeVScale * 0.38 * cloudCoverage);

      positions[idx * 3] = u * RENDER_SCALE_KPC;
      positions[idx * 3 + 1] = w * RENDER_SCALE_KPC;
      positions[idx * 3 + 2] = v * RENDER_SCALE_KPC;

      layerIds[idx] = 0.0;
      writeLinearRgbFromSrgb(colors, idx, 1.0, 0.78 + rng.next() * 0.10, 0.45 + rng.next() * 0.15, tmpColor);
      sizes[idx] = rng.range(14.0, 28.0) * Math.sqrt(cloudCoverage);
      opacities[idx] = rng.range(0.12, 0.22);
      idx++;
    }

    // 2. Triaxial bar emission (Warm amber / golden mature stars)
    if (bar) {
      const a = bar.length * 0.5;
      const b = bar.width * 0.5;
      for (let i = 0; i < barCount; i++) {
        const u = rng.gaussian(0, a * 0.52 * cloudCoverage);
        const v = rng.gaussian(0, b * 0.40 * cloudCoverage);
        const w = rng.gaussian(0, bar.thickness * 0.28 * cloudCoverage);

        const x = u * cosPhi - v * sinPhi;
        const z = u * sinPhi + v * cosPhi;
        const y = w;

        positions[idx * 3] = x * RENDER_SCALE_KPC;
        positions[idx * 3 + 1] = y * RENDER_SCALE_KPC;
        positions[idx * 3 + 2] = z * RENDER_SCALE_KPC;

        layerIds[idx] = 1.0;
        writeLinearRgbFromSrgb(colors, idx, 1.0, 0.82 + rng.next() * 0.08, 0.52 + rng.next() * 0.18, tmpColor);
        sizes[idx] = rng.range(18.0, 38.0) * Math.sqrt(cloudCoverage);
        opacities[idx] = rng.range(0.10, 0.20);
        idx++;
      }
    }

    // 3. Four Spiral Arm diffuse emission ridges
    const barLen = bar ? bar.length : 12;
    for (let i = 0; i < armCountPts; i++) {
      const armIdx = i % armCount;
      const rFraction = Math.pow(rng.next(), 0.68);
      const rMin = bar ? barLen * 0.48 : 2.5;
      const r = rMin + rFraction * (galaxyRadius * 0.92 - rMin);

      let idealAngle = 0;
      let armWidthKpc = 0;
      if (armDefs && armDefs.length > 0) {
        const arm = armDefs[armIdx % armDefs.length];
        idealAngle = arm.startAngle + (1.0 / Math.tan(arm.pitchAngleRad)) * Math.log(Math.max(r, 0.1) / Math.max(arm.startRadius, 0.1));
        armWidthKpc = (arm.startRadius * 0.08 + arm.widthExpansionCoeff * 0.85 * r) * cloudCoverage;
      } else {
        const armPhase = galaxy.spiralArms.armOffset + (armIdx * Math.PI * 2) / armCount;
        idealAngle = windingFactor * Math.log(Math.max(r, 0.1) / 0.5) + armPhase;
        armWidthKpc = galaxy.spiralArms.armWidth * galaxyRadius * 0.75 * cloudCoverage;
      }

      const scatter = rng.gaussian(0, armWidthKpc);
      const rDisp = rng.gaussian(0, armWidthKpc * 0.20);
      const rActual = Math.max(rMin, r + rDisp);
      const theta = idealAngle + scatter / Math.max(rActual, 1.0);

      positions[idx * 3] = rActual * Math.cos(theta) * RENDER_SCALE_KPC;
      positions[idx * 3 + 1] = rng.gaussian(0, 0.18) * RENDER_SCALE_KPC;
      positions[idx * 3 + 2] = rActual * Math.sin(theta) * RENDER_SCALE_KPC;

      layerIds[idx] = 2.0;
      const radialT = r / galaxyRadius;
      if (radialT < 0.35) {
        writeLinearRgbFromSrgb(colors, idx, 1.0, 0.88, 0.70, tmpColor);
      } else {
        writeLinearRgbFromSrgb(
          colors,
          idx,
          0.65 + (1.0 - radialT) * 0.20,
          0.82 + (1.0 - radialT) * 0.10,
          1.0,
          tmpColor
        );
      }
      sizes[idx] = rng.range(20.0, 46.0) * Math.sqrt(cloudCoverage);
      opacities[idx] = rng.range(0.08, 0.18) * (1.0 - radialT * 0.35);
      idx++;
    }

    // 4. H II Ionized Hydrogen Nurseries along spiral shock fronts
    for (let i = 0; i < hiiCount; i++) {
      const armIdx = i % armCount;
      const rFraction = Math.pow(rng.next(), 0.60);
      const rMin = bar ? barLen * 0.55 : 3.0;
      const r = rMin + rFraction * (galaxyRadius * 0.88 - rMin);

      let idealAngle = 0;
      if (armDefs && armDefs.length > 0) {
        const arm = armDefs[armIdx % armDefs.length];
        idealAngle = arm.startAngle + (1.0 / Math.tan(arm.pitchAngleRad)) * Math.log(Math.max(r, 0.1) / Math.max(arm.startRadius, 0.1));
      } else {
        const armPhase = galaxy.spiralArms.armOffset + (armIdx * Math.PI * 2) / armCount;
        idealAngle = windingFactor * Math.log(Math.max(r, 0.1) / 0.5) + armPhase;
      }

      const armWidthKpc = (galaxy.spiralArms.armWidth * galaxyRadius) * 0.40 * cloudCoverage;
      const rDisp = rng.gaussian(0, armWidthKpc * 0.15);
      const rActual = Math.max(rMin, r + rDisp);
      const theta = idealAngle + rng.gaussian(0, armWidthKpc) / Math.max(rActual, 1.0);

      positions[idx * 3] = rActual * Math.cos(theta) * RENDER_SCALE_KPC;
      positions[idx * 3 + 1] = rng.gaussian(0, 0.14) * RENDER_SCALE_KPC;
      positions[idx * 3 + 2] = rActual * Math.sin(theta) * RENDER_SCALE_KPC;

      layerIds[idx] = 3.0;
      const isCyan = rng.next() < 0.18;
      if (isCyan) {
        writeLinearRgbFromSrgb(colors, idx, 0.35, 0.90, 0.95, tmpColor);
      } else {
        writeLinearRgbFromSrgb(colors, idx, 1.0, 0.38, 0.65, tmpColor);
      }
      sizes[idx] = rng.range(16.0, 34.0) * Math.sqrt(cloudCoverage);
      opacities[idx] = rng.range(0.12, 0.24);
      idx++;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));
    geom.setAttribute('aLayer', new THREE.BufferAttribute(layerIds, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: DIFFUSE_EMISSION_VERTEX_SHADER,
      fragmentShader: DIFFUSE_EMISSION_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uOpacityMultiplier: { value: cloudOpacity },
        uShowBulge: { value: layers.bulge ? 1.0 : 0.0 },
        uShowBar: { value: layers.bar ? 1.0 : 0.0 },
        uShowDisk: { value: layers.disk ? 1.0 : 0.0 },
        uShowClusters: { value: layers.clusters ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geom, material: mat };
  }, [galaxy, cloudCount, cloudCoverage]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useEffect(() => {
    material.uniforms.uShowBulge.value = layers.bulge ? 1.0 : 0.0;
    material.uniforms.uShowBar.value = layers.bar ? 1.0 : 0.0;
    material.uniforms.uShowDisk.value = layers.disk ? 1.0 : 0.0;
    material.uniforms.uShowClusters.value = layers.clusters ? 1.0 : 0.0;
  }, [material, layers.bulge, layers.bar, layers.disk, layers.clusters]);

  useFrame(() => {
    if (material && material.uniforms && material.uniforms.uOpacityMultiplier) {
      material.uniforms.uOpacityMultiplier.value = cloudOpacity;
    }
  });

  return <points geometry={geometry} material={material} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Galactic Core Glow
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface CoreGlowProps {
  galaxy: Galaxy;
}

function GalacticCoreGlow({ galaxy }: CoreGlowProps) {
  const billboardRef = useRef<THREE.Mesh>(null);
  const diskRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();

  const coreRadius = galaxy.radius * galaxy.bulge.radiusFraction * RENDER_SCALE_KPC;
  // Oblate bulge flattening ratio q = c/a ~ 0.35 (matching observational astronomy)
  const qRatio = Math.min(0.45, Math.max(0.25, galaxy.bulge.verticalScale <= 1.0 ? galaxy.bulge.verticalScale : 0.35));

  useFrame(() => {
    if (billboardRef.current) {
      // Look at camera in azimuth, but preserve galactic plane flattening along Y
      const camPos = camera.position;
      const camDistTotal = Math.sqrt(camPos.x * camPos.x + camPos.y * camPos.y + camPos.z * camPos.z);
      const sinElev = camDistTotal > 1e-3 ? Math.abs(camPos.y) / camDistTotal : 1.0;

      // Apparent projected axis ratio: when face-on (sinElev = 1), scale Y is 1.0;
      // when edge-on (sinElev = 0), scale Y is qRatio (~0.35).
      const projectedVerticalScale = Math.sqrt(sinElev * sinElev + qRatio * qRatio * (1 - sinElev * sinElev));

      billboardRef.current.lookAt(camPos);
      billboardRef.current.scale.set(1.0, projectedVerticalScale, 1.0);
    }
  });

  const coreGlowMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: CORE_GLOW_VERTEX_SHADER,
      fragmentShader: CORE_GLOW_FRAGMENT_SHADER,
      uniforms: {
        uColor: { value: new THREE.Color('#ffe8c0') },
        uOpacity: { value: 0.36 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }, []);

  const diskGlowMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: CORE_GLOW_VERTEX_SHADER,
      fragmentShader: CORE_GLOW_FRAGMENT_SHADER,
      uniforms: {
        uColor: { value: new THREE.Color('#ffe0b0') },
        uOpacity: { value: 0.28 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }, []);

  useEffect(() => {
    return () => {
      coreGlowMaterial.dispose();
      diskGlowMaterial.dispose();
    };
  }, [coreGlowMaterial, diskGlowMaterial]);

  return (
    <group>
      {/* 1. In-plane horizontal disk glow strictly in galactic midplane (XZ) */}
      <mesh ref={diskRef} rotation={[-Math.PI / 2, 0, 0]} material={diskGlowMaterial}>
        <planeGeometry args={[coreRadius * 2.2, coreRadius * 2.2]} />
      </mesh>

      {/* 2. Dynamically flattened oblate core glow (axis ratio q ~ 0.35, zero vertical column protrusion) */}
      <mesh ref={billboardRef} material={coreGlowMaterial}>
        <planeGeometry args={[coreRadius * 2.0, coreRadius * 2.0]} />
      </mesh>

      {/* Central nucleus point light */}
      <pointLight
        intensity={1.1}
        distance={coreRadius * 4}
        decay={2}
        color="#ffe4c4"
      />
    </group>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shaders: Relativistic Accretion Disk
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const ACCRETION_VERTEX_SHADER = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aRadius;
  attribute float aInitialAngle;
  attribute float aVerticalOffset;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vDoppler;

  void main() {
    // Relativistic differential rotation: omega ~ 6.5 / pow(r, 1.25)
    float omega = 6.5 / pow(max(aRadius, 1.2), 1.25);
    float angle = aInitialAngle + omega * uTime;

    float x = aRadius * cos(angle);
    float z = aRadius * sin(angle);
    float y = aVerticalOffset * exp(-aRadius * 0.22);

    vec3 localPos = vec3(x, y, z);
    vec4 mvPos = modelViewMatrix * vec4(localPos, 1.0);

    // Tangential direction for Doppler beaming: (-sin(angle), 0, cos(angle))
    vec3 tangent = normalize(vec3(-sin(angle), 0.0, cos(angle)));
    vec3 viewDir = normalize(-mvPos.xyz);
    float dopplerFactor = dot(tangent, viewDir); // -1 (receding) to +1 (approaching)

    // Blue-shift and brighten approaching side, red-shift and dim receding side (linear RGB targets)
    vec3 shiftedColor = aColor;
    if (dopplerFactor > 0.0) {
      shiftedColor = mix(aColor, vec3(0.26, 0.69, 1.0), dopplerFactor * 0.65);
    } else {
      shiftedColor = mix(aColor, vec3(0.89, 0.05, 0.007), -dopplerFactor * 0.55);
    }
    vColor = shiftedColor * (1.0 + dopplerFactor * 0.40);
    vDoppler = dopplerFactor;

    float dist = length(mvPos.xyz);
    float pointSize = aSize * uPixelRatio * (680.0 / max(dist, 1.0));
    gl_PointSize = clamp(pointSize, 1.5, 36.0);

    vAlpha = smoothstep(1200.0, 50.0, dist);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ACCRETION_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vDoppler;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.48, 0.0, d);
    float halo = exp(-d * 6.2) * 0.65;
    float intensity = core + halo;

    float alpha = intensity * vAlpha * 0.92;
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(vColor * intensity, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface AccretionDiskProps {
  timeRef?: RefObject<number>;
  time?: number;
  orbitalMotionSpeed?: number;
}

function AccretionDiskRenderer({
  timeRef,
  time = 0,
  orbitalMotionSpeed = 1.0,
}: AccretionDiskProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const particleCount = 4800;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const radii = new Float32Array(particleCount);
    const initialAngles = new Float32Array(particleCount);
    const verticalOffsets = new Float32Array(particleCount);
    const tmpColor = new THREE.Color();

    const rng = new SeededRandom(7777);

    for (let i = 0; i < particleCount; i++) {
      // Power law radius concentrated near the photon sphere (1.8 to 9.5)
      const u = rng.next();
      const r = 1.8 + Math.pow(u, 0.55) * 7.7;
      const angle = rng.range(0, Math.PI * 2);
      const vert = rng.gaussian(0, 0.06 * r);

      positions[i * 3] = r * Math.cos(angle);
      positions[i * 3 + 1] = vert;
      positions[i * 3 + 2] = r * Math.sin(angle);

      radii[i] = r;
      initialAngles[i] = angle;
      verticalOffsets[i] = vert;

      // Color temperature gradient converted from sRGB to linear
      const rNorm = (r - 1.8) / 7.7;
      if (rNorm < 0.20) {
        writeLinearRgbFromSrgb(colors, i, 1.0, 0.95, 0.85, tmpColor);
        sizes[i] = rng.range(2.0, 3.8);
      } else if (rNorm < 0.55) {
        writeLinearRgbFromSrgb(colors, i, 1.0, 0.62 + rng.range(-0.1, 0.1), 0.18, tmpColor);
        sizes[i] = rng.range(1.6, 3.2);
      } else {
        writeLinearRgbFromSrgb(colors, i, 0.92, 0.28 + rng.range(-0.08, 0.08), 0.08, tmpColor);
        sizes[i] = rng.range(1.2, 2.6);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    geom.setAttribute('aInitialAngle', new THREE.BufferAttribute(initialAngles, 1));
    geom.setAttribute('aVerticalOffset', new THREE.BufferAttribute(verticalOffsets, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_VERTEX_SHADER,
      fragmentShader: ACCRETION_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geom, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    if (material && material.uniforms) {
      const baseTime = timeRef ? timeRef.current : time;
      material.uniforms.uTime.value = baseTime * orbitalMotionSpeed;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Relativistic Radio Jets & Terminal Lobes
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const JET_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const JET_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColorCore;
  uniform vec3 uColorSheath;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    // Distance along jet: vUv.y from 0 (base) to 1 (terminus)
    float longitudinal = vUv.y;
    // Transverse profile around cone
    float edgeFactor = 1.0 - abs(dot(vNormal, normalize(vViewPosition)));

    // Recollimation shock pulses propagating outward
    float shocks = 0.85 + 0.15 * sin(longitudinal * 22.0 - uTime * 3.2);

    // Collimated core brightness vs diffuse sheath
    float coreGlow = pow(edgeFactor, 1.8) * 1.5;
    float distanceFalloff = pow(1.0 - longitudinal * 0.55, 1.2);

    vec3 col = mix(uColorCore, uColorSheath, pow(longitudinal, 0.7));
    float alpha = (coreGlow + 0.25) * shocks * distanceFalloff * uOpacity;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (1.2 + shocks * 0.3), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface RelativisticJetsProps {
  galaxy: Galaxy;
  timeRef?: RefObject<number>;
  time?: number;
  orbitalMotionSpeed?: number;
}

function RelativisticJetsRenderer({
  galaxy,
  timeRef,
  time = 0,
  orbitalMotionSpeed = 1.0,
}: RelativisticJetsProps) {
  const northMatRef = useRef<THREE.ShaderMaterial>(null);
  const southMatRef = useRef<THREE.ShaderMaterial>(null);

  useFrame(() => {
    const t = (timeRef ? timeRef.current : time) * orbitalMotionSpeed;
    if (northMatRef.current) northMatRef.current.uniforms.uTime.value = t;
    if (southMatRef.current) southMatRef.current.uniforms.uTime.value = t;
  });

  const jetShaderUniforms = useMemo(() => ({
    north: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color('#93c5fd') },
      uColorSheath: { value: new THREE.Color('#a855f7') },
      uOpacity: { value: 0.12 },
    },
    south: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color('#93c5fd') },
      uColorSheath: { value: new THREE.Color('#a855f7') },
      uOpacity: { value: 0.12 },
    },
  }), []);

  const nucleus = galaxy.nucleus;
  if (!nucleus) return null;

  const jetLengthKpc = nucleus.jetLengthKpc ?? 52.0;

  // Scene scaling for collimated radio jets: length ~540 scene units
  const jetLengthScene = Math.min(750, Math.max(300, jetLengthKpc * RENDER_SCALE_KPC * 0.35));

  return (
    <group position={[0, 0, 0]}>
      {/* 1. North Relativistic Outflow Stream (+Y) */}
      <group position={[0, jetLengthScene * 0.5, 0]}>
        <mesh>
          <cylinderGeometry args={[2.5, 0.4, jetLengthScene, 24, 8, true]} />
          <shaderMaterial
            ref={northMatRef}
            vertexShader={JET_VERTEX_SHADER}
            fragmentShader={JET_FRAGMENT_SHADER}
            uniforms={jetShaderUniforms.north}
            transparent
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* 2. South Relativistic Outflow Stream (-Y) */}
      <group position={[0, -jetLengthScene * 0.5, 0]} rotation={[Math.PI, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[2.5, 0.4, jetLengthScene, 24, 8, true]} />
          <shaderMaterial
            ref={southMatRef}
            vertexShader={JET_VERTEX_SHADER}
            fragmentShader={JET_FRAGMENT_SHADER}
            uniforms={jetShaderUniforms.south}
            transparent
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Galactic Nucleus / SMBH ANANTARA A*
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface GalacticNucleusProps {
  galaxy: Galaxy;
  isSelected?: boolean;
  onClick?: () => void;
  showAccretion?: boolean;
  timeRef?: RefObject<number>;
  time?: number;
  orbitalMotionSpeed?: number;
}

function GalacticNucleusRenderer({
  galaxy,
  isSelected,
  onClick,
  showAccretion = true,
  timeRef,
  time = 0,
  orbitalMotionSpeed = 1.0,
}: GalacticNucleusProps) {
  const nucleus = galaxy.nucleus;
  const shadowMeshRef = useRef<THREE.Mesh>(null);
  const photonRingRef = useRef<THREE.Mesh>(null);
  const reticleRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (photonRingRef.current) {
      photonRingRef.current.rotation.z = t * 0.15;
    }
    if (reticleRef.current && isSelected) {
      const scale = 1.0 + Math.sin(t * 3.5) * 0.12;
      reticleRef.current.scale.set(scale, scale, scale);
    }
  });

  if (!nucleus) return null;

  // In galactic scene units, the central SMBH shadow and relativistic photon ring
  const shadowRadius = 1.4;
  const photonRingInner = 1.6;
  const photonRingOuter = 4.2;

  return (
    <group position={[0, 0, 0]}>
      {/* 1. Event Horizon Black Shadow Sphere */}
      <mesh
        ref={shadowMeshRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
      >
        <sphereGeometry args={[shadowRadius, 32, 32]} />
        <meshBasicMaterial color="#000000" depthWrite={true} />
      </mesh>

      {/* 2. Relativistic Photon Ring / Accretion Glow in galactic plane */}
      <mesh ref={photonRingRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[photonRingInner, photonRingOuter, 64]} />
        <meshBasicMaterial
          color="#ffb84d"
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* 3. Outer Doppler Beaming / Accretion Haze */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[photonRingOuter * 0.95, photonRingOuter * 2.2, 64]} />
        <meshBasicMaterial
          color="#60a5fa"
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* 4. Optional Scientifically Motivated Rotating Particle Accretion Disk */}
      {showAccretion && (
        <AccretionDiskRenderer
          timeRef={timeRef}
          time={time}
          orbitalMotionSpeed={orbitalMotionSpeed}
        />
      )}

      {/* 5. Clickable Interaction Hit Area */}
      <mesh
        visible={false}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
      >
        <sphereGeometry args={[photonRingOuter * 2.5, 16, 16]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* 6. Selected Reticle */}
      {isSelected && (
        <group ref={reticleRef}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[photonRingOuter * 2.6, photonRingOuter * 2.85, 48]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.9}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[photonRingOuter * 2.9, photonRingOuter * 3.4, 48]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.25}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Selection Indicator
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StarSelectionProps {
  star: GalaxyStar;
}

function StarSelectionIndicator({ star }: StarSelectionProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      const t = state.clock.getElapsedTime();
      const scale = 1 + Math.sin(t * 3) * 0.15;
      meshRef.current.scale.set(scale, scale, scale);
    }
  });

  const pos: [number, number, number] = [
    star.x * RENDER_SCALE_KPC,
    star.y * RENDER_SCALE_KPC,
    star.z * RENDER_SCALE_KPC,
  ];

  return (
    <group position={pos}>
      <mesh ref={meshRef}>
        <ringGeometry args={[0.6, 0.75, 32]} />
        <meshBasicMaterial
          color="#00ffff"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Outer glow ring */}
      <mesh>
        <ringGeometry args={[0.75, 1.2, 32]} />
        <meshBasicMaterial
          color="#00ffff"
          transparent
          opacity={0.15}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Main Galaxy Renderer
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface GalaxyRendererProps {
  galaxy: Galaxy;
  selectedStarIndex: number | null;
  selectedNucleus?: boolean;
  onStarClick: (index: number) => void;
  onNucleusClick?: () => void;
  layers?: GalaxyLayerVisibility;
  settings?: GalaxyObservatorySettings;
  timeRef?: RefObject<number>;
  time?: number;
}

export function GalaxyRenderer({
  galaxy,
  selectedStarIndex,
  selectedNucleus = false,
  onStarClick,
  onNucleusClick,
  layers = DEFAULT_LAYER_VISIBILITY,
  settings = DEFAULT_OBSERVATORY_SETTINGS,
  timeRef,
  time = 0,
}: GalaxyRendererProps) {
  const selectedStar = selectedStarIndex !== null
    ? galaxy.stars[selectedStarIndex] ?? null
    : null;

  const rootRef = useRef<THREE.Group>(null);
  const visualRotationAngle = useRef(0);

  // Rigid-body visual rotation of the galactic disk structure
  useFrame((_, delta) => {
    if (rootRef.current) {
      if (!settings.isPaused) {
        visualRotationAngle.current += delta * settings.visualRotationSpeed * 0.05;
      }
      rootRef.current.rotation.y = visualRotationAngle.current;
    }
  });

  const renderScale = settings.renderScale;

  return (
    <group ref={rootRef} scale={[renderScale, renderScale, renderScale]}>
      {/* 1. Central Bulge Core Glow */}
      {layers.bulge && <GalacticCoreGlow galaxy={galaxy} />}

      {/* 2. Diffuse Galactic Body & Spiral Arm Emission Continuum */}
      <DiffuseGalacticEmission
        galaxy={galaxy}
        layers={layers}
        cloudCount={settings.cloudCount}
        cloudCoverage={settings.cloudCoverage}
        cloudOpacity={settings.cloudOpacity}
      />

      {/* 3. Optional Scientifically Motivated Relativistic Radio Jets & Terminating Lobes */}
      {layers.jets && (
        <RelativisticJetsRenderer
          galaxy={galaxy}
          timeRef={timeRef}
          time={time}
          orbitalMotionSpeed={settings.orbitalMotionSpeed}
        />
      )}

      {/* 4. Galactic Nucleus (ANANTARA A* SMBH) */}
      {layers.nucleus && (
        <GalacticNucleusRenderer
          galaxy={galaxy}
          isSelected={selectedNucleus}
          onClick={onNucleusClick}
          showAccretion={layers.accretion}
          timeRef={timeRef}
          time={time}
          orbitalMotionSpeed={settings.orbitalMotionSpeed}
        />
      )}

      {/* 5. Galactic Halo (Smooth Population II envelope) */}
      {layers.halo && (
        <GalacticHalo
          galaxy={galaxy}
          opacityMultiplier={settings.haloOpacity}
        />
      )}

      {/* 6. Star Clusters (Nurseries & H II Emission) */}
      {layers.clusters && (
        <ClusterField
          galaxy={galaxy}
          densityMultiplier={settings.clusterDensityMultiplier}
        />
      )}

      {/* 7. Dark Dust Extinction Lanes (Silhouettes against bright diffuse disk & bar) */}
      {layers.dust && (
        <DustField
          galaxy={galaxy}
          dustCount={settings.dustCount}
          dustCoverage={settings.dustCoverage}
          opacityMultiplier={settings.dustOpacity}
        />
      )}

      {/* 8. Stellar Field (Individual stars: Disk, Bar, Bulge Stars) */}
      <GalaxyStarField
        galaxy={galaxy}
        timeRef={timeRef}
        time={time}
        orbitalMotionSpeed={settings.orbitalMotionSpeed}
        layers={layers}
        starSizeMultiplier={settings.starSizeMultiplier}
        onStarClick={onStarClick}
      />

      {/* Star Selection indicator */}
      {selectedStar && <StarSelectionIndicator star={selectedStar} />}

      {/* Ambient lighting */}
      <ambientLight intensity={0.03} />
    </group>
  );
}


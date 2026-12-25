/**
 * ASTRAVERSA Ω — Multi-Layer Earth GLSL Shaders
 *
 * Implements physically grounded day/night surface shading, tangent-space normal
 * perturbation via screen-space derivatives, ocean specular response, dynamic solar
 * terminator blending, night-side city lights, synchronized cloud lighting, and
 * Rayleigh limb scattering — unified under Three.js ACESFilmic tone mapping and
 * sRGB output encoding.
 */

export const EARTH_SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const EARTH_SURFACE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uSpecularMap;
  uniform vec3 uSunDirection;
  uniform float uSelected;
  uniform float uNormalScale;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  // Tangent-free cotangent frame (Schüler / Three.js perturbNormalArb)
  vec3 perturbWorldNormal(vec3 worldPos, vec3 surfNorm, vec2 uv, vec3 mapN) {
    vec3 q0 = dFdx(worldPos);
    vec3 q1 = dFdy(worldPos);
    vec2 st0 = dFdx(uv);
    vec2 st1 = dFdy(uv);

    vec3 N = surfNorm;
    vec3 q1perp = cross(q1, N);
    vec3 q0perp = cross(N, q0);

    vec3 T = q1perp * st0.x + q0perp * st1.x;
    vec3 B = q1perp * st0.y + q0perp * st1.y;

    float det = max(dot(T, T), dot(B, B));
    float scale = (det == 0.0) ? 0.0 : inversesqrt(det);
    if (scale == 0.0) return N;

    return normalize(T * (mapN.x * scale) + B * (mapN.y * scale) + N * mapN.z);
  }

  void main() {
    vec3 geomN = normalize(vWorldNormal);
    vec3 L = normalize(uSunDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    vec3 rawNormal = texture2D(uNormalMap, vUv).xyz;
    float oceanMask = texture2D(uSpecularMap, vUv).r;

    // Guard against unready 1x1 black placeholder before async image decode completes
    vec3 N = geomN;
    if (length(rawNormal) > 0.05) {
      vec3 mapN = rawNormal * 2.0 - 1.0;
      // Keep oceans smoother than continental relief for physically realistic glint
      float effectiveScale = uNormalScale * mix(1.0, 0.2, oceanMask);
      mapN.xy *= effectiveScale;
      N = perturbWorldNormal(vWorldPosition, geomN, vUv, mapN);
    }

    // Use smooth geometric normal for macro terminator so terrain never leaks across night limb
    float geomNdotL = dot(geomN, L);
    float NdotL = dot(N, L);

    // Smooth twilight transition across the solar terminator
    float dayWeight = smoothstep(-0.14, 0.14, geomNdotL);
    float nightWeight = 1.0 - dayWeight;

    vec3 dayColor = texture2D(uDayMap, vUv).rgb;
    vec3 nightColor = texture2D(uNightMap, vUv).rgb;

    // Diffuse solar illumination on day side with subtle earthshine floor
    float diffuse = max(NdotL, 0.0);
    vec3 litDay = dayColor * (0.015 + 1.05 * diffuse);

    // Blinn-Phong specular glint on oceans driven by perturbed normal
    vec3 H = normalize(L + V);
    float specAngle = max(dot(N, H), 0.0);
    float specular = pow(specAngle, 48.0) * oceanMask * max(geomNdotL, 0.0) * 0.55;
    litDay += vec3(0.85, 0.92, 1.0) * specular;

    // Warm Rayleigh/Mie twilight scattering band right at the terminator
    float terminatorBand = exp(-pow(geomNdotL * 7.5, 2.0));
    vec3 twilightTint = vec3(0.95, 0.36, 0.12) * terminatorBand * 0.12;

    // Warm golden-amber city lights on the night hemisphere (nightMap is linear after sRGB decode)
    vec3 cityLights = nightColor * vec3(1.15, 0.88, 0.55) * 1.35 * nightWeight;

    vec3 finalColor = litDay * dayWeight + twilightTint + cityLights;

    // Subtle selection highlight rim
    if (uSelected > 0.5) {
      float rim = 1.0 - max(dot(geomN, V), 0.0);
      finalColor += vec3(0.10, 0.55, 0.95) * pow(rim, 3.0) * 0.45;
    }

    gl_FragColor = vec4(finalColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const EARTH_CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const EARTH_CLOUD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uCloudsMap;
  uniform vec3 uSunDirection;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vec4 cloudTex = texture2D(uCloudsMap, vUv);
    float cloudDensity = cloudTex.a * uOpacity;
    if (cloudDensity < 0.005) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDirection);
    float NdotL = dot(N, L);

    // Synchronize cloud terminator identically to the planetary surface
    float dayWeight = smoothstep(-0.14, 0.14, NdotL);
    float diffuse = max(NdotL, 0.0);
    float terminatorBand = exp(-pow(NdotL * 7.5, 2.0));

    // Night clouds drop to 0 emission (no artificial ambient glow on dark side)
    vec3 dayCloud = cloudTex.rgb * (0.015 + 1.05 * diffuse) * dayWeight;
    vec3 twilightCloud = cloudTex.rgb * vec3(0.95, 0.42, 0.16) * terminatorBand * 0.16;

    gl_FragColor = vec4(dayCloud + twilightCloud, clamp(cloudDensity, 0.0, 0.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const EARTH_ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const EARTH_ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uAtmosphereColor;
  uniform float uIntensity;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 L = normalize(uSunDirection);

    // Fresnel limb intensity (strongest near grazing angles)
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

    // Modulate by solar illumination so the night limb fades naturally
    float sunFactor = smoothstep(-0.35, 0.45, dot(N, L));

    float alpha = fresnel * sunFactor * uIntensity;
    gl_FragColor = vec4(uAtmosphereColor, clamp(alpha, 0.0, 0.85));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * ASTRAVERSA Ω — Multi-Layer Earth GLSL Shaders
 *
 * Implements physically grounded day/night surface shading, ocean specular response,
 * dynamic solar terminator blending, night-side city lights, and Rayleigh limb scattering.
 */

export const EARTH_SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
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

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);

    // Perturb normal slightly using tangent-free screen-space derivative or normal map luminance
    vec3 normalSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
    // Subtle relief modulation along surface tangent approximation
    float relief = 1.0 + 0.12 * normalSample.x;

    float NdotL = dot(N, L);

    // Smooth twilight transition across the solar terminator
    float dayWeight = smoothstep(-0.14, 0.14, NdotL);
    float nightWeight = 1.0 - dayWeight;

    vec3 dayColor = texture2D(uDayMap, vUv).rgb;
    vec3 nightColor = texture2D(uNightMap, vUv).rgb;
    float oceanMask = texture2D(uSpecularMap, vUv).r;

    // Diffuse solar illumination on day side
    float diffuse = max(NdotL, 0.0) * relief;
    vec3 litDay = dayColor * (0.04 + 1.05 * diffuse);

    // Blinn-Phong specular glint on oceans
    vec3 H = normalize(L + V);
    float specAngle = max(dot(N, H), 0.0);
    float specular = pow(specAngle, 42.0) * oceanMask * max(NdotL, 0.0) * 0.55;
    litDay += vec3(0.85, 0.92, 1.0) * specular;

    // Warm Rayleigh/Mie twilight scattering band right at the terminator
    float terminatorBand = exp(-pow(NdotL * 7.5, 2.0));
    vec3 twilightTint = vec3(0.95, 0.42, 0.18) * terminatorBand * 0.14;

    // Warm golden-amber city lights on the night hemisphere
    vec3 cityLights = nightColor * vec3(1.15, 0.92, 0.65) * 1.45 * nightWeight;

    vec3 finalColor = litDay * dayWeight + twilightTint + cityLights;

    // Subtle selection highlight rim
    if (uSelected > 0.5) {
      float rim = 1.0 - max(dot(N, V), 0.0);
      finalColor += vec3(0.22, 0.74, 0.97) * pow(rim, 3.0) * 0.45;
    }

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export const EARTH_ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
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
  }
`;

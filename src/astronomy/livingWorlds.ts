/**
 * ASTRAVERSA Ω — Living Worlds: Oceans, Climate, Weather & Biosphere Indicators (Mission 006)
 *
 * Pure scientific simulation module modeling planetary hydrology, simplified atmospheric
 * circulation/weather dynamics, and physically grounded habitability indicators.
 *
 * Strict Epistemic Boundary:
 * - Evaluates physical environmental suitability (MODEL / DERIVED) from authoritative
 *   planetary state (mass, radius, orbital distance, stellar luminosity, T_eff).
 * - NEVER fabricates alien life, fictional organisms, or unverified biosignatures.
 * - Distinguishes confirmed Earth biosphere (OBSERVED) from habitable niches (MODEL).
 *
 * Key Scientific References:
 * - Pierrehumbert, R. T. (2010). "Principles of Planetary Climate", Cambridge Univ. Press.
 * - Cowan, N. B., & Abbot, D. S. (2011). "Water cycling between ocean and mantle", ApJ 735.
 * - Kaspi, Y., & Showman, A. P. (2015). "Atmospheric dynamics of terrestrial exoplanets", ApJ 804.
 * - Kopparapu, R. K. et al. (2013, 2014). "Habitable Zones around Main-Sequence Stars", ApJ 765/787.
 */

import { EARTH_MASS, SECONDS_PER_DAY, STEFAN_BOLTZMANN } from './constants';
import { PlanetType } from './planetary';
import {
  STANDARD_ATMOSPHERE_BAR,
  STANDARD_GRAVITY_EARTH,
  WaterPhaseState,
  WATER_FREEZING_TEMP_K,
  WATER_TRIPLE_POINT_PRESSURE_BAR,
  type PlanetaryEnvironment,
} from './planetaryEnvironment';
import type { PlanetaryGeology } from './planetaryGeology';
import type { SeededRandom } from '../universe/SeededRandom';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Fundamental Physical Constants (SI)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Universal molar gas constant in J/(mol·K) */
export const UNIVERSAL_GAS_CONSTANT = 8.314462618;

/** Planck constant in J·s (exact SI 2019) */
const PLANCK_H = 6.62607015e-34;

/** Speed of light in m/s (exact) */
const LIGHT_C = 299792458.0;

/** Boltzmann constant in J/K (exact SI 2019) */
const BOLTZMANN_K = 1.380649e-23;

/** Earth global mean ocean depth in meters (ETOPO1 / Charette & Smith 2010) */
export const EARTH_MEAN_OCEAN_DEPTH_M = 3688.0;

/** Earth ocean surface area coverage fraction (70.8%) */
export const EARTH_OCEAN_COVERAGE = 0.708;

/**
 * Canonical J2000 sidereal rotation periods in seconds (IAU / NASA Planetary Fact Sheets).
 * Used strictly as OBSERVED reference values for canonical Solar System planets.
 */
export const CANONICAL_ROTATION_PERIODS_SEC: Record<string, number> = {
  mercury: 58.6462 * SECONDS_PER_DAY,
  venus: 243.0226 * SECONDS_PER_DAY, // retrograde magnitude
  earth: 86164.0905,
  mars: 88642.6848,
  jupiter: 35730.0,
  saturn: 38361.6,
  uranus: 62064.0,
  neptune: 57996.0,
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Enumerations & Interfaces
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const HydrologicalState = {
  OCEAN_WORLD: 'OCEAN_WORLD',
  LIQUID_OCEANS: 'LIQUID_OCEANS',
  ARCHIPELAGO_BASINS: 'ARCHIPELAGO_BASINS',
  FROZEN_CRYOSPHERE: 'FROZEN_CRYOSPHERE',
  DESICCATED_ARID: 'DESICCATED_ARID',
  GASEOUS_ENVELOPE: 'GASEOUS_ENVELOPE',
} as const;
export type HydrologicalState = typeof HydrologicalState[keyof typeof HydrologicalState];

export const CirculationRegime = {
  VACUUM_EXOSPHERE: 'VACUUM_EXOSPHERE',
  TIDALLY_SLOW_CIRCULATION: 'TIDALLY_SLOW_CIRCULATION',
  HADLEY_FERREL_CELLS: 'HADLEY_FERREL_CELLS',
  ZONAL_BAND_JETS: 'ZONAL_BAND_JETS',
} as const;
export type CirculationRegime = typeof CirculationRegime[keyof typeof CirculationRegime];

export const PrecipitationRegime = {
  NONE: 'NONE',
  ARID_VIRGA: 'ARID_VIRGA',
  TEMPERATE_PRECIPITATION: 'TEMPERATE_PRECIPITATION',
  INTENSE_CONVECTION: 'INTENSE_CONVECTION',
  CRYOGENIC_SNOW: 'CRYOGENIC_SNOW',
  NON_AQUEOUS_CONDENSATES: 'NON_AQUEOUS_CONDENSATES',
} as const;
export type PrecipitationRegime = typeof PrecipitationRegime[keyof typeof PrecipitationRegime];

export const HabitabilityPotentialClass = {
  UNINHABITABLE_EXTREME: 'UNINHABITABLE_EXTREME',
  MARGINAL_EXTREMOPHILE_ANALOGUE: 'MARGINAL_EXTREMOPHILE_ANALOGUE',
  POTENTIALLY_HABITABLE_ENV: 'POTENTIALLY_HABITABLE_ENV',
  OPTIMAL_TEMPERATE_ANALOGUE: 'OPTIMAL_TEMPERATE_ANALOGUE',
} as const;
export type HabitabilityPotentialClass =
  typeof HabitabilityPotentialClass[keyof typeof HabitabilityPotentialClass];

export const BiosphereEvidenceStatus = {
  CONFIRMED_BIOSPHERE: 'CONFIRMED_BIOSPHERE',
  NO_CONFIRMED_BIOSIGNATURE: 'NO_CONFIRMED_BIOSIGNATURE',
} as const;
export type BiosphereEvidenceStatus =
  typeof BiosphereEvidenceStatus[keyof typeof BiosphereEvidenceStatus];

export interface OceanModelState {
  hydrologicalState: HydrologicalState;
  hasSurfaceLiquidOcean: boolean;
  /** Fraction of planetary surface covered by liquid oceans [0, 1] */
  oceanCoverageFraction: number;
  /** Fraction of planetary surface covered by ice sheets / polar caps [0, 1] */
  cryosphereIceFraction: number;
  /** Estimated global mean ocean depth in meters (0 if no liquid ocean) */
  meanOceanDepthMeters: number;
  /** Normalized water volatile inventory in Earth Ocean equivalents */
  waterInventoryEarthOceans: number;
  /** Mean molecular/saline liquid phase temperature margin below boiling (K) */
  thermalStabilityMarginK: number;
}

export interface ClimateWeatherState {
  /** Atmospheric scale height H = R T / (M g) in meters (0 if vacuum) */
  atmosphericScaleHeightMeters: number;
  /** Equator-to-pole surface temperature difference in Kelvin */
  equatorToPoleGradientK: number;
  /** Characteristic tropospheric wind speed scale in m/s */
  characteristicWindSpeedMps: number;
  /** Planetary Rossby number Ro = U / (2 Ω R_p) */
  rossbyNumber: number;
  /** Dominant global atmospheric circulation regime */
  circulationRegime: CirculationRegime;
  /** Fractional global cloud cover [0, 1] */
  cloudCoverFraction: number;
  /** Dominant atmospheric condensation/precipitation regime */
  precipitationRegime: PrecipitationRegime;
  /** Concise physical climate zone summary */
  climateSummary: string;
}

export interface BiosphereIndicatorsState {
  /** Normalized physical environmental suitability index [0, 1] */
  habitabilityIndex: number;
  thermalScore: number;
  waterScore: number;
  atmosphereScore: number;
  radiationScore: number;
  /** Descriptive physical potential classification */
  potentialClass: HabitabilityPotentialClass;
  /** Strict empirical life evidence status (Earth = CONFIRMED_BIOSPHERE; all others = NO_CONFIRMED_BIOSIGNATURE) */
  evidenceStatus: BiosphereEvidenceStatus;
  /** Boolean flag strictly false unless empirically confirmed */
  isLifeConfirmed: boolean;
  /** Fraction of host star's bolometric emission in Photosynthetically Active Radiation (400–700 nm) */
  photosyntheticParFraction: number;
  /** Qualitative abiotic redox/chemosynthetic energy gradient */
  chemosyntheticPotential: 'NONE' | 'LOW' | 'MODERATE' | 'HIGH';
}

export interface LivingWorldState {
  oceans: OceanModelState;
  climate: ClimateWeatherState;
  biosphere: BiosphereIndicatorsState;
  /** Sidereal rotation period used for Rossby/circulation scaling (seconds) */
  rotationPeriodSeconds: number;
  /** Epistemic classification badge */
  dataClass: 'MODEL' | 'DERIVED' | 'OBSERVED';
}

export interface LivingWorldParams {
  bodyId?: string;
  planetType: PlanetType;
  massKg: number;
  radiusMeters: number;
  environment: PlanetaryEnvironment;
  insolationRelative: number;
  stellarEffectiveTempK: number;
  isStellarRemnant?: boolean;
  geology?: PlanetaryGeology;
  rotationPeriodSeconds?: number;
  waterInventoryEarthOceans?: number;
  rng?: SeededRandom;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Internal Helpers & Physical Sub-Models
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Compute fraction of blackbody stellar flux emitted in the Photosynthetically Active
 * Radiation (PAR) band [400 nm, 700 nm] via numerical midpoint integration of Planck's Law.
 */
export function computePhotosyntheticParFraction(stellarTempK: number): number {
  if (!Number.isFinite(stellarTempK) || stellarTempK <= 0) {
    throw new RangeError(`Stellar temperature must be positive, received ${stellarTempK}`);
  }

  const totalRadiantExitance = STEFAN_BOLTZMANN * Math.pow(stellarTempK, 4);
  if (totalRadiantExitance <= 0) return 0;

  const lambdaMin = 400e-9; // 400 nm
  const lambdaMax = 700e-9; // 700 nm
  const steps = 24;
  const dLambda = (lambdaMax - lambdaMin) / steps;

  let parExitance = 0;
  for (let i = 0; i < steps; i++) {
    const lambda = lambdaMin + (i + 0.5) * dLambda;
    const exponent = (PLANCK_H * LIGHT_C) / (lambda * BOLTZMANN_K * stellarTempK);
    // Avoid exp overflow for very cool stars
    if (exponent < 700) {
      const spectralExitance =
        (2 * Math.PI * PLANCK_H * LIGHT_C * LIGHT_C) /
        (Math.pow(lambda, 5) * (Math.exp(exponent) - 1));
      parExitance += spectralExitance * dLambda;
    }
  }

  return clamp01(parExitance / totalRadiantExitance);
}

/**
 * Estimate normalized volatile water inventory (in Earth Oceans) deterministically.
 */
export function estimateWaterInventory(
  bodyId: string | undefined,
  planetType: PlanetType,
  massKg: number,
  environment: PlanetaryEnvironment,
  rng?: SeededRandom
): number {
  if (planetType !== PlanetType.ROCKY) return 0;

  const normalizedId = bodyId?.toLowerCase() ?? '';
  if (normalizedId === 'earth') return 1.0;
  if (normalizedId === 'mars') return 0.02; // residual polar/subsurface ice inventory
  if (normalizedId === 'venus' || normalizedId === 'mercury') return 0.0001;

  if (!environment.isAtmosphereRetained && environment.surfaceTemperatureK > WATER_FREEZING_TEMP_K) {
    return 0.0;
  }

  const massEarth = massKg / EARTH_MASS;
  if (rng) {
    if (environment.waterPhaseState === WaterPhaseState.LIQUID_STABLE) {
      return rng.range(0.15, 2.8) * Math.min(2.0, Math.max(0.4, Math.sqrt(massEarth)));
    }
    if (environment.waterPhaseState === WaterPhaseState.SOLID_ICE) {
      return rng.range(0.05, 1.5);
    }
    return rng.range(0.0, 0.05);
  }

  if (environment.waterPhaseState === WaterPhaseState.LIQUID_STABLE) {
    return Math.min(2.5, Math.max(0.3, Math.sqrt(massEarth)));
  }
  return environment.waterPhaseState === WaterPhaseState.SOLID_ICE ? 0.25 : 0.01;
}

/**
 * Compute Planetary Oceans & Hydrology model state.
 */
export function computeOceanModel(params: {
  planetType: PlanetType;
  environment: PlanetaryEnvironment;
  geology?: PlanetaryGeology;
  waterInventoryEarthOceans: number;
}): OceanModelState {
  const { planetType, environment, geology, waterInventoryEarthOceans } = params;

  if (planetType === PlanetType.GAS_GIANT || planetType === PlanetType.ICE_GIANT) {
    return {
      hydrologicalState: HydrologicalState.GASEOUS_ENVELOPE,
      hasSurfaceLiquidOcean: false,
      oceanCoverageFraction: 0,
      cryosphereIceFraction: 0,
      meanOceanDepthMeters: 0,
      waterInventoryEarthOceans: 0,
      thermalStabilityMarginK: 0,
    };
  }

  const tSurf = environment.surfaceTemperatureK;
  const g = environment.surfaceGravity;
  const phase = environment.waterPhaseState;

  // Glaciated surface ice coverage taper (simplified Budyko-Sellers cryosphere relation)
  let cryosphereIceFraction = 0;
  if (phase === WaterPhaseState.SOLID_ICE) {
    cryosphereIceFraction = tSurf < 252 ? 1.0 : clamp01((273.15 - tSurf) / 21.15 * 0.4 + 0.6);
  } else if (phase === WaterPhaseState.LIQUID_STABLE) {
    // Polar ice caps shrink smoothly as mean surface temperature exceeds freezing
    cryosphereIceFraction = clamp01((296.0 - tSurf) / 28.0) * 0.24;
  } else if (phase === WaterPhaseState.SUBLIMATING_ICE && tSurf < WATER_FREEZING_TEMP_K) {
    cryosphereIceFraction = 0.08; // polar frost caps (e.g. Mars)
  }

  if (phase !== WaterPhaseState.LIQUID_STABLE || waterInventoryEarthOceans <= 0) {
    const hydrologicalState =
      phase === WaterPhaseState.SOLID_ICE ||
      (phase === WaterPhaseState.SUBLIMATING_ICE && tSurf < WATER_FREEZING_TEMP_K)
        ? HydrologicalState.FROZEN_CRYOSPHERE
        : HydrologicalState.DESICCATED_ARID;

    return {
      hydrologicalState,
      hasSurfaceLiquidOcean: false,
      oceanCoverageFraction: 0,
      cryosphereIceFraction,
      meanOceanDepthMeters: 0,
      waterInventoryEarthOceans,
      thermalStabilityMarginK: 0,
    };
  }

  // Hypsometric liquid ocean coverage grounded in volatile volume, gravity, and basin relief
  const reliefFactor = geology
    ? Math.max(
        0.75,
        Math.min(1.25, 1.0 - (geology.dem.maxElevationMeters - geology.dem.minElevationMeters) / 120000)
      )
    : 1.0;

  const gravityFactor = Math.pow(STANDARD_GRAVITY_EARTH / Math.max(g, 1.0), 0.35);
  const thermalMarginK = Math.max(0, environment.waterBoilingPointK - tSurf);
  const boilingEvapFactor = thermalMarginK < 20.0 ? clamp01(thermalMarginK / 20.0) : 1.0;

  // Calibrated so Earth (V_w = 1.0, g = 9.82, relief = 1.0, T_surf ~ 288 K) -> ~0.708
  const rawCoverage =
    EARTH_OCEAN_COVERAGE *
    Math.pow(waterInventoryEarthOceans, 0.55) *
    gravityFactor *
    reliefFactor *
    boilingEvapFactor;

  const oceanCoverageFraction = clamp01(Math.min(rawCoverage, 1.0 - cryosphereIceFraction * 0.5));
  const hasSurfaceLiquidOcean = oceanCoverageFraction >= 0.01;

  // Cowan & Abbot (2011) self-compacting ocean basin depth scaling
  const meanOceanDepthMeters = hasSurfaceLiquidOcean
    ? Math.min(
        45000,
        EARTH_MEAN_OCEAN_DEPTH_M *
          waterInventoryEarthOceans *
          (STANDARD_GRAVITY_EARTH / Math.max(g, 1.0)) *
          (EARTH_OCEAN_COVERAGE / Math.max(oceanCoverageFraction, 0.12))
      )
    : 0;

  let hydrologicalState: HydrologicalState = HydrologicalState.LIQUID_OCEANS;
  if (!hasSurfaceLiquidOcean) {
    hydrologicalState = HydrologicalState.DESICCATED_ARID;
  } else if (oceanCoverageFraction >= 0.95) {
    hydrologicalState = HydrologicalState.OCEAN_WORLD;
  } else if (oceanCoverageFraction < 0.25) {
    hydrologicalState = HydrologicalState.ARCHIPELAGO_BASINS;
  }

  return {
    hydrologicalState,
    hasSurfaceLiquidOcean,
    oceanCoverageFraction,
    cryosphereIceFraction,
    meanOceanDepthMeters,
    waterInventoryEarthOceans,
    thermalStabilityMarginK: thermalMarginK,
  };
}

/**
 * Compute simplified climate & atmospheric circulation / weather dynamics.
 */
export function computeClimateWeatherModel(params: {
  planetType: PlanetType;
  radiusMeters: number;
  environment: PlanetaryEnvironment;
  oceans: OceanModelState;
  rotationPeriodSeconds: number;
}): ClimateWeatherState {
  const { planetType, radiusMeters, environment, oceans, rotationPeriodSeconds } = params;
  const pSurf = environment.surfacePressureBar;
  const tSurf = environment.surfaceTemperatureK;
  const g = environment.surfaceGravity;

  // Airless vacuum world
  if (
    planetType === PlanetType.ROCKY &&
    (pSurf <= 0 || !environment.isAtmosphereRetained)
  ) {
    return {
      atmosphericScaleHeightMeters: 0,
      equatorToPoleGradientK: Math.max(10, tSurf * 0.45),
      characteristicWindSpeedMps: 0,
      rossbyNumber: 0,
      circulationRegime: CirculationRegime.VACUUM_EXOSPHERE,
      cloudCoverFraction: 0,
      precipitationRegime: PrecipitationRegime.NONE,
      climateSummary: 'Vacuum surface — radiative equilibrium without atmospheric circulation',
    };
  }

  // Select representative mean molar mass (kg/mol) by planetary atmospheric class
  let molarMassKgPerMol = 0.02897; // Earth-like N2/O2
  if (planetType === PlanetType.GAS_GIANT || planetType === PlanetType.ICE_GIANT) {
    molarMassKgPerMol = 0.0023; // H2/He envelope
  } else if (pSurf < 0.1 || pSurf > 5.0 || tSurf > 373.15) {
    molarMassKgPerMol = 0.04401; // CO2-dominated thin or dense runaway atmosphere
  }

  // Atmospheric scale height H = R * T / (M * g)
  const scaleHeightMeters =
    (UNIVERSAL_GAS_CONSTANT * Math.max(tSurf, 1.0)) / (molarMassKgPerMol * Math.max(g, 0.1));

  // Equatorial-to-pole temperature gradient reduced by atmospheric mass and ocean thermal inertia
  const radiativeContrast = Math.max(5, tSurf * 0.34);
  const advectionDamping =
    1.0 +
    1.35 * Math.pow(Math.max(pSurf / STANDARD_ATMOSPHERE_BAR, 0), 0.55) +
    0.65 * oceans.oceanCoverageFraction;
  const equatorToPoleGradientK = radiativeContrast / advectionDamping;

  // Baroclinic / thermal wind scale U ~ sqrt(R_spec * ΔT * efficiency)
  const rSpec = UNIVERSAL_GAS_CONSTANT / molarMassKgPerMol;
  const characteristicWindSpeedMps = Math.min(
    220,
    Math.sqrt(rSpec * equatorToPoleGradientK * 0.045)
  );

  // Planetary Rossby number Ro = U / (2 * Ω * R_p)
  const safeRotSec = Math.max(Math.abs(rotationPeriodSeconds), 3600);
  const omega = (2.0 * Math.PI) / safeRotSec;
  const rossbyNumber = characteristicWindSpeedMps / (2.0 * omega * Math.max(radiusMeters, 1e5));

  let circulationRegime: CirculationRegime;
  if (rossbyNumber > 0.6) {
    circulationRegime = CirculationRegime.TIDALLY_SLOW_CIRCULATION;
  } else if (rossbyNumber >= 0.012) {
    circulationRegime = CirculationRegime.HADLEY_FERREL_CELLS;
  } else {
    circulationRegime = CirculationRegime.ZONAL_BAND_JETS;
  }

  // Cloud fraction & precipitation regime
  let cloudCoverFraction = 0;
  let precipitationRegime: PrecipitationRegime = PrecipitationRegime.NONE;
  let climateSummary = 'Temperate baroclinic circulation';

  if (planetType === PlanetType.GAS_GIANT || planetType === PlanetType.ICE_GIANT) {
    cloudCoverFraction = 0.96;
    precipitationRegime = PrecipitationRegime.NON_AQUEOUS_CONDENSATES;
    climateSummary = 'Deep banded zonal jets with ammonia/methane cloud decks';
  } else if (tSurf > environment.waterBoilingPointK || pSurf > 10.0) {
    cloudCoverFraction = 0.88;
    precipitationRegime = PrecipitationRegime.NON_AQUEOUS_CONDENSATES;
    climateSummary = 'Super-rotating dense thermal blanket with condensable hazes';
  } else if (oceans.hasSurfaceLiquidOcean) {
    // Hydrological cycle scales with ocean coverage and Clausius-Clapeyron moisture capacity
    const moistureBoost = clamp01((tSurf - WATER_FREEZING_TEMP_K) / 45.0);
    cloudCoverFraction = clamp01(0.24 + 0.56 * oceans.oceanCoverageFraction * (0.65 + 0.35 * moistureBoost));
    precipitationRegime =
      tSurf >= 303.15
        ? PrecipitationRegime.INTENSE_CONVECTION
        : PrecipitationRegime.TEMPERATE_PRECIPITATION;
    climateSummary =
      circulationRegime === CirculationRegime.HADLEY_FERREL_CELLS
        ? 'Active hydrological cycle with Hadley–Ferrel storm tracks'
        : 'Slow-rotator moist convection driven by substellar heating';
  } else if (pSurf >= WATER_TRIPLE_POINT_PRESSURE_BAR && tSurf < WATER_FREEZING_TEMP_K) {
    cloudCoverFraction = clamp01(0.12 + 0.2 * oceans.cryosphereIceFraction);
    precipitationRegime = PrecipitationRegime.CRYOGENIC_SNOW;
    climateSummary = 'Cold tropospheric circulation with solid ice precipitation';
  } else {
    cloudCoverFraction = clamp01(0.08 * Math.min(1, pSurf));
    precipitationRegime = PrecipitationRegime.ARID_VIRGA;
    climateSummary = 'Tenuous arid atmosphere with dust-driven thermal tides';
  }

  return {
    atmosphericScaleHeightMeters: scaleHeightMeters,
    equatorToPoleGradientK,
    characteristicWindSpeedMps,
    rossbyNumber,
    circulationRegime,
    cloudCoverFraction,
    precipitationRegime,
    climateSummary,
  };
}

/**
 * Evaluate transparent physical habitability and non-speculative biosphere indicators.
 */
export function computeBiosphereIndicators(params: {
  bodyId?: string;
  planetType: PlanetType;
  environment: PlanetaryEnvironment;
  oceans: OceanModelState;
  insolationRelative: number;
  stellarEffectiveTempK: number;
  isStellarRemnant?: boolean;
}): BiosphereIndicatorsState {
  const {
    bodyId,
    planetType,
    environment,
    oceans,
    insolationRelative,
    stellarEffectiveTempK,
    isStellarRemnant = false,
  } = params;

  const photosyntheticParFraction = computePhotosyntheticParFraction(stellarEffectiveTempK);
  const isCanonicalEarth = bodyId?.toLowerCase() === 'earth';

  if (planetType !== PlanetType.ROCKY) {
    return {
      habitabilityIndex: 0,
      thermalScore: 0,
      waterScore: 0,
      atmosphereScore: 0,
      radiationScore: 0,
      potentialClass: HabitabilityPotentialClass.UNINHABITABLE_EXTREME,
      evidenceStatus: BiosphereEvidenceStatus.NO_CONFIRMED_BIOSIGNATURE,
      isLifeConfirmed: false,
      photosyntheticParFraction,
      chemosyntheticPotential: 'NONE',
    };
  }

  const tSurf = environment.surfaceTemperatureK;
  const pSurf = environment.surfacePressureBar;

  // 1. Thermal score: peak [273.15, 315 K], extremophile taper to [245, 395 K]
  let thermalScore = 0;
  if (tSurf >= 273.15 && tSurf <= 315.0) {
    thermalScore = 1.0;
  } else if (tSurf > 315.0 && tSurf < 395.0) {
    thermalScore = clamp01(1.0 - (tSurf - 315.0) / 80.0);
  } else if (tSurf >= 245.0 && tSurf < 273.15) {
    thermalScore = clamp01((tSurf - 245.0) / 28.15) * 0.45;
  }

  // 2. Water score: liquid ocean stability vs glaciated ice potential
  let waterScore = 0;
  if (oceans.hasSurfaceLiquidOcean) {
    waterScore = 0.45 + 0.55 * clamp01(oceans.oceanCoverageFraction / 0.25);
  } else if (environment.waterPhaseState === WaterPhaseState.SOLID_ICE) {
    waterScore = 0.2; // potential subsurface melt niche
  }

  // 3. Atmosphere score: retained volatiles in moderate pressure window
  let atmosphereScore = 0;
  if (environment.isAtmosphereRetained && pSurf >= WATER_TRIPLE_POINT_PRESSURE_BAR) {
    if (pSurf >= 0.05 && pSurf <= 10.0) {
      atmosphereScore = 1.0;
    } else if (pSurf < 0.05) {
      atmosphereScore = 0.3 + 0.7 * clamp01(pSurf / 0.05);
    } else {
      atmosphereScore = clamp01(1.0 - (pSurf - 10.0) / 70.0);
    }
  }

  // 4. Radiation & stellar stability score
  let radiationScore = 0;
  if (!isStellarRemnant && insolationRelative > 0) {
    if (insolationRelative >= 0.25 && insolationRelative <= 1.8) {
      radiationScore = 1.0;
    } else if (insolationRelative < 0.25) {
      radiationScore = clamp01(insolationRelative / 0.25);
    } else {
      radiationScore = clamp01(1.8 / insolationRelative);
    }
  } else if (isStellarRemnant) {
    radiationScore = 0.1; // compact remnant UV/X-ray/tidal instability penalty
  }

  // Weighted composite index anchored by physical necessity of water & thermal range
  const rawScore =
    0.32 * thermalScore +
    0.32 * waterScore +
    0.20 * atmosphereScore +
    0.16 * radiationScore;
  const viabilityGate = waterScore === 0 && thermalScore < 0.15 ? 0.25 : 1.0;
  const habitabilityIndex = clamp01(rawScore * viabilityGate);

  let potentialClass: HabitabilityPotentialClass;
  if (habitabilityIndex >= 0.8) {
    potentialClass = HabitabilityPotentialClass.OPTIMAL_TEMPERATE_ANALOGUE;
  } else if (habitabilityIndex >= 0.55) {
    potentialClass = HabitabilityPotentialClass.POTENTIALLY_HABITABLE_ENV;
  } else if (habitabilityIndex >= 0.25) {
    potentialClass = HabitabilityPotentialClass.MARGINAL_EXTREMOPHILE_ANALOGUE;
  } else {
    potentialClass = HabitabilityPotentialClass.UNINHABITABLE_EXTREME;
  }

  let chemosyntheticPotential: 'NONE' | 'LOW' | 'MODERATE' | 'HIGH' = 'NONE';
  if (oceans.hasSurfaceLiquidOcean && pSurf >= 0.05) {
    chemosyntheticPotential = 'HIGH';
  } else if (environment.waterPhaseState === WaterPhaseState.SOLID_ICE) {
    chemosyntheticPotential = 'MODERATE';
  } else if (environment.isAtmosphereRetained && pSurf > 0) {
    chemosyntheticPotential = 'LOW';
  }

  return {
    habitabilityIndex,
    thermalScore,
    waterScore,
    atmosphereScore,
    radiationScore,
    potentialClass,
    evidenceStatus: isCanonicalEarth
      ? BiosphereEvidenceStatus.CONFIRMED_BIOSPHERE
      : BiosphereEvidenceStatus.NO_CONFIRMED_BIOSIGNATURE,
    isLifeConfirmed: isCanonicalEarth,
    photosyntheticParFraction,
    chemosyntheticPotential,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Unified Living World Pipeline
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Evaluate complete Mission 006 Living World state (Oceans, Climate/Weather,
 * and Biosphere Indicators) from authoritative planetary & stellar state.
 */
export function computeLivingWorldState(params: LivingWorldParams): LivingWorldState {
  const {
    bodyId,
    planetType,
    massKg,
    radiusMeters,
    environment,
    insolationRelative,
    stellarEffectiveTempK,
    isStellarRemnant = false,
    geology,
    rng,
  } = params;

  if (!Number.isFinite(massKg) || massKg <= 0) {
    throw new RangeError(`Planetary mass must be positive, received ${massKg}`);
  }
  if (!Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    throw new RangeError(`Planetary radius must be positive, received ${radiusMeters}`);
  }

  const normalizedId = bodyId?.toLowerCase() ?? '';
  const rotationPeriodSeconds =
    params.rotationPeriodSeconds ??
    CANONICAL_ROTATION_PERIODS_SEC[normalizedId] ??
    86400.0; // Default Earth-day baseline when unmeasured

  const waterInventoryEarthOceans =
    params.waterInventoryEarthOceans ??
    estimateWaterInventory(bodyId, planetType, massKg, environment, rng);

  const oceans = computeOceanModel({
    planetType,
    environment,
    geology,
    waterInventoryEarthOceans,
  });

  const climate = computeClimateWeatherModel({
    planetType,
    radiusMeters,
    environment,
    oceans,
    rotationPeriodSeconds,
  });

  const biosphere = computeBiosphereIndicators({
    bodyId,
    planetType,
    environment,
    oceans,
    insolationRelative,
    stellarEffectiveTempK,
    isStellarRemnant,
  });

  return {
    oceans,
    climate,
    biosphere,
    rotationPeriodSeconds,
    dataClass: normalizedId === 'earth' ? 'OBSERVED' : 'MODEL',
  };
}

export const LIVING_WORLDS_METADATA = {
  assumptions: [
    'Ocean coverage uses Cowan & Abbot (2011) self-compacting basin depth scaling coupled with Mission 005A Clausius-Clapeyron liquid stability and optional DEM relief.',
    'Climate dynamics compute ideal-gas atmospheric scale height H = RT/(Mg), pressure/ocean-damped equator-to-pole temperature gradients, and Rossby number circulation regimes.',
    'Photosynthetic Active Radiation (PAR 400–700 nm) fraction is integrated directly from Planck blackbody radiation at the host star effective temperature.',
    'Rotation periods use IAU/NASA J2000 observed values for canonical Solar System planets and a 24 h baseline for unmeasured/procedural worlds.',
  ],
  limitations: [
    'Does not perform 3D general circulation fluid dynamics (GCM), oceanic thermohaline currents, or explicit plate-tectonic carbon-silicate weathering feedback.',
    'Environmental suitability index (habitabilityIndex) quantifies physical niche plausibility only and NEVER implies confirmed life or biosignatures outside Earth.',
  ],
} as const;

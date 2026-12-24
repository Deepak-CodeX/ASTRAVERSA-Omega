/**
 * ASTRAVERSA Ω — Genesis of Life: Prebiotic Chemistry & Abiogenesis Model (Mission 007)
 *
 * Exploratory computational model assessing prebiotic environmental prerequisites,
 * curated prebiotic chemistry scenarios, primitive amphiphile compartment formation,
 * and non-chronological emergence-stage plausibility.
 *
 * Strict Epistemic Guardrails:
 * - Computational exploratory model — does NOT claim abiogenesis is solved.
 * - NEVER fabricates molecular concentrations, reaction yields, alien organisms,
 *   biosignatures, or numerical probabilities of life.
 * - Earth (`id === 'earth'`) remains the sole CONFIRMED_BIOSPHERE (`OBSERVED`).
 * - Prebiotic pathways remain `MODEL` / `HYPOTHETICAL` even on Earth.
 * - Never advances biological stages automatically merely with elapsed simulation time.
 */

import { EARTH_MASS } from './constants';
import { PlanetType } from './planetary';
import { WaterPhaseState, type PlanetaryEnvironment } from './planetaryEnvironment';
import type { PlanetaryGeology } from './planetaryGeology';
import type { LivingWorldState } from './livingWorlds';
import type { SeededRandom } from '../universe/SeededRandom';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Curated Scientific References
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface AbiogenesisReference {
  id: string;
  authors: string;
  year: number;
  title: string;
  urlOrDoi: string;
  supportedAssumption: string;
  applicabilityLimit: string;
}

export const ABIOGENESIS_REFERENCES: readonly AbiogenesisReference[] = [
  {
    id: 'miller-1953',
    authors: 'Miller, S. L.',
    year: 1953,
    title: 'A Production of Amino Acids Under Possible Primitive Earth Conditions',
    urlOrDoi: 'https://doi.org/10.1126/science.117.3046.528',
    supportedAssumption:
      'Abiotic amino acid synthesis can occur via electric spark discharge in reducing CH4/NH3/H2/H2O mixtures.',
    applicabilityLimit:
      'Does not generalize to oxidized or volatile-depleted atmospheres; yields depend strongly on redox state.',
  },
  {
    id: 'powner-2009',
    authors: 'Powner, M. W., Gerland, B., & Sutherland, J. D.',
    year: 2009,
    title: 'Synthesis of activated pyrimidine ribonucleotides in prebiotically plausible conditions',
    urlOrDoi: 'https://doi.org/10.1038/nature08013',
    supportedAssumption:
      'Phosphate-buffered wet/UV-irradiated cyanamide-glycolaldehyde chemistry offers a route to activated pyrimidine ribonucleotides.',
    applicabilityLimit:
      'Does not establish a complete self-replicating RNA world, purine synthesis parity, or inevitable cellular emergence.',
  },
  {
    id: 'nasa-astrobiology',
    authors: 'NASA Astrobiology Program',
    year: 2024,
    title: 'NASA Astrobiology Research Context & Origin-of-Life Framework',
    urlOrDoi: 'https://astrobiology.nasa.gov/research/',
    supportedAssumption:
      'Distinguishes prebiotic environmental habitability and chemical building-block potential from verified biosignatures.',
    applicabilityLimit:
      'Habitable or prebiotically plausible conditions do not constitute proof of past or present life.',
  },
] as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Enumerations & Interfaces
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const AbiogenesisStage = {
  INCOMPATIBLE_ENVIRONMENT: 'INCOMPATIBLE_ENVIRONMENT',
  PREBIOTIC_ENVIRONMENT: 'PREBIOTIC_ENVIRONMENT',
  ORGANIC_PRECURSOR_CHEMISTRY: 'ORGANIC_PRECURSOR_CHEMISTRY',
  MOLECULAR_ASSEMBLY: 'MOLECULAR_ASSEMBLY',
  COMPARTMENT_FORMATION: 'COMPARTMENT_FORMATION',
  PROTOCELL_CANDIDATE: 'PROTOCELL_CANDIDATE',
  REPLICATION_CANDIDATE: 'REPLICATION_CANDIDATE',
} as const;
export type AbiogenesisStage = typeof AbiogenesisStage[keyof typeof AbiogenesisStage];

export const PrebioticScenarioId = {
  MILLER_SPARK_DISCHARGE: 'MILLER_SPARK_DISCHARGE',
  SUBAERIAL_WET_DRY_RIBONUCLEOTIDE: 'SUBAERIAL_WET_DRY_RIBONUCLEOTIDE',
  HYDROTHERMAL_VENT_GRADIENT: 'HYDROTHERMAL_VENT_GRADIENT',
} as const;
export type PrebioticScenarioId = typeof PrebioticScenarioId[keyof typeof PrebioticScenarioId];

export type EpistemicClass = 'OBSERVED' | 'DERIVED' | 'MODEL' | 'HYPOTHETICAL';

export interface GeochemicalGradients {
  hydrothermalRedox: boolean;
  atmosphericElectricalDischarge: boolean;
  uvPhotochemistry: boolean;
  tidalWetDryCycling: boolean;
}

export interface PrebioticEnvironmentAssessment {
  hasStableLiquidWater: boolean;
  temperatureCompatibility:
    | 'OPTIMAL'
    | 'EXTREMOPHILE_THERMAL'
    | 'SUBFREEZING_BRINE'
    | 'INCOMPATIBLE';
  redoxRegime:
    | 'REDUCING_VOLATILE_RICH'
    | 'NEUTRAL_N2_CO2'
    | 'OXIDIZED_OR_HYPERTHERMIC'
    | 'TRACE_EXOSPHERE'
    | 'NOT_APPLICABLE';
  radiationStress: 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME';
  energyGradients: GeochemicalGradients;
  chnopsAvailability: {
    carbon: 'SCENARIO_ASSUMED' | 'UNLIKELY';
    hydrogen: 'SCENARIO_ASSUMED' | 'UNLIKELY';
    nitrogen: 'SCENARIO_ASSUMED' | 'UNLIKELY';
    oxygen: 'SCENARIO_ASSUMED' | 'UNLIKELY';
    phosphorus: 'SILICATE_CRUST_INFERRED' | 'UNAVAILABLE';
    sulfur: 'GEOCHEMICAL_INFERRED' | 'UNAVAILABLE';
  };
  /** In-situ chemical concentrations remain explicitly null unless empirically measured */
  measuredConcentrationsPpm: null;
}

export interface PrebioticChemistryScenarioResult {
  scenarioId: PrebioticScenarioId;
  scenarioName: string;
  referenceId: string;
  environmentCompatible: boolean;
  precursorSynthesisPlausible: boolean;
  polymerizationPlausible: boolean;
  limitingFactors: string[];
  assumptions: string[];
}

export interface CompartmentProtocellModel {
  vesicleFeasibility: 'PLAUSIBLE' | 'MARGINAL' | 'UNLIKELY';
  compartmentMechanism: string;
  amphiphileTemperatureStable: boolean;
  hasConcentrationMechanism: boolean;
  /** Always false: a physical compartment is NOT a living organism */
  isLivingOrganism: false;
  uncertaintyNote: string;
}

export interface AbiogenesisAssessment {
  epistemicClass: EpistemicClass;
  confirmedBiosphereStatus: 'CONFIRMED_BIOSPHERE' | 'NO_CONFIRMED_BIOSPHERE';
  environment: PrebioticEnvironmentAssessment;
  selectedScenario: PrebioticChemistryScenarioResult;
  allScenarios: PrebioticChemistryScenarioResult[];
  compartmentModel: CompartmentProtocellModel;
  highestModelStage: AbiogenesisStage;
  prerequisitesMet: string[];
  modelLimitations: string[];
}

export interface AbiogenesisParams {
  bodyId?: string;
  planetType: PlanetType;
  massKg: number;
  radiusMeters: number;
  environment: PlanetaryEnvironment;
  livingWorld: LivingWorldState;
  insolationRelative: number;
  stellarEffectiveTempK: number;
  isStellarRemnant?: boolean;
  geology?: PlanetaryGeology;
  preferredScenarioId?: PrebioticScenarioId;
  rng?: SeededRandom;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Component A — Prebiotic Environment Assessment
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function assessPrebioticEnvironment(params: AbiogenesisParams): PrebioticEnvironmentAssessment {
  const {
    bodyId,
    planetType,
    massKg,
    environment,
    livingWorld,
    insolationRelative,
    stellarEffectiveTempK,
    isStellarRemnant = false,
  } = params;

  const tSurf = environment.surfaceTemperatureK;
  const pSurf = environment.surfacePressureBar;
  const hasStableLiquidWater =
    planetType === PlanetType.ROCKY &&
    livingWorld.oceans.hasSurfaceLiquidOcean &&
    environment.waterPhaseState === WaterPhaseState.LIQUID_STABLE;

  let temperatureCompatibility: PrebioticEnvironmentAssessment['temperatureCompatibility'] = 'INCOMPATIBLE';
  if (planetType === PlanetType.ROCKY) {
    if (tSurf >= 273.15 && tSurf <= 360.0 && hasStableLiquidWater) {
      temperatureCompatibility = 'OPTIMAL';
    } else if (tSurf > 360.0 && tSurf <= 395.0 && hasStableLiquidWater) {
      temperatureCompatibility = 'EXTREMOPHILE_THERMAL';
    } else if (tSurf >= 245.0 && tSurf < 273.15 && pSurf >= 0.006117) {
      temperatureCompatibility = 'SUBFREEZING_BRINE';
    }
  }

  let redoxRegime: PrebioticEnvironmentAssessment['redoxRegime'] = 'NOT_APPLICABLE';
  if (planetType === PlanetType.ROCKY) {
    if (!environment.isAtmosphereRetained || pSurf < 0.01) {
      redoxRegime = 'TRACE_EXOSPHERE';
    } else if (bodyId?.toLowerCase() === 'earth' || pSurf > 15.0 || tSurf > 395.0) {
      redoxRegime = 'OXIDIZED_OR_HYPERTHERMIC';
    } else if (pSurf >= 1.5 && massKg >= 0.8 * EARTH_MASS) {
      redoxRegime = 'REDUCING_VOLATILE_RICH';
    } else {
      redoxRegime = 'NEUTRAL_N2_CO2';
    }
  }

  let radiationStress: PrebioticEnvironmentAssessment['radiationStress'] = 'MODERATE';
  if (isStellarRemnant || insolationRelative > 6.0) {
    radiationStress = 'EXTREME';
  } else if (pSurf < 0.05 || insolationRelative > 2.2) {
    radiationStress = 'HIGH';
  } else if (insolationRelative >= 0.25 && insolationRelative <= 1.8 && pSurf >= 0.1) {
    radiationStress = 'LOW';
  }

  const oceanFrac = livingWorld.oceans.oceanCoverageFraction;
  const energyGradients: GeochemicalGradients = {
    hydrothermalRedox:
      planetType === PlanetType.ROCKY &&
      hasStableLiquidWater &&
      massKg >= 0.15 * EARTH_MASS,
    atmosphericElectricalDischarge:
      planetType === PlanetType.ROCKY &&
      pSurf >= 0.05 &&
      livingWorld.climate.cloudCoverFraction >= 0.15,
    uvPhotochemistry:
      planetType === PlanetType.ROCKY &&
      stellarEffectiveTempK >= 3600 &&
      insolationRelative >= 0.05 &&
      livingWorld.climate.cloudCoverFraction < 0.96,
    // Wet-dry cycling requires BOTH surface liquid water AND exposed non-submerged landmass
    tidalWetDryCycling:
      planetType === PlanetType.ROCKY &&
      hasStableLiquidWater &&
      oceanFrac > 0.01 &&
      oceanFrac < 0.95,
  };

  const rockyVolatile = planetType === PlanetType.ROCKY && (pSurf >= 0.006 || hasStableLiquidWater);
  const silicateCrust = planetType === PlanetType.ROCKY;

  return {
    hasStableLiquidWater,
    temperatureCompatibility,
    redoxRegime,
    radiationStress,
    energyGradients,
    chnopsAvailability: {
      carbon: rockyVolatile ? 'SCENARIO_ASSUMED' : 'UNLIKELY',
      hydrogen: hasStableLiquidWater || rockyVolatile ? 'SCENARIO_ASSUMED' : 'UNLIKELY',
      nitrogen: pSurf >= 0.05 && silicateCrust ? 'SCENARIO_ASSUMED' : 'UNLIKELY',
      oxygen: hasStableLiquidWater || rockyVolatile ? 'SCENARIO_ASSUMED' : 'UNLIKELY',
      phosphorus: silicateCrust && hasStableLiquidWater ? 'SILICATE_CRUST_INFERRED' : 'UNAVAILABLE',
      sulfur: silicateCrust ? 'GEOCHEMICAL_INFERRED' : 'UNAVAILABLE',
    },
    measuredConcentrationsPpm: null,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Component B — Prebiotic Chemistry Scenarios
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function evaluatePrebioticScenarios(
  envAssessment: PrebioticEnvironmentAssessment,
  environment: PlanetaryEnvironment
): PrebioticChemistryScenarioResult[] {
  const {
    hasStableLiquidWater,
    temperatureCompatibility,
    redoxRegime,
    energyGradients,
    chnopsAvailability,
    radiationStress,
  } = envAssessment;
  const pSurf = environment.surfacePressureBar;

  // 1. Miller (1953) Spark-Discharge Scenario
  const millerLimits: string[] = [];
  if (!hasStableLiquidWater) millerLimits.push('Requires condensed liquid water solvent');
  if (!energyGradients.atmosphericElectricalDischarge) {
    millerLimits.push('Insufficient convective cloud cover or pressure (< 0.05 bar) for spark discharge');
  }
  if (redoxRegime === 'OXIDIZED_OR_HYPERTHERMIC') {
    millerLimits.push('Oxidized/hyperthermic atmosphere suppresses Miller-type reducing yields');
  }
  if (temperatureCompatibility === 'INCOMPATIBLE') {
    millerLimits.push('Surface temperature outside aqueous precursor stability window');
  }

  const millerCompatible =
    hasStableLiquidWater &&
    energyGradients.atmosphericElectricalDischarge &&
    temperatureCompatibility !== 'INCOMPATIBLE';
  const millerPrecursors = millerCompatible && redoxRegime !== 'OXIDIZED_OR_HYPERTHERMIC';

  const millerResult: PrebioticChemistryScenarioResult = {
    scenarioId: PrebioticScenarioId.MILLER_SPARK_DISCHARGE,
    scenarioName: 'Atmospheric Spark-Discharge Synthesis (Miller-Urey Analogue)',
    referenceId: 'miller-1953',
    environmentCompatible: millerCompatible,
    precursorSynthesisPlausible: millerPrecursors,
    polymerizationPlausible: millerPrecursors && energyGradients.tidalWetDryCycling,
    limitingFactors: millerLimits,
    assumptions: [
      'Assumes reducing-to-neutral CH4/NH3/H2/CO atmospheric gas mixtures (concentrations unmeasured).',
      'Amino acid formation does not imply peptide polymerization or genetic replication.',
    ],
  };

  // 2. Powner, Gerland & Sutherland (2009) Wet-Dry / UV Pyrimidine Ribonucleotide Scenario
  const wetDryLimits: string[] = [];
  if (!hasStableLiquidWater) wetDryLimits.push('Requires surface liquid water');
  if (!energyGradients.tidalWetDryCycling) {
    wetDryLimits.push('Requires exposed continental shorelines (< 95% ocean cover) for wet-dry cycling');
  }
  if (!energyGradients.uvPhotochemistry) {
    wetDryLimits.push('Insufficient stellar UV flux or opaque cloud deck blocks photochemistry');
  }
  if (chnopsAvailability.phosphorus === 'UNAVAILABLE' || chnopsAvailability.nitrogen === 'UNLIKELY') {
    wetDryLimits.push('Inferred nitrogen or phosphate buffer availability insufficient');
  }
  if (radiationStress === 'EXTREME') {
    wetDryLimits.push('Extreme stellar radiation causes rapid photolytic degradation');
  }

  const wetDryCompatible =
    hasStableLiquidWater &&
    energyGradients.tidalWetDryCycling &&
    energyGradients.uvPhotochemistry &&
    radiationStress !== 'EXTREME';
  const wetDryPolymerization =
    wetDryCompatible &&
    temperatureCompatibility === 'OPTIMAL' &&
    chnopsAvailability.phosphorus === 'SILICATE_CRUST_INFERRED';

  const wetDryResult: PrebioticChemistryScenarioResult = {
    scenarioId: PrebioticScenarioId.SUBAERIAL_WET_DRY_RIBONUCLEOTIDE,
    scenarioName: 'Subaerial Wet-Dry & Phosphate-Buffered Ribonucleotide Route',
    referenceId: 'powner-2009',
    environmentCompatible: wetDryCompatible,
    precursorSynthesisPlausible: wetDryCompatible,
    polymerizationPlausible: wetDryPolymerization,
    limitingFactors: wetDryLimits,
    assumptions: [
      'Requires aqueous-to-dry shoreline cycling and dissolved inorganic phosphate buffering.',
      'Yields activated pyrimidine ribonucleotides only; complete RNA polymerization remains unconfirmed.',
    ],
  };

  // 3. Subsurface Hydrothermal Vent Gradient Scenario
  const ventLimits: string[] = [];
  if (!hasStableLiquidWater) ventLimits.push('Requires stable liquid ocean solvent');
  if (!energyGradients.hydrothermalRedox) {
    ventLimits.push('Requires rocky planetary interior mass >= 0.15 M⊕ and seafloor water');
  }
  if (pSurf < 0.006117) {
    ventLimits.push('Pressure below water triple point destabilizes liquid water column');
  }

  const ventCompatible = hasStableLiquidWater && energyGradients.hydrothermalRedox;
  const ventPolymerization =
    ventCompatible &&
    (temperatureCompatibility === 'OPTIMAL' || temperatureCompatibility === 'EXTREMOPHILE_THERMAL');

  const ventResult: PrebioticChemistryScenarioResult = {
    scenarioId: PrebioticScenarioId.HYDROTHERMAL_VENT_GRADIENT,
    scenarioName: 'Seafloor Hydrothermal Redox & Mineral-Catalyzed Gradient',
    referenceId: 'nasa-astrobiology',
    environmentCompatible: ventCompatible,
    precursorSynthesisPlausible: ventCompatible,
    polymerizationPlausible: ventPolymerization,
    limitingFactors: ventLimits,
    assumptions: [
      'Operates beneath liquid ocean column, independent of exposed land or UV irradiation.',
      'Relies on inferred serpentinization/iron-sulfide mineral catalysis without measured vent flux.',
    ],
  };

  return [wetDryResult, ventResult, millerResult];
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Component C — Compartment & Protocell Model
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function evaluateCompartmentModel(
  envAssessment: PrebioticEnvironmentAssessment,
  environment: PlanetaryEnvironment,
  scenarios: PrebioticChemistryScenarioResult[]
): CompartmentProtocellModel {
  const tSurf = environment.surfaceTemperatureK;
  const amphiphileTemperatureStable =
    envAssessment.hasStableLiquidWater && tSurf >= 273.15 && tSurf <= 355.0;
  const hasConcentrationMechanism =
    envAssessment.energyGradients.tidalWetDryCycling || envAssessment.energyGradients.hydrothermalRedox;
  const anyAssembly = scenarios.some((s) => s.polymerizationPlausible);

  let vesicleFeasibility: CompartmentProtocellModel['vesicleFeasibility'] = 'UNLIKELY';
  if (amphiphileTemperatureStable && hasConcentrationMechanism && anyAssembly) {
    vesicleFeasibility = 'PLAUSIBLE';
  } else if (envAssessment.hasStableLiquidWater && hasConcentrationMechanism) {
    vesicleFeasibility = 'MARGINAL';
  }

  const compartmentMechanism = envAssessment.energyGradients.tidalWetDryCycling
    ? 'Wet-dry lipid/amphiphile bilayer dehydration–rehydration encapsulation'
    : envAssessment.energyGradients.hydrothermalRedox
    ? 'Thermal-convective mineral pore amphiphile vesicle assembly'
    : 'None — insufficient solvent or concentration gradient';

  return {
    vesicleFeasibility,
    compartmentMechanism,
    amphiphileTemperatureStable,
    hasConcentrationMechanism,
    isLivingOrganism: false,
    uncertaintyNote:
      'High divalent-cation salinity (e.g. Mg²⁺/Ca²⁺ in open oceans) can destabilize simple fatty-acid bilayers; compartment formation is NOT life.',
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Component D — Unified Exploratory Assessment
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function computeAbiogenesisAssessment(params: AbiogenesisParams): AbiogenesisAssessment {
  const {
    bodyId,
    planetType,
    massKg,
    radiusMeters,
    environment,
    preferredScenarioId,
    rng,
  } = params;

  if (!Number.isFinite(massKg) || massKg <= 0) {
    throw new RangeError(`Planetary mass must be positive, received ${massKg}`);
  }
  if (!Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    throw new RangeError(`Planetary radius must be positive, received ${radiusMeters}`);
  }
  if (!Number.isFinite(environment.surfaceTemperatureK) || environment.surfaceTemperatureK < 0) {
    throw new RangeError(
      `Surface temperature must be non-negative, received ${environment.surfaceTemperatureK}`
    );
  }

  const envAssessment = assessPrebioticEnvironment(params);
  const allScenarios = evaluatePrebioticScenarios(envAssessment, environment);

  // Select primary scenario deterministically
  let selectedScenario: PrebioticChemistryScenarioResult;
  if (preferredScenarioId) {
    selectedScenario =
      allScenarios.find((s) => s.scenarioId === preferredScenarioId) ?? allScenarios[0];
  } else {
    const compatible = allScenarios.filter((s) => s.environmentCompatible);
    if (compatible.length > 0 && rng) {
      selectedScenario = compatible[Math.floor(rng.next() * compatible.length) % compatible.length];
    } else if (compatible.length > 0) {
      selectedScenario = compatible[0];
    } else {
      selectedScenario = allScenarios[0];
    }
  }

  const compartmentModel = evaluateCompartmentModel(envAssessment, environment, allScenarios);

  // Determine highest exploratory model stage from static/evolved physical & chemical constraints ONLY
  // (Never advances automatically based on elapsed time alone)
  const prerequisitesMet: string[] = [];
  let highestModelStage: AbiogenesisStage = AbiogenesisStage.INCOMPATIBLE_ENVIRONMENT;

  if (planetType === PlanetType.ROCKY && envAssessment.hasStableLiquidWater) {
    prerequisitesMet.push('Stable liquid water solvent');
    highestModelStage = AbiogenesisStage.PREBIOTIC_ENVIRONMENT;

    if (
      envAssessment.temperatureCompatibility !== 'INCOMPATIBLE' &&
      selectedScenario.precursorSynthesisPlausible
    ) {
      prerequisitesMet.push('Precursor synthesis energy & chemical scenario compatible');
      highestModelStage = AbiogenesisStage.ORGANIC_PRECURSOR_CHEMISTRY;

      if (selectedScenario.polymerizationPlausible) {
        prerequisitesMet.push('Polymerization concentration pathway available');
        highestModelStage = AbiogenesisStage.MOLECULAR_ASSEMBLY;

        if (compartmentModel.vesicleFeasibility !== 'UNLIKELY') {
          prerequisitesMet.push('Amphiphile compartment concentration conditions present');
          highestModelStage = AbiogenesisStage.COMPARTMENT_FORMATION;

          if (
            compartmentModel.vesicleFeasibility === 'PLAUSIBLE' &&
            envAssessment.radiationStress !== 'EXTREME'
          ) {
            prerequisitesMet.push('Exploratory protocell-candidate boundary conditions');
            highestModelStage = AbiogenesisStage.PROTOCELL_CANDIDATE;

            // Replication-candidate exploration remains strictly hypothetical unless all CHNOPS + low radiation + optimal regime align
            if (
              envAssessment.temperatureCompatibility === 'OPTIMAL' &&
              envAssessment.radiationStress === 'LOW' &&
              envAssessment.chnopsAvailability.phosphorus === 'SILICATE_CRUST_INFERRED' &&
              envAssessment.chnopsAvailability.nitrogen === 'SCENARIO_ASSUMED'
            ) {
              prerequisitesMet.push('Theoretical template-replication boundary hypothesis');
              highestModelStage = AbiogenesisStage.REPLICATION_CANDIDATE;
            }
          }
        }
      }
    }
  }

  const isCanonicalEarth = bodyId?.toLowerCase() === 'earth';

  return {
    epistemicClass: isCanonicalEarth ? 'MODEL' : 'HYPOTHETICAL',
    confirmedBiosphereStatus: isCanonicalEarth
      ? 'CONFIRMED_BIOSPHERE'
      : 'NO_CONFIRMED_BIOSPHERE',
    environment: envAssessment,
    selectedScenario,
    allScenarios,
    compartmentModel,
    highestModelStage,
    prerequisitesMet,
    modelLimitations: [
      'Exploratory prebiotic stages are non-chronological scenario classifications, NOT proof or probability of life.',
      'Chemical feedstock concentrations and reaction yields are unmeasured (null) and represented by scenario constraints only.',
      'Protocell compartment feasibility models physical amphiphile stability only; abiotic-to-biotic transition remains an open scientific problem.',
    ],
  };
}

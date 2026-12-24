/**
 * ASTRAVERSA Ω — Genesis of Life Tests (Mission 007)
 *
 * Verifies:
 * 1. Deterministic prebiotic chemistry and scenario output for identical inputs
 * 2. Physical & geochemical constraints (liquid water, shorelines, UV, redox, radiation)
 * 3. Compartment/protocell boundary feasibility (never equated to a living organism)
 * 4. Epistemic integrity (Earth confirmed biosphere vs unconfirmed analogues, null concentrations)
 * 5. Non-chronological safeguard (simulation time progression alone never advances life stages)
 * 6. Invalid input guards & SimulationEngine / SolarSystemGenerator authoritative integration
 */

import { describe, it, expect } from 'vitest';
import {
  ABIOGENESIS_REFERENCES,
  AbiogenesisStage,
  PrebioticScenarioId,
  computeAbiogenesisAssessment,
} from '../src/astronomy/abiogenesis';
import { computePlanetaryEnvironment } from '../src/astronomy/planetaryEnvironment';
import { computeLivingWorldState } from '../src/astronomy/livingWorlds';
import { PlanetType } from '../src/astronomy/planetary';
import {
  AU,
  EARTH_MASS,
  EARTH_RADIUS,
  JUPITER_MASS,
  JUPITER_RADIUS,
  SOLAR_LUMINOSITY,
  SOLAR_TEMPERATURE,
} from '../src/astronomy/constants';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createCanonicalSolarSystem } from '../src/universe/data/canonicalSolarSystem';
import { generateSolarSystem } from '../src/universe/SolarSystemGenerator';
import { computeStellarEvolution } from '../src/astronomy/stellarEvolution';

function buildWorldInputs(opts: {
  bodyId?: string;
  planetType?: PlanetType;
  massKg?: number;
  radiusMeters?: number;
  distanceAU?: number;
  albedo?: number;
  pressureBar?: number;
  waterInventoryEarthOceans?: number;
  insolationRelative?: number;
  stellarTempK?: number;
  isStellarRemnant?: boolean;
}) {
  const planetType = opts.planetType ?? PlanetType.ROCKY;
  const massKg = opts.massKg ?? EARTH_MASS;
  const radiusMeters = opts.radiusMeters ?? EARTH_RADIUS;
  const distanceAU = opts.distanceAU ?? 1.0;
  const albedo = opts.albedo ?? 0.306;
  const insolationRelative = opts.insolationRelative ?? 1.0 / (distanceAU * distanceAU);
  const stellarTempK = opts.stellarTempK ?? SOLAR_TEMPERATURE;

  const environment = computePlanetaryEnvironment({
    planetType,
    massKg,
    radiusMeters,
    luminosityWatts: SOLAR_LUMINOSITY,
    orbitalDistanceMeters: distanceAU * AU,
    albedo,
    surfacePressureBar: opts.pressureBar,
  });

  const livingWorld = computeLivingWorldState({
    bodyId: opts.bodyId,
    planetType,
    massKg,
    radiusMeters,
    environment,
    insolationRelative,
    stellarEffectiveTempK: stellarTempK,
    isStellarRemnant: opts.isStellarRemnant,
    waterInventoryEarthOceans: opts.waterInventoryEarthOceans,
  });

  return {
    bodyId: opts.bodyId,
    planetType,
    massKg,
    radiusMeters,
    environment,
    livingWorld,
    insolationRelative,
    stellarEffectiveTempK: stellarTempK,
    isStellarRemnant: opts.isStellarRemnant,
  };
}

describe('Mission 007 — Genesis of Life (Prebiotic Chemistry & Protocell Model)', () => {
  it('produces deterministic output for identical inputs across runs', () => {
    const inputs = buildWorldInputs({ bodyId: 'exo-temperate-1', pressureBar: 1.0 });
    const a = computeAbiogenesisAssessment({
      ...inputs,
      preferredScenarioId: PrebioticScenarioId.SUBAERIAL_WET_DRY_RIBONUCLEOTIDE,
    });
    const b = computeAbiogenesisAssessment({
      ...inputs,
      preferredScenarioId: PrebioticScenarioId.SUBAERIAL_WET_DRY_RIBONUCLEOTIDE,
    });

    expect(a).toEqual(b);
  });

  it('distinguishes scenario constraints between shoreline world and global Ocean World', () => {
    // 1. Subaerial world with continents + oceans (~70% water) supports wet-dry ribonucleotide route
    const shorelineInputs = buildWorldInputs({
      bodyId: 'shoreline-world',
      pressureBar: 1.0,
      waterInventoryEarthOceans: 1.0,
    });
    const wetDryOnShoreline = computeAbiogenesisAssessment({
      ...shorelineInputs,
      preferredScenarioId: PrebioticScenarioId.SUBAERIAL_WET_DRY_RIBONUCLEOTIDE,
    });
    expect(wetDryOnShoreline.environment.energyGradients.tidalWetDryCycling).toBe(true);
    expect(wetDryOnShoreline.selectedScenario.environmentCompatible).toBe(true);

    // 2. Pelagic ocean world (>95% global water, no exposed shorelines) blocks subaerial wet-dry cycling
    //    while still permitting deep-sea hydrothermal vent scenario
    const pelagicInputs = buildWorldInputs({
      bodyId: 'ocean-world',
      pressureBar: 2.0,
      waterInventoryEarthOceans: 4.5,
    });
    const wetDryOnPelagic = computeAbiogenesisAssessment({
      ...pelagicInputs,
      preferredScenarioId: PrebioticScenarioId.SUBAERIAL_WET_DRY_RIBONUCLEOTIDE,
    });
    const ventOnPelagic = computeAbiogenesisAssessment({
      ...pelagicInputs,
      preferredScenarioId: PrebioticScenarioId.HYDROTHERMAL_VENT_GRADIENT,
    });

    expect(pelagicInputs.livingWorld.oceans.oceanCoverageFraction).toBeGreaterThanOrEqual(0.95);
    expect(wetDryOnPelagic.selectedScenario.environmentCompatible).toBe(false);
    expect(wetDryOnPelagic.selectedScenario.limitingFactors.length).toBeGreaterThan(0);
    expect(ventOnPelagic.selectedScenario.environmentCompatible).toBe(true);
  });

  it('respects Miller (1953) reducing-atmosphere applicability limits', () => {
    const reducingEarlyWorld = buildWorldInputs({
      bodyId: 'early-volatile-world',
      massKg: 1.1 * EARTH_MASS,
      pressureBar: 2.2,
      waterInventoryEarthOceans: 1.0,
    });
    const millerReducing = computeAbiogenesisAssessment({
      ...reducingEarlyWorld,
      preferredScenarioId: PrebioticScenarioId.MILLER_SPARK_DISCHARGE,
    });

    const oxidizedWorld = buildWorldInputs({
      bodyId: 'earth',
      pressureBar: 1.01325,
    });
    const millerOxidized = computeAbiogenesisAssessment({
      ...oxidizedWorld,
      preferredScenarioId: PrebioticScenarioId.MILLER_SPARK_DISCHARGE,
    });

    expect(millerReducing.selectedScenario.precursorSynthesisPlausible).toBe(true);
    expect(millerOxidized.selectedScenario.precursorSynthesisPlausible).toBe(false);
  });

  it('blocks water-dependent pathways when stable liquid water is absent', () => {
    const marsLike = buildWorldInputs({
      bodyId: 'mars',
      massKg: 6.4171e23,
      radiusMeters: 3.3895e6,
      distanceAU: 1.523679,
      albedo: 0.25,
      pressureBar: 0.006,
    });
    const dryAssessment = computeAbiogenesisAssessment(marsLike);

    expect(dryAssessment.environment.hasStableLiquidWater).toBe(false);
    expect(dryAssessment.highestModelStage).toBe(AbiogenesisStage.INCOMPATIBLE_ENVIRONMENT);
    expect(dryAssessment.compartmentModel.vesicleFeasibility).toBe('UNLIKELY');

    const gasGiant = buildWorldInputs({
      bodyId: 'jupiter',
      planetType: PlanetType.GAS_GIANT,
      massKg: JUPITER_MASS,
      radiusMeters: JUPITER_RADIUS,
      distanceAU: 5.2,
      albedo: 0.5,
    });
    expect(computeAbiogenesisAssessment(gasGiant).highestModelStage).toBe(
      AbiogenesisStage.INCOMPATIBLE_ENVIRONMENT
    );
  });

  it('keeps unavailable chemical measurements explicitly null and compartments non-living', () => {
    const temperate = buildWorldInputs({ bodyId: 'planet-test-1', pressureBar: 1.2 });
    const assessment = computeAbiogenesisAssessment(temperate);

    expect(assessment.environment.measuredConcentrationsPpm).toBeNull();
    expect(assessment.compartmentModel.isLivingOrganism).toBe(false);
  });

  it('enforces epistemic separation: Earth confirmed vs exoplanet analogues unconfirmed', () => {
    const earthInputs = buildWorldInputs({ bodyId: 'earth', pressureBar: 1.01325 });
    const earthResult = computeAbiogenesisAssessment(earthInputs);

    const twinInputs = buildWorldInputs({ bodyId: 'planet-42-3', pressureBar: 1.01325 });
    const twinResult = computeAbiogenesisAssessment(twinInputs);

    expect(earthResult.confirmedBiosphereStatus).toBe('CONFIRMED_BIOSPHERE');
    expect(earthResult.epistemicClass).toBe('MODEL'); // Prebiotic origin models stay MODEL

    expect(twinResult.confirmedBiosphereStatus).toBe('NO_CONFIRMED_BIOSPHERE');
    expect(twinResult.epistemicClass).toBe('HYPOTHETICAL');
  });

  it('rejects invalid physical inputs with RangeError', () => {
    const base = buildWorldInputs({ bodyId: 'valid-world', pressureBar: 1.0 });

    expect(() => computeAbiogenesisAssessment({ ...base, massKg: 0 })).toThrow(RangeError);
    expect(() => computeAbiogenesisAssessment({ ...base, radiusMeters: -100 })).toThrow(RangeError);
  });

  it('includes curated primary scientific citations (Miller 1953, Powner et al. 2009, NASA)', () => {
    const ids = ABIOGENESIS_REFERENCES.map((r) => r.id);
    expect(ids).toContain('miller-1953');
    expect(ids).toContain('powner-2009');
    expect(ids).toContain('nasa-astrobiology');
    expect(ABIOGENESIS_REFERENCES.find((r) => r.id === 'miller-1953')?.urlOrDoi).toContain(
      '10.1126/science.117.3046.528'
    );
    expect(ABIOGENESIS_REFERENCES.find((r) => r.id === 'powner-2009')?.urlOrDoi).toContain(
      '10.1038/nature08013'
    );
  });

  it('does not advance stages merely with elapsed simulation time, but responds when stellar evolution alters oceans', () => {
    const system = createCanonicalSolarSystem();
    const sun = system.bodies.find((b) => b.id === 'sun')!;
    sun.starProperties!.evolution = computeStellarEvolution({
      initialMassSolar: 1.0,
      ageYears: 4.6e9,
    });

    const engine = new SimulationEngine();
    engine.initialize(system.bodies);
    engine.start(1000);

    const earth = engine.bodies.find((b) => b.id === 'earth')!;
    const mars = engine.bodies.find((b) => b.id === 'mars')!;

    const marsInitialStage = mars.planetProperties?.abiogenesis?.highestModelStage;
    expect(marsInitialStage).toBe(AbiogenesisStage.INCOMPATIBLE_ENVIRONMENT);
    expect(earth.planetProperties?.abiogenesis?.confirmedBiosphereStatus).toBe('CONFIRMED_BIOSPHERE');
    expect(mars.planetProperties?.abiogenesis?.confirmedBiosphereStatus).toBe(
      'NO_CONFIRMED_BIOSPHERE'
    );

    // Step wall clock forward: mere passage of orbital time must NOT fabricate higher abiogenesis stages on Mars
    for (let i = 0; i < 10; i++) {
      engine.update(100);
    }
    expect(mars.planetProperties?.abiogenesis?.highestModelStage).toBe(marsInitialStage);

    // Advancing Sol to Red Giant phase (~12.2 Gyr) physically boils oceans away -> prebiotic state updates dynamically
    engine.setStarAge(sun, 1.22e10);
    expect(earth.planetProperties?.abiogenesis?.highestModelStage).toBe(
      AbiogenesisStage.INCOMPATIBLE_ENVIRONMENT
    );
  });

  it('preserves deterministic AbiogenesisAssessment across seeded SolarSystemGenerator runs', () => {
    const s1 = generateSolarSystem(42);
    const s2 = generateSolarSystem(42);

    expect(s1.planets.length).toBe(s2.planets.length);
    for (let i = 0; i < s1.planets.length; i++) {
      expect(s1.planets[i].planetProperties?.abiogenesis).toEqual(
        s2.planets[i].planetProperties?.abiogenesis
      );
    }
  });
});

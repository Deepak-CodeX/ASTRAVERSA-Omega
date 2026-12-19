/**
 * ASTRAVERSA Ω — Living Worlds Tests (Mission 006)
 *
 * Verifies:
 * 1. Planetary Oceans & Hydrology (Clausius-Clapeyron gating, Cowan & Abbot depth scaling)
 * 2. Climate & Weather Dynamics (Ideal gas scale height, Rossby number circulation regimes, PAR fraction)
 * 3. Habitability vs Confirmed Biosphere epistemic separation
 * 4. SimulationEngine & Stellar Evolution dynamic coupling (oceans boil off during RGB phase)
 * 5. Deterministic SolarSystemGenerator reproduction & input validation
 */

import { describe, it, expect } from 'vitest';
import {
  BiosphereEvidenceStatus,
  CirculationRegime,
  HabitabilityPotentialClass,
  HydrologicalState,
  PrecipitationRegime,
  computeLivingWorldState,
  computePhotosyntheticParFraction,
} from '../src/astronomy/livingWorlds';
import { computePlanetaryEnvironment } from '../src/astronomy/planetaryEnvironment';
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

describe('Mission 006 — Living Worlds (Oceans, Climate & Biosphere Indicators)', () => {
  describe('Oceans & Planetary Hydrology', () => {
    it('models Earth reference liquid oceans (~70.8% coverage, ~3,688 m depth)', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: AU,
        albedo: 0.306,
        surfacePressureBar: 1.01325,
      });

      const lw = computeLivingWorldState({
        bodyId: 'earth',
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        environment: env,
        insolationRelative: 1.0,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.oceans.hasSurfaceLiquidOcean).toBe(true);
      expect(lw.oceans.hydrologicalState).toBe(HydrologicalState.LIQUID_OCEANS);
      expect(lw.oceans.oceanCoverageFraction).toBeCloseTo(0.708, 1);
      expect(lw.oceans.meanOceanDepthMeters).toBeCloseTo(3688, -2);
    });

    it('classifies low-pressure cold Mars as FROZEN_CRYOSPHERE with zero surface ocean', () => {
      const marsMass = 6.4171e23;
      const marsRadius = 3.3895e6;
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: marsMass,
        radiusMeters: marsRadius,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: 1.523679 * AU,
        albedo: 0.25,
        surfacePressureBar: 0.006,
      });

      const lw = computeLivingWorldState({
        bodyId: 'mars',
        planetType: PlanetType.ROCKY,
        massKg: marsMass,
        radiusMeters: marsRadius,
        environment: env,
        insolationRelative: 0.43,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.oceans.hasSurfaceLiquidOcean).toBe(false);
      expect(lw.oceans.oceanCoverageFraction).toBe(0);
      expect(lw.oceans.hydrologicalState).toBe(HydrologicalState.FROZEN_CRYOSPHERE);
    });

    it('classifies superheated inner rocky planet as DESICCATED_ARID', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: 0.4 * AU,
        albedo: 0.2,
        surfacePressureBar: 1.0,
      });

      const lw = computeLivingWorldState({
        bodyId: 'hot-rocky',
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        environment: env,
        insolationRelative: 6.25,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.oceans.hasSurfaceLiquidOcean).toBe(false);
      expect(lw.oceans.hydrologicalState).toBe(HydrologicalState.DESICCATED_ARID);
    });

    it('classifies gas giants as GASEOUS_ENVELOPE with zero ocean depth', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.GAS_GIANT,
        massKg: JUPITER_MASS,
        radiusMeters: JUPITER_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: 5.2 * AU,
        albedo: 0.5,
      });

      const lw = computeLivingWorldState({
        bodyId: 'jupiter',
        planetType: PlanetType.GAS_GIANT,
        massKg: JUPITER_MASS,
        radiusMeters: JUPITER_RADIUS,
        environment: env,
        insolationRelative: 0.037,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.oceans.hydrologicalState).toBe(HydrologicalState.GASEOUS_ENVELOPE);
      expect(lw.oceans.meanOceanDepthMeters).toBe(0);
      expect(lw.climate.circulationRegime).toBe(CirculationRegime.ZONAL_BAND_JETS);
    });
  });

  describe('Climate & Atmospheric Circulation Dynamics', () => {
    it('reproduces Earth scale height (~8.4 km), Hadley-Ferrel cells, and temperate precipitation', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: AU,
        albedo: 0.306,
        surfacePressureBar: 1.01325,
      });

      const lw = computeLivingWorldState({
        bodyId: 'earth',
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        environment: env,
        insolationRelative: 1.0,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.climate.atmosphericScaleHeightMeters).toBeGreaterThan(7800);
      expect(lw.climate.atmosphericScaleHeightMeters).toBeLessThan(9000);
      expect(lw.climate.circulationRegime).toBe(CirculationRegime.HADLEY_FERREL_CELLS);
      expect(lw.climate.precipitationRegime).toBe(PrecipitationRegime.TEMPERATE_PRECIPITATION);
      expect(lw.climate.cloudCoverFraction).toBeGreaterThan(0.4);
      expect(lw.climate.cloudCoverFraction).toBeLessThan(0.85);
    });

    it('classifies airless vacuum worlds as VACUUM_EXOSPHERE with zero wind and zero cloud cover', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: 7.342e22,
        radiusMeters: 1.7374e6,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: AU,
        albedo: 0.12,
        surfacePressureBar: 0,
      });

      const lw = computeLivingWorldState({
        planetType: PlanetType.ROCKY,
        massKg: 7.342e22,
        radiusMeters: 1.7374e6,
        environment: env,
        insolationRelative: 1.0,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(lw.climate.circulationRegime).toBe(CirculationRegime.VACUUM_EXOSPHERE);
      expect(lw.climate.atmosphericScaleHeightMeters).toBe(0);
      expect(lw.climate.characteristicWindSpeedMps).toBe(0);
      expect(lw.climate.cloudCoverFraction).toBe(0);
    });
  });

  describe('Habitability Indicators & Epistemic Separation', () => {
    it('integrates realistic PAR (400-700 nm) fraction from Planck law (~37% for G2V Sun)', () => {
      const parSun = computePhotosyntheticParFraction(5778);
      const parRedDwarf = computePhotosyntheticParFraction(3000);

      expect(parSun).toBeGreaterThan(0.34);
      expect(parSun).toBeLessThan(0.42);
      expect(parSun).toBeGreaterThan(parRedDwarf);
    });

    it('strictly distinguishes Earth confirmed biosphere from unconfirmed habitable exoplanet analogues', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: AU,
        albedo: 0.306,
        surfacePressureBar: 1.01325,
      });

      const earthState = computeLivingWorldState({
        bodyId: 'earth',
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        environment: env,
        insolationRelative: 1.0,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      const exoTwinState = computeLivingWorldState({
        bodyId: 'planet-42-2',
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        environment: env,
        insolationRelative: 1.0,
        stellarEffectiveTempK: SOLAR_TEMPERATURE,
      });

      expect(earthState.biosphere.evidenceStatus).toBe(BiosphereEvidenceStatus.CONFIRMED_BIOSPHERE);
      expect(earthState.biosphere.isLifeConfirmed).toBe(true);
      expect(earthState.dataClass).toBe('OBSERVED');

      expect(exoTwinState.biosphere.habitabilityIndex).toBeGreaterThan(0.8);
      expect(exoTwinState.biosphere.potentialClass).toBe(HabitabilityPotentialClass.OPTIMAL_TEMPERATE_ANALOGUE);
      expect(exoTwinState.biosphere.evidenceStatus).toBe(BiosphereEvidenceStatus.NO_CONFIRMED_BIOSIGNATURE);
      expect(exoTwinState.biosphere.isLifeConfirmed).toBe(false);
      expect(exoTwinState.dataClass).toBe('MODEL');
    });

    it('rejects non-positive physical inputs with RangeError', () => {
      const env = computePlanetaryEnvironment({
        planetType: PlanetType.ROCKY,
        massKg: EARTH_MASS,
        radiusMeters: EARTH_RADIUS,
        luminosityWatts: SOLAR_LUMINOSITY,
        orbitalDistanceMeters: AU,
        albedo: 0.3,
      });

      expect(() =>
        computeLivingWorldState({
          planetType: PlanetType.ROCKY,
          massKg: -1,
          radiusMeters: EARTH_RADIUS,
          environment: env,
          insolationRelative: 1,
          stellarEffectiveTempK: SOLAR_TEMPERATURE,
        })
      ).toThrow(RangeError);
    });
  });

  describe('SimulationEngine & Deterministic Generator Integration', () => {
    it('couples dynamically to stellar evolution (Earth oceans boil away during Red Giant phase)', () => {
      const system = createCanonicalSolarSystem();
      const sun = system.bodies.find((b) => b.id === 'sun')!;
      // Attach Sol's present-epoch stellar evolution state (4.6 Gyr, 1.0 M☉)
      sun.starProperties!.evolution = computeStellarEvolution({
        initialMassSolar: 1.0,
        ageYears: 4.6e9,
      });

      const engine = new SimulationEngine();
      engine.initialize(system.bodies);

      const earth = engine.bodies.find((b) => b.id === 'earth')!;
      expect(earth.planetProperties?.livingWorld?.oceans.hasSurfaceLiquidOcean).toBe(true);

      // Advance Sol into Red Giant Branch (~12.2 Gyr, where RGB luminosity expands dramatically)
      engine.setStarAge(sun, 1.22e10);

      const evolvedLiving = earth.planetProperties?.livingWorld;
      expect(evolvedLiving?.oceans.hasSurfaceLiquidOcean).toBe(false);
      expect(evolvedLiving?.oceans.hydrologicalState).toBe(HydrologicalState.DESICCATED_ARID);
      expect(earth.radius).toBeCloseTo(6.371e6, -2);
    });

    it('preserves deterministic LivingWorldState across seeded SolarSystemGenerator runs', () => {
      const sys1 = generateSolarSystem(42);
      const sys2 = generateSolarSystem(42);

      expect(sys1.planets.length).toBe(sys2.planets.length);
      for (let i = 0; i < sys1.planets.length; i++) {
        expect(sys1.planets[i].planetProperties?.livingWorld).toEqual(
          sys2.planets[i].planetProperties?.livingWorld
        );
      }
    });
  });
});

/**
 * ASTRAVERSA Ω — Universe Container
 *
 * Top-level container for the simulation universe.
 *
 * Hierarchy:
 *   Universe → Galaxy → StarCluster → GalaxyStar → SolarSystem
 *
 * Mission 001: Managed a single solar system.
 * Mission 002: Manages a galaxy with drill-down to solar systems.
 */

import type { CelestialBody } from './CelestialBody';
import type { SolarSystem } from './SolarSystemGenerator';
import { generateSolarSystem } from './SolarSystemGenerator';
import type { Galaxy, GalaxyStar, NavigationState, SupermassiveBlackHole, QualityLevel } from './Galaxy';
import { ViewLevel } from './Galaxy';
import { generateGalaxy, recalculateSupermassiveBlackHole } from './GalaxyGenerator';
import type { GalaxyGenerationConfig } from './GalaxyGenerator';
import { generateMilkyWay } from './MilkyWayGenerator';
import { createCanonicalSolarSystem } from './data/canonicalSolarSystem';

/**
 * The Universe is the top-level container for all simulation content.
 */
export class Universe {
  /** The master seed for this universe */
  readonly seed: number;

  /** The generated galaxy */
  private _galaxy: Galaxy | null = null;

  /** Currently active solar system (when drilling into a star) */
  private _solarSystem: SolarSystem | null = null;

  /** Currently selected star for the active solar system */
  private _activeStarIndex: number | null = null;

  /** Navigation state */
  private _navigation: NavigationState = {
    level: ViewLevel.GALAXY,
    galaxyId: '',
  };

  constructor(seed: number) {
    this.seed = seed;
  }

  // ── Galaxy ──────────────────────────────────

  /**
   * Generate the galaxy for this universe (defaults to ANANTARA α with universe seed).
   */
  generateGalaxy(config?: GalaxyGenerationConfig): Galaxy {
    this._galaxy = generateGalaxy(this.seed, config);
    this._navigation = {
      level: ViewLevel.GALAXY,
      galaxyId: this._galaxy.id,
    };
    return this._galaxy;
  }

  /**
   * Load and switch to the observationally constrained real Milky Way model.
   */
  loadMilkyWay(quality: QualityLevel = 'MEDIUM', explicitStarCount?: number): Galaxy {
    this._galaxy = generateMilkyWay(quality, explicitStarCount);
    this._navigation = {
      level: ViewLevel.GALAXY,
      galaxyId: this._galaxy.id,
    };
    return this._galaxy;
  }

  /**
   * Load and switch to the colossal procedural galaxy ANANTARA α (seed 42).
   */
  loadAnantara(config?: GalaxyGenerationConfig): Galaxy {
    return this.generateGalaxy(config);
  }

  /**
   * Check if current active galaxy is the real Milky Way.
   */
  get isCanonicalMilkyWay(): boolean {
    return this._galaxy?.id === 'galaxy-milky-way';
  }

  /**
   * Find index of the Sun in the current galaxy, or -1 if not present.
   */
  getSunStarIndex(): number {
    if (!this._galaxy) return -1;
    return this._galaxy.stars.findIndex(s => s.id === 'star-sun-sol');
  }

  /** Get the generated galaxy. */
  get galaxy(): Galaxy | null {
    return this._galaxy;
  }

  // ── Solar System (preserves Mission 001 API) ──

  /**
   * Generate and set the active solar system.
   * Uses a derived seed from the universe seed for determinism.
   *
   * This method is preserved from Mission 001 for backward compatibility.
   */
  generateSolarSystem(systemSeed?: number): SolarSystem {
    const seed = systemSeed ?? this.seed;
    this._solarSystem = generateSolarSystem(seed);
    return this._solarSystem;
  }

  /**
   * Enter a star system from the galaxy view.
   * If the selected star is our Sun (Sol), loads the Canonical Solar System!
   * Otherwise, generates a deterministic procedural system from the star's seed.
   */
  enterStarSystem(starIndex: number): SolarSystem | null {
    if (
      !this._galaxy ||
      !Number.isInteger(starIndex) ||
      starIndex < 0 ||
      starIndex >= this._galaxy.stars.length
    ) {
      return null;
    }

    const star = this._galaxy.stars[starIndex];

    // Check if drilling down into our canonical Sun
    if (star.id === 'star-sun-sol') {
      this._solarSystem = createCanonicalSolarSystem();
    } else {
      this._solarSystem = generateSolarSystem(star.seed, { includeMoons: true });
    }

    this._activeStarIndex = starIndex;
    this._navigation = {
      level: ViewLevel.SYSTEM,
      galaxyId: this._galaxy.id,
      starIndex,
      clusterId: star.clusterIndex >= 0
        ? this._galaxy.clusters[star.clusterIndex]?.id
        : undefined,
    };

    return this._solarSystem;
  }

  /**
   * Check if currently active solar system is the ground-truth observed Solar System.
   */
  get isCanonicalSolarSystem(): boolean {
    return this._solarSystem?.star.id === 'sun';
  }

  /**
   * Return to galaxy view from a star system.
   */
  exitStarSystem(): void {
    this._solarSystem = null;
    this._activeStarIndex = null;
    if (this._galaxy) {
      this._navigation = {
        level: ViewLevel.GALAXY,
        galaxyId: this._galaxy.id,
      };
    }
  }

  /** Get the currently active solar system. */
  get solarSystem(): SolarSystem | null {
    return this._solarSystem;
  }

  /** Get the active star index (when viewing a system). */
  get activeStarIndex(): number | null {
    return this._activeStarIndex;
  }

  /** Get the active star data (when viewing a system). */
  get activeStar(): GalaxyStar | null {
    if (this._galaxy && this._activeStarIndex !== null) {
      return this._galaxy.stars[this._activeStarIndex] ?? null;
    }
    return null;
  }

  /** Get the central supermassive black hole. */
  get nucleus(): SupermassiveBlackHole | null {
    return this._galaxy?.nucleus ?? null;
  }

  /** Enter galactic nucleus inspection view. */
  enterNucleus(): SupermassiveBlackHole | null {
    if (!this._galaxy || !this._galaxy.nucleus) return null;
    this._navigation = {
      level: ViewLevel.NUCLEUS,
      galaxyId: this._galaxy.id,
    };
    return this._galaxy.nucleus;
  }

  /** Return to galaxy view from nucleus inspection. */
  exitNucleus(): void {
    if (this._galaxy) {
      this._navigation = {
        level: ViewLevel.GALAXY,
        galaxyId: this._galaxy.id,
      };
    }
  }

  /** Reconfigure the central supermassive black hole mass dynamically. */
  setNucleusMass(massSolar: number): SupermassiveBlackHole | null {
    if (!this._galaxy || !this._galaxy.nucleus) return null;
    this._galaxy.nucleus = recalculateSupermassiveBlackHole(massSolar, this._galaxy.nucleus);
    return this._galaxy.nucleus;
  }

  /** Get all bodies in the current solar system. */
  get bodies(): CelestialBody[] {
    return this._solarSystem?.bodies ?? [];
  }

  /** Find a celestial body by ID. */
  findBody(id: string): CelestialBody | undefined {
    return this.bodies.find(body => body.id === id);
  }

  /**
   * Add a body to the active solar system (Mission P1-A).
   */
  addBody(body: CelestialBody): void {
    if (!this._solarSystem) return;
    this._solarSystem.bodies.push(body);
    if (body.type === 'PLANET') {
      this._solarSystem.planets.push(body);
    } else if (body.type === 'MOON') {
      if (!this._solarSystem.moons) this._solarSystem.moons = [];
      this._solarSystem.moons.push(body);
    }
  }

  /**
   * Remove a body from the active solar system, removing any orbiting moons as well (Mission P1-A).
   */
  removeBody(id: string): void {
    if (!this._solarSystem) return;
    this._solarSystem.bodies = this._solarSystem.bodies.filter(b => b.id !== id && b.parentId !== id);
    this._solarSystem.planets = this._solarSystem.planets.filter(b => b.id !== id);
    if (this._solarSystem.moons) {
      this._solarSystem.moons = this._solarSystem.moons.filter(b => b.id !== id && b.parentId !== id);
    }
  }

  // ── Navigation ──────────────────────────────

  /** Get the current navigation state. */
  get navigation(): NavigationState {
    return this._navigation;
  }

  /** Get current view level */
  get viewLevel(): ViewLevel {
    return this._navigation.level;
  }

  /** Set navigation state. */
  setNavigation(nav: NavigationState): void {
    this._navigation = nav;
  }
}

# यात्रा — YATRA

## Development Roadmap of ASTRAVERSA Ω

---

## Mission Structure

ASTRAVERSA Ω is developed through a series of **Missions** — focused milestones that build upon each other. Each mission adds capability while preserving architectural integrity.

---

## ✅ Mission 001 — PROJECT GENESIS

### "Birth of a Solar System"

**Status:** ✅ Complete

**Objective:** Establish the technical foundation and deliver a working vertical slice.

**Deliverables:**

- [x] Project scaffolding (Vite + React + TypeScript)
- [x] Physics primitives (Vector3, gravity, integrator)
- [x] Simulation engine with centralized clock
- [x] Deterministic procedural generation (SeededRandom)
- [x] Solar system generation (star + planets)
- [x] Astronomical models (stellar classification, planetary types)
- [x] 3D rendering (R3F scene, star, planets, orbits)
- [x] UI overlay (time controls, info panel, selection)
- [x] Test suite (6 test files, 47 test cases)
- [x] Documentation (DRISHTI, RACHANA, YATRA, TATTVA)

---

## ✅ Mission 002 — PRARAMBHA (प्रारम्भ)

### "Beginning / Origin — From Solar System to Galaxy"

**Status:** ✅ Complete

**Objective:** Transform the solar-system foundation into the first true galactic-scale ASTRAVERSA experience.

**Deliverables:**

- [x] Galaxy domain model (Galaxy, GalaxyStar, StarCluster, SpiralArmParams, BulgeParams)
- [x] Procedural spiral galaxy generator with logarithmic spiral arms
- [x] Central bulge with enhanced vertical extent
- [x] Exponential radial density distribution
- [x] Star cluster generation along spiral arms
- [x] Deterministic hierarchical seeding (Galaxy → Cluster → Star → System)
- [x] Lightweight GalaxyStar representation for performance
- [x] GPU-efficient star rendering (Points geometry + custom ShaderMaterial)
- [x] Temperature-based star coloring via spectral classification
- [x] Galactic core glow effect
- [x] Dust/nebula approximation (additive particle field)
- [x] Cinematic galaxy camera with auto-rotation
- [x] Star selection via raycasting
- [x] Galaxy → Star → Solar System drill-down navigation
- [x] Unified info panel (Galaxy / Cluster / Star / Body)
- [x] Quality levels (LOW / MEDIUM / HIGH star counts)
- [x] View hierarchy indicators (GALAXY ↔ SYSTEM)
- [x] Mission 001 solar system fully preserved
- [x] Test suite expanded (7 test files, 84 test cases)
- [x] Documentation updated (all 4 docs + README)
- [x] Scientific assumptions documented in TATTVA.md
- [x] TypeScript type-check clean
- [x] Production build successful

**Success Criteria:**

- Galaxy renders as a recognizable spiral structure
- Stars vary by spectral type (color, brightness)
- Central bulge is visually distinct and dense
- Camera can orbit and zoom the galaxy
- Individual stars can be selected
- Selected star → solar system transition works
- Solar system simulation runs correctly
- Back navigation to galaxy works
- All 84 tests pass
- TypeScript compiles cleanly
- Production build succeeds

---

## ✅ Mission 003 — GATI (गति): CELESTIAL MECHANICS & OBSERVATORY

### "Orbits Refined & Cinematic Observatory"

**Status:** ✅ Complete

**Objective:** Advanced Keplerian orbital mechanics, numerical stability, collision detection, and cinematic galaxy observatory.

**Deliverables:**

- [x] Keplerian orbital elements conversion (`orbitalElements.ts`)
- [x] Universal Kepler solver and state vector propagation
- [x] Polar, retrograde, and high-eccentricity orbit dynamics
- [x] Orbital resonance identification and period ratio analysis (`orbitalResonance.ts`)
- [x] Collision detection and elastic/inelastic impulse kinematics (`collisionDetection.ts`)
- [x] Conservation diagnostics (energy, linear momentum, angular momentum)
- [x] Mission 003A: Galaxy Observatory control audit (star counts, cloud densities, spiral morphology, rigid rotation separation)
- [x] Test suite expanded (+28 orbital tests, +14 resonance tests, +15 collision tests, +13 conservation tests, +17 observatory tests, +8 parameter audit tests)

---

## ✅ Mission 004 — STELLAR EVOLUTION (Vertical Slice)

### "Life and Death of Stars"

**Status:** ✅ Complete (Vertical Slice)

**Objective:** Scientifically grounded, deterministic stellar lifecycle evolution driven by simulation time and physical parameters.

**Deliverables:**

- [x] Analytic piecewise stellar evolution model (`src/astronomy/stellarEvolution.ts`)
- [x] Zero-Age Main Sequence (ZAMS) mass-luminosity and mass-radius scaling
- [x] Stefan-Boltzmann thermodynamic consistency ($L = 4\pi R^2 \sigma T_{\text{eff}}^4$ in SI units)
- [x] Main-sequence lifetime calculation ($\tau_{\text{MS}} \approx 10^{10} (M/M_\odot)^{-2.5}\text{ yr}$) with convective and radiative asymptotic limits
- [x] Evolutionary phases: Main Sequence (V), Subgiant (IV), Red Giant Branch (III), Core Helium Burning / Horizontal Branch, Asymptotic Giant Branch, and White Dwarf cooling (VII)
- [x] Hayashi convective boundary limit for realistic red giant expansion ($R \sim 50 - 150 R_\odot$)
- [x] Degenerate White Dwarf cooling track (Mestel's cooling law) and core-collapse endpoints
- [x] Deterministic PRNG isolation (`rng.deriveSeed(888)`) in solar system generation preserving 100% byte-for-byte planetary invariance
- [x] Simulation engine integration (`advanceStellarAge` and `setStarAge`) linking physical updates to clock progression
- [x] Interactive UI timeline controls (`+500 MYR`, `+1.0 GYR`, `+2.5 GYR`, `↺ RESET ZAMS`)
- [x] Deterministic test suite (23 tests in `tests/stellarEvolution.test.ts`, 214 total test suite passing)
- [x] Clean typecheck (`tsc -b`) and production build

---

## ✅ Mission 004B — STELLAR–PLANETARY COUPLING

### "Radiative Equilibrium & Habitable Zones"

**Status:** ✅ Complete

**Deliverables:**

- [x] Planetary radiative-equilibrium temperature ($T_{\mathrm{eq}} = ((L_\star (1 - A)) / (16\pi\sigma d^2))^{1/4}$) based on authoritative stellar luminosity, orbital distance, and Bond albedo.
- [x] Circumstellar habitable zone model based on Kopparapu et al. (2013, 2014) 1D climate model parameterization (Recent Venus, Runaway Greenhouse, Maximum Greenhouse, Early Mars).
- [x] Temperature validity clamping ($[2600, 7200]\text{ K}$) preventing 4th-order polynomial divergence for evolved blue stars or cool compact remnants.
- [x] Dynamic coupling updating star habitable zone boundaries and planetary equilibrium temperatures/habitability statuses as simulation time flows or timeline is scrubbed.
- [x] Deterministic PRNG isolation (`planetRng.deriveSeed(777)`) preserving 100% byte-for-byte planetary orbital and physical determinism.
- [x] Sleek UI inspector integration (`SystemPlanetInfo`, `SystemStarInfo`, `InfoPanel`) with clear SI units, Celsius conversions, habitability status badges, and explicit scientific assumption/limitation disclaimers.
- [x] Deterministic test suite (28 tests in `tests/stellarPlanetaryCoupling.test.ts`).
- [x] Clean typecheck (`tsc -b`) and production build.

---

## 🚀 Mission 005A — PLANETARY ENVIRONMENTS & THERMAL REGIMES

### "Energy Balance, Atmospheric Retention & Thermal Regimes (First Vertical Slice)"

**Status:** Completed (Ready for Acceptance)

**Delivered:**

- [x] Pure scientific module `src/astronomy/planetaryEnvironment.ts` with focused test suite `tests/planetaryEnvironment.test.ts` (31 tests).
- [x] Surface gravitational acceleration ($g = G M / R^2$) and escape velocity ($v_{\mathrm{esc}} = \sqrt{2GM/R}$) primitives with strict unit tests.
- [x] Thermal Jeans escape criterion ($v_{\mathrm{esc}} \ge 3.0\text{ km/s}$) for atmospheric volatile retention.
- [x] Surface atmospheric pressure parameterization ($P_{\mathrm{surf}}$ in bar and Pa) with airless body distinction ($P = 0$).
- [x] 1D semi-grey plane-parallel radiative equilibrium surface temperature ($T_{\mathrm{surf}} = T_{\mathrm{eq}} (1 + \frac{3}{4}\tau_{\mathrm{IR}})^{1/4}$), clearly distinguished from bare-rock $T_{\mathrm{eq}}$.
- [x] Pressure-broadened infrared optical depth scaling ($\tau_{\mathrm{IR}} \propto P^{0.5}$), reproducing Earth's natural greenhouse warming ($\Delta T \approx +33.2\text{ K}$) and Venus/Mars analogues.
- [x] Clausius-Clapeyron water boiling curve and triple-point sublimation threshold ($6.12\text{ mbar}$).
- [x] Physical thermal regimes taxonomy (`AIRLESS_CRYOWORLD`, `AIRLESS_DESOLATION`, `GLACIATED_TERRESTRIAL`, `TEMPERATE_MODEL_REGIME`, `HYPERTHERMIC_RUNAWAY`, `JOVIAN_GAS_GIANT`, `JOVIAN_ICE_GIANT`).
- [x] Deterministic PRNG isolation (`planetRng.deriveSeed(999)`) in `SolarSystemGenerator.ts` preserving 100% byte-for-byte planetary orbital determinism.
- [x] Dynamic simulation engine synchronization in `SimulationEngine.ts` updating surface temperatures and thermal regimes as stellar luminosity evolves.
- [x] UI inspector integration in `InfoPanel.tsx` and `GalaxyInfoPanel.tsx` with formatted parameters, thermal regime badges, and explicit scientific limitations disclaimers.
- [x] Full test suite expanded to 16 test files, 275 tests passing (100% pass rate).
- [x] Clean typecheck (`tsc -b`) and production build (`npm run build`).

---

## ✅ Mission P1-A — SYSTEM VIEW FIDELITY & MINIMAL SYSTEM EDITOR

### "True Orbits, Habitable Zones & System Laboratory"

**Status:** ✅ Complete

**Deliverables:**

- [x] True 3D Keplerian orbit path visualization (`OrbitRenderer.tsx`) using universal conic equations and parent-relative coordinate frames.
- [x] Circumstellar Habitable Zone 3D visual overlay (`HabitableZoneRenderer.tsx`) rendering conservative and optimistic insolation bands.
- [x] Physically grounded natural satellite (moon) generation (`generateMoonsForPlanet`) constrained by Domingos (2006) Hill sphere stability ($a_{\text{moon}} \le 0.49 r_H$).
- [x] Minimal System Editor (`SystemEditor.tsx`) allowing interactive inspection and editing of celestial bodies.
- [x] Unit test suites for orbit geometry, moon generation, and system editing (19 files, 288 tests passing).

---

## ✅ Mission P1-B — LIVING SOLAR SYSTEM, INTERACTIVE ORBITAL DYNAMICS & SIMULATION INTEGRITY

### "Simulation Dynamics, Per-Frame 60 FPS Motion, Visual Scale Calibration & Satellite Invariance"

**Status:** ✅ Complete

**Problem Addressed:**

- The system view previously appeared static and jumpy because Three.js meshes only updated when React re-rendered every 250ms, while real-time 1× multiplier made orbital motion appear completely frozen.
- Visual hierarchy was inverted: concentric orbit rings and habitable zone bands overpowered celestial bodies, while planets were rendered at near-subpixel scales.
- Moons in the system editor previously had their semi-major axis falsely validated against the central star collision radius ($1.5 R_\odot$), causing every moon edit to be rejected.
- When a planet's orbit was moved, child satellites were left stranded in empty space, causing orbital desynchronization.
- Non-star mass inputs formatted with `.toFixed(2)` truncated lightweight moons ($< 0.005 M_\oplus$) to `0.00`, blocking editing.

**Implemented Behavior:**

- [x] **Per-Frame 60 FPS Three.js Motion:** Added `useFrame` group position synchronization across `PlanetRenderer.tsx`, `StarRenderer.tsx`, and `CelestialBodyRenderer.tsx` (Moons), decoupling visual fluidity from React re-renders and delivering smooth 60 FPS orbital motion driven by the underlying Verlet/Symplectic integrator.
- [x] **Calibrated Astronomical Visual Hierarchy:** Scaled celestial spheres using logarithmic perceptual scaling ($R_{\mathrm{visual}} = 0.22 + 0.12 \log_2(\max(R/R_\oplus, 0.25))$) so Earth-sized and gas giant planets appear as prominent, distinguishable 3D worlds rather than invisible sub-pixel dots. Added physical day/night hemisphere lighting and atmospheric scattering shells.
- [x] **Radiant Stellar Core & Corona:** Enhanced `StarRenderer.tsx` with multi-layered solar corona radiance, luminous chromatic glow, and point light illumination calibrated for realistic planetary shading.
- [x] **Restrained Celestial Guide Rings:** Reduced opacity of non-selected planetary orbit rings (to 0.16), moon orbit lines (to 0.18), and circumstellar Habitable Zone bands (to 0.035 conservative, 0.015 optimistic) so geometric reference lines no longer overpower celestial bodies.
- [x] **Expanded Simulation Time Multipliers:** Added `10,000×` and `100,000×` speed tiers to `SimulationClock.ts` and UI controls (`App.tsx`), setting initial system view speed to `10,000×` (~2.7 hours/sec) for immediately observable, majestic orbital motion.
- [x] **Dynamic Camera Focus Tracking:** Enhanced `Scene.tsx` OrbitControls with smooth target lerping toward selected celestial bodies, providing cinematic tracking as bodies orbit their host star.
- [x] **Rigid Satellite Translation Invariance:** In `SimulationEngine.ts:updateBodyOrbit`, when a planet's orbit elements change, all child satellites (`child.parentId === body.id`) are rigidly translated by $\Delta \mathbf{r} = \mathbf{r}_{\mathrm{new}} - \mathbf{r}_{\mathrm{old}}$ and $\Delta \mathbf{v} = \mathbf{v}_{\mathrm{new}} - \mathbf{v}_{\mathrm{old}}$, preserving their exact relative Keplerian orbits ($0\text{ km}$ drift).
- [x] **Moon Orbit & Hill Sphere Validation:** In `SystemEditor.tsx`, moon orbits are validated against parent planet collision boundaries ($a > 1.5 R_p$) and Domingos et al. (2006) Hill stability ($a_{\mathrm{moon}} \le 0.49 r_H$), rejecting unphysical orbits atomically with informative error banners.
- [x] **Interactive Natural Satellite Generation:** Added `+ ADD MOON TO PLANET` in `SystemEditor.tsx` to spawn dynamically stable moons with high-precision mass formatting (`toPrecision(4)`).
- [x] **Scientifically Coupled Planet Creation:** Newly created planets compute bolometric insolation flux, equilibrium temperature, habitability status, and 1D semi-grey planetary environments derived directly from host star luminosity and orbital distance.
- [x] **Expanded Test Suite:** Added unit and analytical tests across `tests/simulationClock.test.ts` and `tests/systemEditor.test.ts` (19 test files, 293 tests passing, 100% pass rate).
- [x] **Full Verification Passed:** TypeScript (`tsc -b`), linter (`oxlint`), production build (`npm run build`), and live Chrome DevTools runtime inspection passed cleanly.

**Known Limitations:**

- N-body gravitational perturbation on moons at extreme time multipliers ($1,000,000\times$) can induce numerical drift over simulation decades; resolved via the `ANALYTICAL_KEPLER` propagation mode introduced in P0 stabilization.
- Visual rings for multi-satellite systems currently render in parent-centered coordinate space without hierarchical multi-body tidal resonance locking.

---

## ✅ Mission 002B — OBSERVATIONAL GALAXY, REAL SOLAR SYSTEM & GALACTIC MORPHOLOGY CORRECTION

### "Real Milky Way, NASA/JPL Ingestion & Ground-Truth Astrodynamics"

**Status:** ✅ Complete

**Objective:** Distinguish observed astronomical objects from procedural simulations, introduce a real searchable Milky Way and canonical Solar System, establish an astronomical catalogue and data ingestion architecture, and correct galactic bulge and disk morphology.

**Deliverables:**

- [x] **Real Milky Way Generator (`MilkyWayGenerator.ts`):** 100,000 ly physical diameter ($\sim 30.6\text{ kpc}$), 4 continuous spiral arms (Scutum-Centaurus, Perseus, Sagittarius, Norma) plus the local Orion-Cygnus Spur, with observed pitch angle $\psi \approx 13.1^\circ$ and thin/thick exponential disk scaling.
- [x] **Galactic Morphology Correction:** Corrected central bulge from an unphysical vertically elongated prolate structure to an astronomically accurate oblate spheroid ($q = c/a = 0.35$) with a $28^\circ$ tilted central bar.
- [x] **Galactocentric Solar Coordinates:** Positioned the Sun at $R_0 = 8.15\text{ kpc}$ ($26,580\text{ ly}$) from Sagittarius A*, elevated $z_0 \approx +20.8\text{ pc}$ above the galactic midplane along the inner Orion Spur.
- [x] **Canonical Solar System (`canonicalSolarSystem.ts`):** Ground-truth model containing the Sun, all 8 major planets, 3 dwarf planets (Pluto, Ceres, Eris), and 19 major natural satellites with IAU/JPL DE440 mean orbital elements at J2000.
- [x] **Astronomical Data Ingestion Adapters (`src/data/`):** Parsing and mapping pipelines for JPL Horizons (`jplHorizons.ts`), NASA Planetary Data System (`nasaPds.ts`), NASA Exoplanet Archive (`nasaExoplanetArchive.ts`), and ESA Gaia DR3 (`esaGaia.ts`) with robust offline cached ground-truth fallbacks.
- [x] **Astronomical Provenance Framework (`AstronomicalProvenance.ts`):** Explicit classification distinguishing `OBSERVED`, `DERIVED`, and `PROCEDURAL` bodies with citation records, measurement epochs (J2000.0 / TDB), and data source tracking.
- [x] **UI Navigation & Astronomical Search:** Real-time search bar in `App.tsx` supporting Sol, Earth, Sgr A*, and galactic objects, dual-mode galaxy toggle (`MILKY_WAY` vs `ANANTARA`), and one-click quick jump to our Solar System.
- [x] **Dedicated Test Suite:** 43 tests passing across `canonicalSolarSystem.test.ts`, `milkyWayModel.test.ts`, `dataIngestion.test.ts`, and `astronomicalProvenance.test.ts`.

---

## ✅ P0 Engineering Stabilization — RESTORE SIMULATION INTEGRITY

### "Authoritative State, Symplectic Integration & Propagation Modes"

**Status:** ✅ Complete

**Objective:** Eliminate the critical architectural and physical defects identified in the Engineering Integrity Audit to restore complete simulation integrity.

**Deliverables:**

- [x] **P0-1: Single Authoritative Simulation State:** Established `SimulationEngine.bodies` as the authoritative source of truth for all live celestial bodies in system view. The 3D viewport (`Scene.tsx`), inspectors (`UnifiedInfoPanel.tsx`), and editor (`SystemEditor.tsx`) consume `engine.bodies`. Redundant manual position/velocity synchronization loops in `App.tsx` were eliminated.
- [x] **P0-2: Correct 4-Step Velocity-Verlet Integration:** Replaced incomplete leapfrog integration in `integrateNonKeplerianBodies()` and `integrateStep()` with the canonical 4-step Velocity-Verlet sequence ($r \to a \to v \to a$). Directly evaluated gravitational acceleration field ($m_1 = 1.0$), eliminating division-by-zero and `NaN` risks for massless test particles ($m = 0$) or lightweight probes.
- [x] **P0-3: Strict Separation of Propagation Modes:** Introduced `PropagationMode` (`ANALYTICAL_KEPLER` vs `NUMERICAL_N_BODY`). In analytical mode (default), bound planets and moons propagate along exact Keplerian conics without evaluating discarded $O(N^2)$ mutual forces. In numerical mode, all bodies advance via Velocity-Verlet under mutual Newtonian gravity, with osculating elements synchronized to relative Cartesian state via `syncOsculatingElements()`.
- [x] **Comprehensive Test Suite & Verification:**
  - Dedicated stabilization test suite: `tests/simulationIntegrityP0.test.ts` (13 tests passing).
  - Complete repository test suite: 25 test suites, 364 tests passing, 0 failures, 0 skipped.
  - TypeScript typecheck (`tsc -b`): Clean with 0 errors.
  - Production build (`vite build`): Clean with 0 errors.

---

## ✅ Mission 005B — PLANETARY SURFACES, GEOLOGY & RINGS

### "Terrain Displacement, Crustal Dynamics, Surface Textures & Planetary Rings"

**Status:** ✅ Complete (Phase 1 Scientific Data & Analytical Architecture Completed; Phase 2 Runtime 3D Terrain Displacement Mesh, Planetary Albedo Textures & Ring Systems Completed)

**Objective:** Ground planetary topography, surface features, and geomorphology in calibrated observational science datasets (NASA PDS, USGS, MOLA, LOLA, MLA) rather than unanchored procedural heightmaps, and render authentic 3D terrain displacement and planetary ring systems.

**Implemented Capabilities:**

- **Authoritative Digital Elevation Models (DEMs)**:
  - Mars: MGS MOLA MEGDR (`MGS-M-MOLA-5-MEGDR-L3-V1.0`), $-8,200\text{ m}$ to $+21,229\text{ m}$ ($29,429\text{ m}$ total relief) referenced to the MOLA areoid ($6.105\text{ mbar}$ equipotential gravity datum).
  - The Moon (Luna): LRO LOLA GDR (`LRO-L-LOLA-4-GDR-V1.0`), $-9,120\text{ m}$ to $+10,786\text{ m}$ ($19,906\text{ m}$ total relief) referenced to the mean lunar sphere ($1,737.4\text{ km}$ datum).
  - Mercury: MESSENGER MLA DEM (`MESSENGER-M-MLA-5-DEM-V1.0`), $-5,480\text{ m}$ to $+4,480\text{ m}$ ($9,960\text{ m}$ total relief) referenced to the mean sphere ($2,439.4\text{ km}$ datum).
- **IAU WGPSN Feature Nomenclature Catalogue**:
  - Mars: 10 verified landmarks including Olympus Mons, Valles Marineris, Hellas Planitia, Gale Crater (Curiosity), Jezero Crater (Perseverance), Elysium Mons, etc.
  - The Moon: 10 verified landmarks including Tycho, Copernicus, Shackleton (permanently shadowed polar crater), Mare Tranquillitatis (Apollo 11 Tranquility Base), South Pole-Aitken Basin, etc.
  - Mercury: 5 verified landmarks including Caloris Planitia, Beethoven Basin, Rembrandt Basin, Discovery Rupes (scarp), Kuiper Crater.
- **Stratigraphic Chronologies**:
  - Mars: Noachian, Hesperian, Amazonian eras with radiometric age bounds and major geological events.
  - Moon: Pre-Nectarian, Nectarian, Imbrian, Eratosthenian, Copernican eras with definitive impact/volcanism milestones.
  - Mercury: Pre-Tolstojan, Tolstojan, Calorian, Mansurian, Kuiperian eras.
- **Runtime 3D Terrain Displacement Mesh (Phase 2)**:
  - Reusable `PlanetaryTerrainMesh.tsx` and `planetaryTerrainGeometry.ts` constructing 64×64 subdivided spherical geometries with geodetic normal displacement.
  - Displaces vertices along geodetic normals based on analytical `sampleElevationMeters()` queries scaled by $15\times$ perceptual vertical relief with dynamic vertex normal recomputation for physical lighting and day/night hemisphere shadowing.
  - Smooth unperturbed fallback for worlds without active DEMs.
- **USGS / PDS-Calibrated Planetary Albedo Textures (Phase 2)**:
  - Dedicated `planetaryTextures.ts` generating equirectangular albedo maps calibrated to USGS Astrogeology and NASA PDS color palettes and IAU coordinate bounds (Mars dichotomy/ice caps, Lunar maria/ray craters, Mercury plains/basins, Earth continents/oceans, Jovian latitudinal cloud belts with Great Red Spot, Saturnian muted bands, Venus sulfuric clouds, Uranus/Neptune methane cirrus).
  - High performance, single-allocation memory caching with zero external network downloads.
- **Scientifically Calibrated Planetary Ring Systems (Phase 2)**:
  - Dedicated `RingRenderer.tsx` and `ringTextures.ts` modeling planetary rings for Saturn, Jupiter, Uranus, and Neptune.
  - Saturn rings physically scaled to Cassini ISS dimensions ($66,900\text{ km}$ to $140,220\text{ km}$) with realistic C, B, and A ring optical depth, the 4,590 km Cassini Division gap, Encke gap, double-sided transparency, and $26.73^\circ$ axial obliquity tilt.
- **Analytical Spatial & Cartographic Functions**:
  - Great-circle Haversine spatial calculations on planetary spheres.
  - Analytical elevation sampling with crustal dichotomy gradients and regional multi-feature Gaussian weighting.
  - Spatial radius proximity searches (`findNearbyFeatures`).
  - IAU Planetocentric coordinates to 3D Cartesian vectors in simulation space (Y-up) and Equirectangular/Orthographic/Polar UVs.
- **UI Observatory Inspection Card**:
  - Integrated into `GalaxyInfoPanel.tsx` under `GEOLOGY & TOPOGRAPHY (MISSION 005B)` for planets and natural satellites.
  - Displays DEM Product ID, sensor, geodetic datum, elevation range, crust thickness, lithology, 3D terrain relief status, and interactive site catalogue with coordinates and topographic relief.
- **Strict Epistemic Separation**:
  - Laser altimetry elevation data classified strictly as `OBSERVED` with NASA PDS provenance.
  - Crustal thickness classified as `DERIVED_FROM_OBSERVATIONS` / `MODEL_BASED` with InSight/GRAIL/MLA citations.
  - Procedural surface textures classified as `PROCEDURAL_SIMULATION` keyed to `OBSERVED` USGS/PDS colorimetry.

**Verification Results:**

- 28 test suites, 404 tests, 0 failures.
- TypeScript typecheck (`tsc -b`): Clean with 0 errors.
- Production build (`vite build`): Clean with 0 errors.

---

## ✅ Mission 006 — LIVING WORLDS

### "Oceans, Weather, and Life"

**Status:** ✅ Complete (Scientific Vertical Slice)

**Objective:** Dynamic planetary hydrology, simplified climate circulation/weather dynamics, and non-speculative habitability & biosphere indicators driven by authoritative stellar and planetary state.

**Delivered:**

- [x] **Oceans & Planetary Hydrology (`src/astronomy/livingWorlds.ts`):** Liquid water thermodynamic gating (`WaterPhaseState.LIQUID_STABLE`), Cowan & Abbot (2011) self-compacting ocean basin depth scaling ($d_{\mathrm{mean}} \approx 3,688\text{ m}$ for Earth), hypsometric coverage fraction ($f_{\mathrm{ocean}} \approx 70.8\%$ for Earth, modulated by optional DEM relief), Budyko-Sellers cryosphere ice taper, and hydrological regimes (`OCEAN_WORLD`, `LIQUID_OCEANS`, `ARCHIPELAGO_BASINS`, `FROZEN_CRYOSPHERE`, `DESICCATED_ARID`, `GASEOUS_ENVELOPE`).
- [x] **Simplified Climate & Weather Dynamics (`src/astronomy/livingWorlds.ts`):** Ideal-gas atmospheric scale height ($H = R T / (M g)$, $\sim 8.4\text{ km}$ for Earth), pressure/ocean-damped equator-to-pole temperature gradient ($\Delta T_{\mathrm{EP}}$), characteristic baroclinic wind speed, planetary Rossby number ($\mathrm{Ro} = U / (2\Omega R_p)$), circulation regimes (`VACUUM_EXOSPHERE`, `TIDALLY_SLOW_CIRCULATION`, `HADLEY_FERREL_CELLS`, `ZONAL_BAND_JETS`), cloud cover fraction, and precipitation regimes.
- [x] **Habitability & Biosphere Indicators:** Transparent 4-factor environmental suitability index (`thermalScore`, `waterScore`, `atmosphereScore`, `radiationScore`), numerical Planck law integration for Photosynthetically Active Radiation (`PAR 400–700 nm`, $\sim 37\%$ for G2V Sun), chemosynthetic gradient index, and strict epistemic separation between `CONFIRMED_BIOSPHERE` (observed Earth only) and `NO_CONFIRMED_BIOSIGNATURE` (`MODEL` environmental niches).
- [x] **Simulation & UI Integration:** Authoritative per-epoch recomputation in `SimulationEngine.updatePlanetaryCoupling()`, deterministic seeded initialization (`planetRng.deriveSeed(1006)`) in `SolarSystemGenerator.ts`, state-driven atmospheric opacity/tint in `PlanetRenderer.tsx`, and full Mission 006 readout card in `GalaxyInfoPanel.tsx`.
- [x] **Verification:** 11 deterministic tests in `tests/livingWorlds.test.ts` covering Earth oceans/climate, Mars cryosphere, Red Giant ocean boil-off, Planck PAR integration, and Earth vs exoplanet biosphere separation; full suite of 31 test files, 422 tests passing (`0` failures), clean `tsc --noEmit`, and clean `npm run build`.

**Known Limitations:**

- Uses 1D/0D analytical climate and Rossby scaling rather than 3D general circulation fluid dynamics (GCM) or thermohaline ocean transport.
- Environmental habitability scores quantify physical niche plausibility only and never claim alien biosignatures or confirmed life outside Earth.

---

## ✅ Mission 007 — GENESIS OF LIFE

### "Prebiotic Chemistry, Compartments & Exploratory Emergence"

**Status:** ✅ Complete (First Scientific Vertical Slice)

**Objective:** Scientifically disciplined, deterministic exploration of prebiotic environmental prerequisites, chemical scenarios, primitive compartments, and non-chronological emergence stages without fabricating measurements or alien life.

**Delivered:**

- [x] **Prebiotic Environment & Geochemical Assessment (`src/astronomy/abiogenesis.ts`):** Evaluates liquid-water solvent stability, temperature compatibility, atmospheric redox regimes, radiation stress, CHNOPS feedstock status (with unmeasured molecular concentrations explicitly `null`), and four energy gradients (`hydrothermalRedox`, `atmosphericElectricalDischarge`, `uvPhotochemistry`, `tidalWetDryCycling`) reusing Mission 005A/006 outputs.
- [x] **Curated Prebiotic Chemistry Scenarios:** Models Miller (1953) reducing spark-discharge synthesis (`10.1126/science.117.3046.528`), Powner, Gerland & Sutherland (2009) wet-dry phosphate-buffered pyrimidine ribonucleotide chemistry (`10.1038/nature08013`), and seafloor hydrothermal gradients (`https://astrobiology.nasa.gov/research/`) with explicit applicability limits.
- [x] **Compartment & Emergence Model:** Evaluates amphiphile vesicle bilayer feasibility (`isLivingOrganism: false` explicit safeguard) and 6 non-chronological exploratory stages (`PREBIOTIC_ENVIRONMENT` through `REPLICATION_CANDIDATE`) gated solely on physical/chemical state (never advancing merely with elapsed time).
- [x] **Engine, Generator & UI Integration:** Deterministic child seed (`planetRng.deriveSeed(1007)`) in `SolarSystemGenerator.ts`, input-change-gated recomputation in `SimulationEngine.updatePlanetaryCoupling()`, and focused `GENESIS OF LIFE — PREBIOTIC CHEMISTRY (MISSION 007)` readout card in `GalaxyInfoPanel.tsx`.
- [x] **Verification:** 10 targeted tests in `tests/abiogenesis.test.ts`; full suite of **33 test files, 436 tests passed**, clean `npx tsc --noEmit`, and clean `npm run build`.

**Known Limitations:**

- Evaluates physical and scenario prerequisites only; does not solve kinetic reaction networks, simulate evolving genetic polymers, or claim abiogenesis is solved.
- Does not compute a probability of life; Earth remains `CONFIRMED_BIOSPHERE` (`OBSERVED`) while all non-Earth scenarios remain unconfirmed (`HYPOTHETICAL` / `MODEL`).

---

## 🔮 Future Missions (Outline)

| Mission | Title | Focus |
| --------- | ------- | ------- |
| 008 | Tree of Life | Genetics, evolution, speciation |
| 009 | Ecosystems | Food webs, population dynamics |
| 010 | Awakening | Intelligence, tool use |
| 011 | Civilization | Society, technology, culture |
| 012 | Starfarers | Space colonization, interstellar travel |
| 013 | The Laboratory | Scientific experimentation tools |
| 014 | The Oracle | AI-assisted universe analysis |
| 015 | Multiverse | Branching timelines, universe comparison |

---

## Development Principles

1. **Each mission must leave the codebase better than it found it.**
2. **No mission should break functionality from previous missions.**
3. **Architecture decisions made early must support features planned later.**
4. **Simple models first, refined models later.**
5. **Tests are not optional — they are the foundation of trust.**

---

*The journey is the destination. Each mission brings the universe closer to life.*

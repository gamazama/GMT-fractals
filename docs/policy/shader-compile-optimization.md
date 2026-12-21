# Shader Compile-Time Optimization

🚧 **Evolving** — this is the foundation doc for a multi-session effort to cut PT
shader compile time (cold PT compiles run ~10–20s). Session 1 (2026-06-19)
established the model, the measurement protocol, the research base, and the
backlog. Execution sessions update the backlog status and append measured
results. **No shader code was changed in session 1** — this doc exists to make
the execution sessions efficient.

> **Session 6 (2026-12-18) corrected the cost model for the path tracer:** inside
> its bounce loop straight-line code is NOT a fxc no-op, and fxc does not unroll
> these loops (a `[loop]` attribute changes nothing). The lever it found, one call
> site in an opaque loop, took the boot scene's cold PT compile from 14.8 to 7.2 s
> (§8 L9). Notes marked *Corrected 2026-12-18* say what it superseded below; the
> June text is left as it was.

This is the single authoritative compile-time doc. It folds in: the session-1
diagnostics + numbers, `profiles.ts` (`estCompileMs`/`estimateCompileTime`),
`CompileScheduler.ts`, ADRs 0040/0043/0044/0050/0055, the recent PT ADRs
0068–0072, `docs/BENCH_SHADER_HANDOFF.md`, and four behavioural memories. If you
find a second markdown file restating any of this, fold it here and delete it.

---

## 0. The core insight (read this first)

> **A cold PT compile costs ~11–20s. The *same* shader recompiled from a warm
> cache costs ~50ms.** The cache is ~200–400× cheaper than any compile.

That ratio is the *why*: it proves the cold compile itself is the expensive
thing, and it tells you that the warm path is already nearly free, so all the
cost is in the one-time fxc translation+link of the active shader.

**Scope decision (2026-06-19, user direction): the goal is to optimize the
*shader code itself so a given variant compiles faster* — with the same features
enabled. It is NOT to change defaults / load order / which features are on, and
NOT to engineer around the framework.** Two whole classes of "win" are therefore
out of scope:

- **Config / load-order changes** (e.g. flipping a default feature off so the
  default shader is smaller). That reduces *what gets compiled*, not *how fast a
  shader compiles*. Parked in §8 Appendix.
- **Framework workarounds** — cache-hit gaming, idle pre-warm, parallel-compile
  tuning. They dodge the cost rather than reduce it. Documented as context (§7),
  parked in §8 Appendix.

The work is shader-side: take the GLSL a variant emits and make fxc translate it
faster — **avoid the constructs fxc is slow on (constant-bounded loops it
unrolls, high register pressure), remove genuinely dead/redundant emitted GLSL
within a chunk, and simplify algorithmically** — feature set unchanged, each
change measured cold and reverted if it isn't a win (§5).

A caveat carried from prior sessions: per-compile micro-optimization of *straight-
line* GLSL on a code-reading hunch is low-yield and repeatedly falsified by
measurement (§5.3). "Make the shader compile faster" means **algorithmic +
structural** change (less emitted code, cheaper-to-translate constructs), not
hand-hoisting expressions ANGLE/fxc already optimizes (§4.3).

> **Corrected 2026-12-18 (Session 6):** true where code sits outside loops (most of
> Direct); false inside the path tracer's bounce loop. There a block costs fxc about
> 2.5x what it costs outside the loop, and 5-14x what the same block costs in Direct
> (Layer 3 noise 5.5 s vs 0.4 s, env sampling 5.3 s vs 1.0 s; QMC 3.0 s), and 87 % of
> the PT shader's inlined code sits in loops. The unit of cost there is any inline in
> the loop, and the structural lever is fewer inlines of one body: §8 L9.

---

## 1. The compile pipeline model

### 1.1 "Compile time" is actually three phases

What users perceive as "compile time" is the `IS_COMPILING` true→false window in
[`CompileScheduler.ts`](../../engine-gmt/engine/CompileScheduler.ts). It
decomposes into three distinct costs — **and the current instrumentation only
isolates the first two:**

| Phase | What happens | Timer | Cost (cold) |
|---|---|---|---|
| **gen** | `buildFullMaterial()` assembles the GLSL string (JS, ShaderFactory iterates all features) | `gen=` in the `[Compile]` log | small (tens–hundreds ms) |
| **gpu** | `renderer.compileAsync()` → ANGLE translates GLSL→HLSL→DXBC via fxc, links the program | `gpu=` in the `[Compile]` log | **dominant — the ~11–20s** |
| **first-draw / "unfold"** | driver realizes the program object and does first-draw setup before pixels appear | `firstDraw=` in the two-stage `[Compile]` log (L7, 2026-06-19) | unknown; ANGLE is known to defer D3D program realization to first draw |

The third phase is real (empirically: there's a stall *after* compile before the
first frame draws, and a warm cache collapses it to ~instant alongside the
compile). It corresponds to ANGLE deferring final D3D program/PSO realization to
the first `draw` call — here, the post-swap `pipelineRender()` at
[`CompileScheduler.ts:363`](../../engine-gmt/engine/CompileScheduler.ts#L363).
**L7 (done 2026-06-19) wraps that render in a `tFirstDrawStart/End` timer and
appends `firstDraw=…ms` to the two-stage log line**, so the protocol can now
attribute fxc (`gpu=`) vs first-draw separately. Note: `firstDraw=` is emitted on
the **two-stage** path only — the single-stage path returns before the post-swap
render and has no isolated unfold phase.

> **L7 finding (2026-06-19, D3D11/ANGLE, session-2 machine):** across the full
> per-switch sweep, **`firstDraw` measured ~0–2ms** — i.e. the post-swap unfold
> is effectively free, and **the entire cold cost lives in `gpu=`**. The
> `compileAsync` call already runs a dummy render on the scratch scene, which
> realizes the D3D program/PSO *during* the `gpu=` window; by the time the
> post-swap `pipelineRender` draws to the real target the program is already hot.
> So the "third phase" the model hypothesized is, on this path, absorbed into
> `gpu=` (compileAsync), not deferred to first draw. **Practical consequence:**
> `gpu=` is the honest, complete cold-compile cost — optimize against it; don't
> chase first-draw.

> **Corrected 2026-12-18 (Session 6):** on the owner's machine `gpu=` runs above the
> bare compile of the same source: the boot scene's PT `gpu=` read 16.9 s against a
> bare cold compile of 15.0 s (shader-bench, a fresh headed Chrome per compile), and
> 7.7-8.0 s against 7.2 s after Session 6 — about 8-12 %, scaling with the compile, not
> a fixed cost. Pausing the render loop does not change it, nothing else compiles in
> the window, and three's 10 ms readiness polling and its source wrapping (+0.08 s)
> do not explain it; the rest is unattributed. Attribute with the bare paired compile
> (§5.2.1), confirm with `gpu=`.

### 1.2 The two-stage strategy (ADR-0040)

[`CompileScheduler.perform()`](../../engine-gmt/engine/CompileScheduler.ts#L172)
picks one of three strategies (`@see` ADR-0040):

- **`keepCurrent`** — already compiled + parallel-compile available + same
  formula. Keep the live shader on screen; build the new one async; hot-swap.
  Modular uniform sync deferred until *after* `swapFullMaterial` (syncing during
  the async window corrupts the still-rendering old shader's slot map — load-
  bearing invariant, [`CompileScheduler.ts:70-73`](../../engine-gmt/engine/CompileScheduler.ts#L70)).
- **`twoStage`** — first boot or formula change. Emit a lighting-off **preview**
  material (`compilePreview`, compiles <1s because fxc DCEs the formula copies
  out of the lighting paths), show "Loading Preview…", then compile the full
  material async on a hidden scratch scene and hot-swap.
- **`singleStage`** — no parallel compile (Firefox exposes the extension but
  compiles synchronously, so it's force-detected and downgraded) or lighting
  already off. One synchronous compile; viewport freezes for the duration.

The async compile runs `renderer.compileAsync(scene, camera)` on a reused
fullscreen-quad scratch scene
([`CompileScheduler.ts:304-328`](../../engine-gmt/engine/CompileScheduler.ts#L304)),
with a `renderer.compile()` sync fallback. A **generation counter** discards
in-flight compiles superseded by a newer one.

### 1.3 The canonical instrumentation (do not remove)

```
[Compile] Two-stage: 13459ms (Mandelbulb, gen=42ms, gpu=13366ms, firstDraw=110ms)
[Compile] Single-stage: 5200ms (GreatStellatedDodecahedron)
```

Emitted at [`CompileScheduler.ts:368`](../../engine-gmt/engine/CompileScheduler.ts#L368)
(two-stage) and [`:271`](../../engine-gmt/engine/CompileScheduler.ts#L271)
(single-stage), both marked "do not remove" — the diagnostics (§6) and
`debug/bench-shader.mts` parse these lines. Also: `CompileScheduler.lastDuration`
(seconds), `FRACTAL_EVENTS.COMPILE_TIME`, and `engine.lastCompileDuration`
(getter delegating here).

### 1.4 How shaders are assembled (compile-cost surface)

- **17-position assembly** (ADR-0043): `ShaderFactory.generateFragmentShader`
  iterates the feature registry and calls every feature's `inject()`
  **regardless of enabled state**; disabled features MUST emit empty stubs.
  `@see` [`ShaderFactory.ts`](../../engine-gmt/engine/ShaderFactory.ts),
  [`ShaderBuilder.ts`](../../engine-gmt/engine/ShaderBuilder.ts).
- **Compile-gated `#define`s** are the only mechanism for cutting code out of a
  variant. The PT path emits `PT_ENABLED`, `PT_ENV_MIS`, `PT_ENV_MIS_IS`,
  `PT_NEE_ALL_LIGHTS`, `PT_AREA_LIGHTS`, `PT_SOBOL_BOUNCE` from
  [`features/lighting/index.ts`](../../engine-gmt/features/lighting/index.ts);
  the gated bodies live in
  [`shaders/chunks/pathtracer.ts`](../../engine-gmt/shaders/chunks/pathtracer.ts).
  A gate only costs compile time **when its chunk is in the active shader**.
- **PT and Direct are mutually exclusive shaders** (`isPathTracing` if/else in
  `lighting/index.ts`). All the PT compile cost is invisible to the default
  Direct experience.
- **Compile vs runtime split** (ADR-0050 modular slot-order parity; ADR-0055
  `panelConfig` compile/runtime UI split): a feature param either recompiles
  (`onUpdate:'compile'`, discrete mode toggles) or flips a uniform at runtime
  (sliders). See §4 — this split is a hard constraint, not a tuning knob.

---

## 2. Measured cost facts (cold, D3D11/ANGLE, session-1 machine)

All numbers are **cold `gpu=` compile ms** unless noted. Methodology in §5.

### 2.1 Cold vs cached

| | Cost | Source |
|---|---|---|
| Cold PT compile (Mandelbulb) | ~11.3s | measure-pt-compile |
| Cold PT compile (Great Stellated Dodec.) | ~15.5–16s | measure-pt-compile |
| **Warm-cache recompile of the same shader** | **~50ms** | Chrome GPU program disk cache |
| Direct shader (no PT) | ~unaffected by all PT work | mutually-exclusive shader |

### 2.2 The session-1 PT default change (cold toll)

Defaults changed to `ptReflMode = 2` (Env MIS+IS) and `ptSobolBounce = on`:

| Formula | old (MIS off, Sobol off) | new (MIS+IS, Sobol on) | toll |
|---|---|---|---|
| Mandelbulb | 11366ms | 13459ms | **+2093ms (18%)** |
| MixPinski | 17259ms | 20357ms | **+3098ms (18%)** |
| GreatStellatedDodecahedron | 16013ms | 20088ms | **+4075ms (25%)** |

### 2.3 Per-switch marginal cold cost (Mandelbulb baseline 10341ms)

| Switch | marginal cold cost |
|---|---|
| **Env MIS+IS (reflMode=2)** | **+2579ms** ← biggest default-on cost |
| Area lights | ~~+2027ms~~ → **+345–977ms after ADR-0074** (session 3 single-march fix) |
| Env MIS (reflMode=1) | +1361ms |
| NEE all lights | +832ms |
| **Sobol bounce** | **+23ms (≈free)** |

The `+IS` (CDF importance-sampling) half of Env MIS+IS alone is ~1.2–2.4s
(2579 − 1361). On Great Stellated the same switches scale up roughly with
baseline (Env MIS+IS +7274ms on a 15140ms baseline).

> ⚠ **One session-1 switches run was contaminated** (thermal/contention): it
> reported "Sobol +2865ms" and "NEE +2828ms" on Great Stellated — Sobol is
> ~free, so that whole run is discarded. This is *why* the protocol uses a
> known-free control (§5).

### 2.4 ADRs 0068–0072 and the toll

These are the recent PT quality ADRs (VNDF reflections, env `textureLod` blur,
procedural-sun NEE, soft-knee firefly, camera-blur sky). Each ADR's "zero
compile cost" note is **scoped to the default/Direct branch only** — the work was
done in the PT branch, so it is *not* compile-neutral there; it is a contributor
to the PT default-change toll in §2.2. Read them as the *context* for why the PT
shader got more expensive (and as the code whose GLSL the shrink work in §8
targets), not as a backlog of features to remove.

### 2.5 Full per-switch cost map (cold, session-5 machine, 2026-06-19)

The complete decomposition of *every* PT-relevant compile switch, measured as a
clean marginal over a **minimal PT baseline** (PT on, cheapest Hard shadows, all
quality gates off), one switch flipped at a time. Tool:
[`debug/measure-pt-costmap.mts`](../../debug/measure-pt-costmap.mts) (§6).
Sobol control clean (MB −10ms). **This machine baselines ~1.8× faster than
§2.1–2.3's** (Direct ~1.8s, PT-min ~5.3s) — read the *marginals and the ratios*,
not the absolutes; ~1s noise floor still applies, so the sub-second rows are
"negligible," not precise.

| Switch (`#define`) | Marginal — Mandelbulb | Marginal — Gt. Stellated | Class |
|---|---:|---:|---|
| **PT module** (Direct→PT, `RENDER_MODE_PATHTRACING`) | **+3515ms** | **+4414ms** | **structural** |
| **Env MIS + IS** (`ptReflMode`=2, `PT_ENV_MIS_IS`) | **+1683ms** | **+1873ms** | **expensive** |
| **Env MIS** (`ptReflMode`=1, `PT_ENV_MIS`) | **+1122ms** | **+1177ms** | **expensive** |
| Area lights (`PT_AREA_LIGHTS`) | +389ms | +221ms | moderate |
| Shadow tier Hard→Lite Soft (`SHADOW_QUALITY`) | +314ms | +334ms | negligible |
| Shadow tier Hard→Robust Soft | +301ms | +193ms | negligible |
| NEE all lights (`PT_NEE_ALL_LIGHTS`) | +77ms | +247ms | negligible |
| Sobol bounce (`PT_SOBOL_BOUNCE`) — *control* | ~0ms | ~0ms | free |
| Soft Shadow Jitter (`ptStochasticShadows`) | **0ms** | **0ms** | free† |
| Shadows OFF (vs Hard, `DISABLE_SHADOWS`) | −537ms | −478ms | — |
| **MAXIMAL (all on)** | **8421ms** | *(harness miss)* | total |

**Derived:** the `+IS` (CDF importance-sampling) half of Env MIS+IS alone =
+561ms MB / +696ms GSD (MIS+IS − MIS) — matches §2.3's "the +IS half is the
irreducible hog." Maximal − minimal = +3129ms MB vs sum-of-marginals +3886ms →
mild **sub-additivity** (gates share infrastructure when co-enabled), so summing
marginals slightly *over*-estimates a multi-gate config.

**Load-bearing findings:**
1. **The cost is bimodal.** Only three switches are user-perceptible (>1s): the
   PT-core toggle itself (~3.5s, unavoidable for PT) and the two **Env-sampling
   modes** (MIS +1.1s, MIS+IS +1.7s). *Everything else* — Area lights, NEE-all,
   Sobol, Soft Shadow Jitter, and the entire shadow-algorithm tier — is **sub-
   second** (most sub-noise). The Env-sampling mode is the *only* PT quality knob
   worth a compile-cost hint / preset gating.
2. **The shadow-*algorithm* tier is NOT a compile lever** (~+300ms Hard→Lite≈
   Robust, sub-noise). This **contradicts the old `estCompileMs` 500/1500/3000
   ladder** (§3) — those were ~5–10× high. The shadow *march* lives in the PT
   module base (the +3.5s); the penumbra-quality upgrade on top is cheap.
3. **† Soft Shadow Jitter (`ptStochasticShadows`) has zero standalone compile
   cost** — it changes the shader *only* via the area-light path
   (`areaLightsActive = areaLights && stochasticShadows`,
   [`lighting/index.ts:447`](../../engine-gmt/features/lighting/index.ts#L447)),
   and ADR-0074 folds it into the single area-light march. Toggling it without
   Area Lights on is a no-op (no recompile).
   > **Update 2026-06-20 (compile→runtime; finding partly superseded):** the
   > `areaLightsActive` compile-gate is **removed**. The jitter ALU is now
   > compiled in by `ptStochasticShadows` ALONE and toggled purely at RUNTIME via
   > `uAreaLights` — a SINGLE shadow march handles both states (jitter just
   > perturbs the ray direction; hard = soft with high k). See the JSDoc atop
   > [`pbr.ts`](../../engine-gmt/shaders/chunks/lighting/pbr.ts) /
   > [`pathtracer.ts`](../../engine-gmt/shaders/chunks/pathtracer.ts). The PT cost
   > map previously *under-counted* the jitter ALU (it set `ptStochasticShadows`
   > without `areaLights`, so the gate fell through); both cost maps are corrected
   > and a runtime-toggle PASS/FAIL probe was added to `measure-direct-costmap.mts`.
4. **Cross-formula scaling ≈ 1.1–1.3×** (GSD/MB: PT module 1.26×, Env MIS+IS
   1.11×). For estimation: scale the PT-module base by a formula-complexity factor;
   the gate marginals are roughly formula-stable adders.

### 2.6 Direct-render cost map (cold, session-5 machine, 2026-06-19)

The Direct twin of §2.5 — Direct (`renderMode 0`) is the **default** experience and
a separate, mutually-exclusive shader (§1.4), never decomposed until now. Marginals
over a minimal Direct baseline (Direct on, no shadows/reflections/AO/glow,
Blinn-Phong), one switch at a time. Tool:
[`debug/measure-direct-costmap.mts`](../../debug/measure-direct-costmap.mts).
Control = `Reflections: Env Map` (annotated 0) — clean (MB +1ms, GSD −5ms).

| Switch | Marginal — Mandelbulb | Marginal — Gt. Stellated | Class |
|---|---:|---:|---|
| **Reflections: Raymarched** (`REFL_MODE_RAYMARCH`) | **+1505ms** | **+2042ms** | **the one hog** |
| Reflections: Full (Raymarched + `bounceShadows`) | +1547ms | +2026ms | (bounceShadows ≈ free) |
| Glow: Fast (`glowQuality`=1) | +635ms | +774ms | moderate |
| Shadows: Full (stochastic jitter, areaLights on) | +265ms | +433ms | negligible |
| Shadows: Soft (`shadowAlgorithm`=0) | +263ms | +441ms | negligible |
| Shadows: Hard (`shadowAlgorithm`=2) | +212ms | +396ms | negligible |
| Glow: Color (`glowQuality`=0) | +205ms | +198ms | negligible |
| AO on / AO + stochastic | +144 / +155ms | +218 / +214ms | negligible |
| Cook-Torrance (`specularModel`=1) | +6ms | +29ms | free |
| Reflections: Env Map — *control* | +1ms | −5ms | free |
| Direct **minimal baseline** | 1162ms | 1389ms | — |
| **MAXIMAL (all on)** | **4403ms** | **6405ms** | total |

**Load-bearing findings:**
1. **Direct is bimodal too — only ONE switch is >1s: Raymarched reflections**
   (+1.5–2.0s). It's a *second full DE march* in the shading path, so it's the
   Direct analogue of the PT area-light second-march that ADR-0074 folded — **the
   prime candidate for a Direct structural pass** (does the reflection march
   re-inline `map`/`DE_Dist` that the primary trace already computed?). NB it's a
   power-user feature; the default is Env Map / Off (both free), so the *default*
   Direct compile has no >1s switch at all.
2. **Maximal Direct (4.4s) < minimal PT (5.3s)** — Direct is genuinely the cheap
   path end-to-end.
3. **All three Direct shadow tiers cost the same** (Hard +212/+396 ≈ Soft +263/+441
   ≈ Full +265/+433, sub-noise) — confirms the §2.5 PT finding. **The "Full" tier
   (stochastic jitter) is NOT a no-op** — it emits a real per-light *jittered
   area-light sampling* path (`GetHardShadow` offset-sampling, [`pbr.ts:77`](../../engine-gmt/shaders/chunks/lighting/pbr.ts#L77)),
   gated on `stochasticShadows && areaLightsActive` — so it changes the light
   *blending*, it just costs nothing extra to compile vs soft. (An earlier
   measurement read it as a no-op only because that baseline left `areaLights`
   off, so the gate fell through to the plain soft branch.) Net: the shadow tier
   is not a *compile* lever in either render mode, but Full **is** a real
   quality/blend upgrade.
   > **Update 2026-06-20:** the `areaLightsActive` gate is gone — the jitter ALU
   > now compiles on `ptStochasticShadows` alone and `areaLights` is a runtime
   > uniform (compile→runtime; see the §2.5 finding-3 update). This Direct
   > measurement still stands (it had `areaLights:true`, so it counted the jitter
   > ALU correctly); only the *gating wording* above is superseded.

   **Tier-wiring fix (session 5):** the viewport quality
   tiers set `ptStochasticShadows` but had been missing the *second* required flag
   `areaLights` (default false, gated behind `ptStochasticShadows`) — so the
   shipped "Full" tier silently delivered plain soft, not jitter. The
   `SUBSYSTEM_SHADOWS` "Full" and `pathtracer` Balanced/Full tiers now set
   `areaLights: true` (compile-neutral; `areaLights` gates only the shadow jitter,
   not PT sphere lights = `ptAreaLights`). **Conclusion for the open UX question: defaulting to
   Full (soft + jitter) shadows from Balanced up costs nothing over Hard at
   compile time and gives better blending — safe and strictly better in both
   render modes.**
4. **The Direct `estCompileMs` annotations are wildly off** (worse than PT's were):
   Raymarched 7500→~1500-2000 (~4× high), `bounceShadows` 4500→~50 (~free,
   ~100× high), Cook-Torrance 400→~20 (~free). And **Fast Glow reproducibly costs
   *more* than Color Glow** (+635/774 vs +205/198) — the reverse of its annotation
   (Fast 200 / Color 400); worth a glow-chunk look. Refresh in L6.

### 2.6.1 Raymarched-reflection structural pass — compile-tight (no free fold)

Investigated the one Direct hog (Raymarched reflections, +1.5–2s) for an
ADR-0074-style duplicate-march fold. Dumped the maximal Direct shader
([`debug/dump-direct-shader.mts`](../../debug/dump-direct-shader.mts)) and
censused; then localized by temporarily stubbing the reflection-hit surface shade.

- **The reflection does a genuine *second surface shade*, not a duplicate.**
  `traceReflectionRay` ([`reflections/shader.ts:57`](../../engine-gmt/features/reflections/shader.ts#L57))
  marches a *distinct* ray with `DE_Dist` (already geometry-only, runtime-`[loop]`-
  bounded), then `getSurfaceMaterial` + `calculatePBRContribution` + `GetAO` shade
  the reflected hit. None of it duplicates the primary trace (`map()` is inlined
  only in the primary march; the reflection uses `getTextureColor` on zero trap
  data → gradient default, already lean). The full `DE()` coloring wrapper is
  uncalled → already DCE'd. **No ADR-0074 duplicate, no ADR-0075 runtime double-
  branch** (the reflection's `getSurfaceMaterial` passes a *constant* `highQuality
  = false` → fxc already DCEs to the 4-tap `GetFastNormal`).
- **Localized hog (within-run A/B, control clean):** stubbing the reflection's
  `getSurfaceMaterial` dropped the Raymarched marginal **+1505 → +612ms** — so the
  reflection-hit surface shade is **~893ms ≈ 60%** of the cost, and it's the
  **4-tap `GetFastNormal`** (4 `DE_Dist`/`mapDist` geometry marches at the hit,
  ~223ms each). The remaining ~612ms is the reflection march + `GetAO` + lighting +
  env fill.
- **Verdict: compile-tight, like NEE (§8-L4).** The dominant cost is the 4 geometry
  marches for the reflected-surface normal — *genuine necessary work*, irreducible
  without a **quality tradeoff** (fewer normal taps → the documented diagonal-skew
  artifact [`GetFastNormal`](../../engine-gmt/shaders/chunks/lighting/shading.ts);
  or skip the reflection `GetAO`). fxc inlines `getSurfaceMaterial` per call-site
  and GLSL can't force `[noinline]`, so the second shade can't be shared. **No free
  structural win shipped.** Any cut here is an owner quality decision, not a
  compile-neutral fold.

  > **Superseded for the post-overhaul body:** the ADR-0094/95/96 reflection
  > overhaul (2026-07-10) replaced this march + shade; the current cost map and a
  > NEW fxc pathology finding are in §2.6.2. The verdict above still applies to
  > the 4-tap normal share of the cost.

### 2.6.2 Reflection-overhaul regression + the fxc outer-loop pathology (2026-07-10, owner machine)

The ADR-0094/95/96 reflection overhaul (faithful marcher + candidate recovery +
multi-bounce + env/fog fill) regressed the default Raymarched cold compile
**~4.4s (published) → ~42s** — caught pre-publish and fixed the same day. Owner
machine ≈1.9× slower than the §2.6 session-5 machine (Direct minimal 2404ms vs
1162ms); compare marginals via that scale, not absolutes.

**Root cause (measured, hypotheses falsified in order):**

| Probe | Result | Conclusion |
|---|---|---|
| Isolated toggle AND 4-param UI cascade | exactly **1** `[Compile]` line each (~42s) | NOT multiple compiles — the doubled `[ConfigManager] Rebuild` console lines are change-detection logs; the generation counter coalesces to one `compileAsync` |
| Reflection-march bound 128→32 | flat (43.7s → 46.4s) | the inner march is NOT unrolled (still `[loop]`) |
| **Bounce `for`-wrapper removed, body identical** | **42s → 8.0s** | **the wrapper is the regression** |

**The pathology:** wrapping a body that inlines a `[loop]`-bounded `DE_Dist`
march in an outer `for` makes fxc's translation of the region ~5× more
expensive, **worst at trip-count 1** (`MAX_REFL_BOUNCES = 1`: +34s) and cheaper
at 2–3 (~+11.4s) — so it is not classic unrolling (cost is not ∝ trip count).
This is a NEW cost-model fact alongside §7.3: **never wrap a heavy-inline body
in a constant-bounded outer loop when the common case is one trip — emission-gate
the wrapper instead** (fix shipped: `getReflRaymarchShading(multiBounce)` in
[`reflections/index.ts`](../../engine-gmt/features/reflections/index.ts) emits
the loop only at `bounces ≥ 2`; the single-bounce form is behaviour-identical
since the continuation code is dead at 1 bounce).

**Post-fix reflection cost map** (cold `gpu=`, Mandelbulb, 2 passes, min/median
coherent, no fallbacks; tool: `debug/scratch/measure-reflection-compile.mts` — a local
scratch script, not in the repository (`debug/scratch/` is gitignored), so the numbers below
cannot be re-run from a fresh checkout):

| Config | cold gpu= | marginal |
|---|---:|---|
| Reflections off (Direct minimal) | 2404ms | anchor |
| **Raymarched, bounces=1 (default)** | **8173ms** | **+5.8s over off** (was 43.7s pre-fix) |
| Raymarched bounces=2 / 3 | 19508 / 19592ms | **+11.4s step** for the loop; 2→3 = +84ms (free) |
| + accurateColors (one `DE()` at march exit) | 8970ms | +0.8s (≈noise floor) |
| + refineEnabled (bisection in both marchers) | 9193ms | +1.0s |
| + bounceShadows | — | ≈free (canonical costmap: +0.6s) |

The remaining +5.8s raymarched marginal (vs pre-overhaul +1.5s on a ~1.9×
faster machine ≈ +2.9s here) is the overhaul's legitimate ~2× body growth
(faithful-march state + recovery + doubled `GetEnvMap`+bicubic env fill) — a
quality-path cost the owner accepted. `estCompileMs` annotations recalibrated;
`sumParamCompileMs` gained int-param support (flat step above default) so the
`bounces` cost is actually counted.

**Protocol notes (new):**
- **Same-process anchors can silently in-process cache-hit**: `refl-env` read
  22ms because its emitted source matched an already-compiled shader in the
  process (`--disable-gpu-shader-disk-cache` does not disable ANGLE's in-memory
  program cache). Use an anchor whose source is guaranteed distinct.
- **Console `Rebuild` lines ≠ compiles.** Count `[Compile]` lines (each = one
  real `compileAsync`) when diagnosing "it compiles N times" reports.

#### §2.6.2.1 Optimization pass (same day) — 8.2s → 5.0s, features unchanged

Owner rejected the residual +5.8s marginal; a localize-then-fix pass (stub one
suspect → cold oneshot → revert, per §5) partitioned it:

| Probe (stubbed) | cold gpu= | share |
|---|---:|---|
| — baseline (post-gate b1) | 8277ms | — |
| fogRadiance's env sample (P2) | 4933ms | **fog chain ~3.3s** — full env body inlined per `applyEnvFog`/fog site (~8 instances) |
| bicubic in GetEnvMap (P8) | 5787ms | **bicubic ~2.5s** — inlined 2× per env-body instance (overlaps P2) |
| reflected-hit surface shade (P7) | 6639ms | **~1.6s** — the §2.6.1 4-tap-normal share, scaled |

Three structural fixes shipped (features + defaults unchanged):
- **F1 — single image-sample site in the env body** (`envImageSample`): the
  bicubic mix was duplicated in both `uEnvAvgColor` branches → every instance
  carried it twice. One call site now; also shrinks the reflections-off shader
  (2404→2090ms).
- **F2 — `baseFilter=false` constant on the fog path** (`envSampleCore`): fxc
  DCEs the bicubic out of every `fogRadiance` inline — it was runtime-dead there
  (fogRough ≥ 0.5 → lod ≥ 1). F1+F2 = −1.2s.
- **F4 — one `fogRadiance(reflDir)` per pixel for the reflection block** (7 fog
  inlines → 1; `sampleMissEnvPre` carries the hoisted value) = −1.15s. Scoped
  approximation documented in ADR-0097 update #5; fog-off bit-exact.
- **F3 — single `sampleMissEnvPre` site in the single-bounce form**
  (`mix(miss,hit,fade) ≡ hit·fade + miss·(1−fade)` → one weighted epilogue call;
  halves the inlined `sampleMiss` bodies) = −0.9s.

**Post-optimization matrix (cold gpu=, Mandelbulb):** off 2090 · **raymarched b1
5026 (+2.9s marginal — published-parity)** · b2/b3 10191/10785 (bounce step
+5.2s, was +11.4s) · accurateColors +540ms · refine +625ms. Runtime p50 on the
identical mirror-scene uniforms: 9852µs vs 10147µs pre-opt (no regression;
within noise). Annotations recalibrated (Raymarched 2900, bounces 5200,
accurateColors 600).

> **Update (same day): Direct multi-bounce REMOVED entirely** (ADR-0096 update
> #2) — the +5.2s bounce step and the FPS ladder (b1+shadows +39%, b2 +75%, Full
> tier 2.3×) priced it out vs PT's existing bounce recursion. The b2/b3 rows
> above and the `bounces 5200` annotation are historical; `sumParamCompileMs`'s
> int-param step rule was removed with its only consumer.

**Lesson (extends the §8-L5 "inline unit" model):** the unit of compile cost is
the *transitively inlined body instance*. A helper that calls a heavy function
(`applyEnvFog → fogRadiance → env sample`) multiplies that body by its OWN call
count — hoist one sample into a local and pass it (or pass a constant flag the
callee can DCE on) instead of calling through at every site. The remaining
irreducible reflection cost is the §2.6.1 verdict (4-tap normal at the hit,
~1.6s) — a quality tradeoff, not a structural one.

### 2.6.3 Volumetric scatter measured (2026-07-10, owner machine)

Same treatment for `volumetric.ptVolumetric` (annotation was speculative 5500).
Compile (cold `gpu=`, Mandelbulb, 2 passes, spread ≤12ms): marginal **+1557ms
with shadows compiled** (the honest god-ray config; annotated 1600), +674ms with
the shadow stub — the ~880ms difference is the `GetHardShadow` inline in the
per-step light loop. **No fxc pathology** — the runtime-capped `MAX_LIGHTS` loop
inside the trace `[loop]` compiles fine (unlike the reflection bounce wrapper,
§2.6.2), so nesting per se is not the trigger; the trip-1 constant outer wrapper
was.

FPS (p50 720p, RTX 2070, 3-point-light scene, steady-state `--blend-factor=0.5`
— new bench-shader flag, the volume body clamps sampling during interaction):
not-compiled 2.16ms · **compiled-but-runtime-off 4.75ms (2.2×)** · density
1-light 28.5ms · 3-light 74.6ms (linear) · emissive-only 5.9ms · quality
1/128→1/8 = 20.4→74.6ms; nav clamp verified (37.2ms). The **runtime-off toll is
register pressure**, not the uniform branch (enabled-with-zero-density measures
identical) — the compiled body inflates the trace loop's allocation; only the
compile toggle truly turns it off. Probe snapshots: `debug/vol-shaders/`; tools:
`debug/scratch/measure-vol-compile.mts`, `dump-vol-shaders.mts`,
`bench-vol-fps.sh`.

[`profiles.ts`](../../engine-gmt/features/engine/profiles.ts) has
`estimateCompileTime(state)` (≈L161–196): `BASE_COMPILE_MS = 4200` plus a sum of
per-param `estCompileMs` annotations for enabled `onUpdate:'compile'` params. It
feeds the Engine panel's predicted-compile-time readout.

**It under-counted PT switches badly — recalibrated to measured cold (L6, 2026-06-19):**

| Switch | old `estCompileMs` | measured cold | now annotated |
|---|---|---|---|
| `ptReflMode` Env MIS+IS | 650ms | ~2579ms (~4× low) | **2579ms** |
| `ptReflMode` Env MIS | 250ms | ~1361ms (~5× low) | **1361ms** |
| `ptAreaLights` | 600ms | ~2027ms (~3× low) | **2027ms** |
| `ptNEEAllLights` | *(unannotated)* | ~832ms | **832ms** |
| `ptSobolBounce` | 50ms | ~23ms | **25ms** |

> **Update 2026-12-21:** `ptAreaLights` (True Area Lights) is gone (ADR-0153): every Point has a Size,
> and the sized-light code is always compiled in path tracing, +0.18 s cold on the boot scene (paired,
> n = 8), counted in `ptEnabled`'s estimate. `ptReflMode` and `ptSobolBounce` went earlier (ADR-0143).

The session-1 default change was annotated ~+700ms; the real cold toll was
+2–4s. The *direction* was PT-specific: `BENCH_SHADER_HANDOFF` shows the
Direct-scene base compiling *faster* than its estimate, so this was not a blanket
error — the annotations were calibrated for Direct and under-counted PT. The PT
switches now carry their measured marginal costs. `BASE_COMPILE_MS` was kept at
4200 (confirmed: 4200 base + ptEnabled 1500 + Robust shadows 3800 ≈ 11000 est vs
10341 measured PT baseline — within formula/noise variance). Refresh these as
L5/L4 wins land.

---

## 4. Hard constraints (non-negotiable — design within these)

From behavioural memories + ADRs. These bound the solution space; a lever that
violates one is out.

1. **Sliders stay runtime; only discrete mode toggles may compile-gate.**
   (`feedback_no_compile_gate_realtime`, ADR-0055.) A continuous control that
   recompiles mid-drag = ~3s stall per tick = broken UX. No `#define`-gating of
   any UI knob value.
2. **No variant cache / pre-baked permutation matrix.** ~20+ toggles × 2–3
   states each → >1024 combos × 3–6s each = unworkable to pre-build.
   (`feedback_no_compile_gate_realtime`.) Cache-*hit* maximization (deterministic
   source → Chrome program cache, §7) is a different thing and is allowed.
3. **ANGLE/D3D11/fxc is smarter than a code-reading audit assumes.**
   (`feedback_angle_d3d11_optimizer`.) LICM is aggressive, CSE catches
   `mix(x,y,0/1)`, uniform branches are predicated, DCE is excellent, and
   *define-bounded loops are already emitted `[loop]` (not unrolled)*. Manual
   hoists/conditional-wraps/constant-lowering are **no-ops**. Only *algorithmic*
   changes (early-outs, function swaps, IR shrinkage) and *removing emitted code*
   move the needle. ~4 of ~18 audited items were real wins.

   > **Corrected 2026-12-18 (Session 6):** two parts of item 3 are wrong. (a) ANGLE
   > emits `[loop]` (HLSL `LOOP`) only on a loop whose call graph has a gradient op;
   > in the PT shader no loop has one since 38555856 (the GPU sky bake), and before
   > that only the bounce loop did. fxc does not unroll these loops either way (the
   > DXBC keeps every `loop`), and adding `[loop]` measured +0.10 ± 0.02 s (bounce
   > loop) and -0.28 ± 0.32 s (every loop): not a lever. (b) Hoists and CSE are fxc's
   > job outside loops; inside the PT bounce loop the number of inlines of a body is
   > the cost, and routing repeated calls through one call site is the biggest
   > structural win found (§8 L9).
4. **Benchmark on the real GPU (`--gpu`/headed Chrome + `--use-angle=d3d11`),
   not headless SwiftShader.** (`feedback_gpu_over_cpu_render_tests`.) CPU adds
   hours; relative metrics are identical but absolute compile timing is
   meaningless on the CPU rasterizer. One canonical scene suffices.
5. **`webglCompile` is the only fully-honest automated gate.**
   (`feedback_shader_testing_gates`.) It catches namespace collisions, missing
   uniforms, rewriter-prefix gaps — every compile-time failure. Numeric
   render-correctness gates are weak; validate correctness in-app/visually.

---

## 5. Measurement protocol (measure → attribute → validate)

The methodology the execution sessions run. Built on the diagnostics in §6.

### 5.1 Measure (cold, attributable)

- **Measure COLD.** The Chrome GPU program disk cache makes a *repeat* of the
  same shader ~50ms and lie. Launch with `--disable-gpu-shader-disk-cache`, and
  **compile each variant exactly once per process.** old/new and each switch are
  *distinct* shaders (different `#define`s) so each first compile is genuinely
  cold; never average repeats of one variant.
- **Use `--use-angle=d3d11`, headed Chrome.** This is the production ANGLE
  backend. Headless SwiftShader timing is meaningless (constraint §4.4).
- **Read `gpu=` from the `[Compile]` log**, not the wall-clock window — the
  window includes preview + RAF yields + first-draw. `gpu=` isolates the fxc/link
  cost (the dominant phase). The diagnostics already parse this.
- **Suppress throttling:** `--disable-renderer-backgrounding`,
  `--disable-background-timer-throttling`,
  `--disable-backgrounding-occluded-windows` (the scripts set these).

### 5.2 Attribute (deltas, not absolutes)

- **Use within-run deltas.** Baseline noise (thermal/contention) is correlated
  within a run; switch-minus-baseline cancels it. Absolute ms drifts run-to-run.
- **Noise floor ≈ 1s** on cold compiles. **Treat sub-~1s differences as noise.**
- **Keep a known-free control** (Sobol, +23ms). If the control reads non-zero
  (e.g. "+2865ms"), the whole run is contaminated — **discard it** (§2.3).
- **Isolate one switch at a time** (measure-pt-switches): baseline + each gate
  alone. The delta is that gate's marginal cost.

### 5.2.1 Resolving below the 1s noise floor (paired reps)

Added 2026-09-01 after the noise floor above bit twice in one session, in both
directions. A single cold delta — or a median of three — cannot see a change
smaller than about a second, and `estCompileMs` values are often in that range.

When you need a number below the floor, **interleave the two variants and pair
the reps**, one fresh browser process per compile so every repetition is
genuinely cold (this does not conflict with §5.1's "never average repeats of one
variant", which is about repeats *within* a process hitting the program cache).
Then report the mean paired difference with its SEM and a t-test, not medians.

Two worked results from that session, same machine, same hour:

| change | median of 3 | paired, n=7 | verdict |
|---|---|---|---|
| bicubic `texture()` -> `textureLod(...,0.0)` | +407ms | mean **-28ms**, SEM 224, t=-0.13, CI -576..+520 | no cost |
| reflections `coneAA` (one extra `GetNormal`) | +954ms | mean **+1541ms**, SEM 119, t=12.9, CI 1249..1832 | real |

The median-of-3 was wrong both times: it invented +407ms for a change that costs
nothing, and understated a real +1541ms by 40%. Two independent 7-rep runs of the
first change gave median deltas of +175ms and **-284ms** — opposite signs, which
is what a true zero looks like at this noise level. Pairing collapsed the SEM to
~120-220ms, which is what makes sub-second effects legible at all.

Harness pattern: the launch args from `debug/measure-direct-costmap.mts`
(`--use-angle=d3d11 --disable-gpu-shader-disk-cache` + the throttling
suppressors), and the compile+link+`LINK_STATUS` timing from
`shader-bench.html` — the status query MUST be inside the timed region, since
ANGLE defers HLSL translation until then.

Note `npm run bench:shader` does **not** pass `--disable-gpu-shader-disk-cache`,
so the `compileTiming` it prints can come back warm. It is a runtime benchmark;
do not read compile numbers off it.

### 5.3 Validate (falsify before believing)

- **Always measure before/after; revert non-wins immediately.** A session-1
  hypothesis that the CDF binary-search loop unroll was the `+IS` hog was
  **falsified** — the cost is the straight-line trig + ~8 texture fetches +
  `sampleEnvAtCDFMip`, not the loop (which is already `[loop]`-bounded). Do not
  micro-optimize straight-line GLSL on a code-reading hunch (constraint §4.3).
- **Gate correctness on `webglCompile`** (constraint §4.5) + a visual check;
  numeric headless gates are unreliable.
- **For render-quality regressions** (any lever that changes output): bench
  against `BENCH_SHADER_HANDOFF` thresholds (PASS ≤0.5 MAE & ≤8 max).

### 5.4 Known environment pitfall (Windows)

`debug/runWithServer.mts` dies with `spawn EINVAL` on Windows. **Start
`npm run dev` separately**; the diagnostics wait for the port. They connect to
`localhost` (Vite binds `::1`/IPv6 on Windows), not `127.0.0.1`.

### 5.5 Render-perf side-metric: accumulated-frames FPS (secondary)

Compile time is the focus, but a GLSL change can also move *per-frame* render
cost. Both `measure-pt-*.mts` now report **accum-fps** alongside each compile so
wins/losses there surface too (added 2026-06-19).

- It measures the rate **progressive accumulation samples** are produced
  (`window.__gmtProxy.accumulationCount`, synced every `FRAME_READY`), **not a
  RAF-frame count** — the older raf-frame telemetry predates the progressive
  renderer and is meaningless for convergence throughput.
- **The scene must not converge during the window.** The default `sampleCap` is
  **64** → the PT image converges and the worker *halts* tracing within ~1s, so a
  passive window reads 0. The harnesses raise the cap
  (`__store.getState().setSampleCap(99999)`) once after boot so accumulation runs
  continuously; a fixed window then reads the steady rate. A short pre-roll waits
  for frames to flow so the window doesn't start during a post-compile stall.
- **Interpretation.** Under progressive *tiling* the band count adapts toward a
  target fps, so accum-fps is only a clean render-cost signal when render-bound
  (the harness scene sits ~2.7 fps ≪ the 30-fps target → max bands → render-bound,
  so it does track cost). Session-2 reading: env-MIS / area-light switches are
  ~flat at 2.7 fps across the board — they are **compile-heavy but runtime-cheap**
  (the fractal DE march dominates per-frame cost, not the env sampling). Treat
  accum-fps as a coarse regression tripwire; for authoritative full-frame render
  cost use `bench-shader.mts`'s GPU-timer p50 (not adaptive-confounded).

---

## 6. Tooling inventory

The measurement substrate. The two `measure-pt-*.mts` scripts are the protocol's
canonical tools (adopted this session — `@see` ADR-0073).

| Tool | Purpose |
|---|---|
| [`debug/measure-pt-compile.mts`](../../debug/measure-pt-compile.mts) | Cold PT compile per formula, old-vs-new defaults. `MEASURE_FORMULAS=…` override. Produces §2.2. Also reports `firstDraw=` (L7) and **accum-fps** (§5.5). |
| [`debug/measure-pt-switches.mts`](../../debug/measure-pt-switches.mts) | Per-switch marginal cold cost (baseline + each gate alone). Produces §2.3. Also reports `firstDraw=` (L7) and **accum-fps** (§5.5). |
| [`debug/measure-pt-costmap.mts`](../../debug/measure-pt-costmap.mts) | **Full per-switch cost map** — every PT-relevant compile switch (PT module, shadow tiers, all quality gates) decomposed as a clean marginal over a *minimal* PT baseline, plus the Direct→PT structural delta and the MAXIMAL total. Produces §2.5. The estimation + UX-grouping reference. |
| [`debug/measure-direct-costmap.mts`](../../debug/measure-direct-costmap.mts) | **Direct-render cost map** — the Direct twin of the above: every Direct switch (shadows, reflections, lighting model, AO, glow) as a marginal over a minimal Direct baseline. Produces §2.6. Found Raymarched reflections is the one Direct hog (+1.5–2s) and the Direct `estCompileMs` are wildly off. |
| [`debug/bench-shader.mts`](../../debug/bench-shader.mts) | GPU timing + reference-image diff harness (render perf + compile; parses the `[Compile]` log). Quality-regression gate. See `docs/BENCH_SHADER_HANDOFF.md`. |
| [`debug/native-config-sweep.mts`](../../debug/native-config-sweep.mts) | Compiles every formula, gates on `webglCompile`, records per-formula `timeMs`. Whole-set correctness + timing regression guard. |
| [`debug/dump-pt-shader.mts`](../../debug/dump-pt-shader.mts) | Dumps the live-assembled maximal-PT fragment shader (`window.__gmtProxy._lastGeneratedFrag`) to a file. Source for the `DE_Dist`/heavy-body **inline census** that found the ADR-0074/0075 wins. NB: output retains `#ifdef` directives (pre-preprocessor) — grep counts include inactive branches. |
| [`debug/dump-direct-shader.mts`](../../debug/dump-direct-shader.mts) | Direct twin of the above — dumps the maximal Direct shader (Raymarched reflections + bounce shadows + AO + Cook-Torrance) for the §2.6.1 reflection census. |
| `CompileScheduler` telemetry | `lastDuration`, `gen/gpu` split, `FRACTAL_EVENTS.COMPILE_TIME`, `engine.lastCompileDuration`. |

> **Stale flag:** `docs/BENCH_SHADER_HANDOFF.md` references `dev/debug/bench-shader.mts`
> — a retired `dev/` path (the tree is now `stable/`). Paths are `stable/debug/`.
> Fold or `@stale`-annotate on next touch (backlog L8).

---

## 7. Research findings (WebGL2 → ANGLE → D3D11/fxc), cited

Targeted research, session 1, adversarially cross-checked. The headline is that
the field confirms the §0 insight: **the cache is the lever.**

### 7.1 Program-binary caching in WebGL2 — *not app-controllable*

- **WebGL2 exposes no `getProgramBinary` to JS.** `OES_get_program_binary` is an
  ES/native extension used by Windows-Store ANGLE apps via `glGetProgramBinaryOES`;
  it is **not surfaced to the WebGL JS API.** A web app cannot save/restore
  program binaries itself. [ANGLE wiki](https://github.com/microsoft/angle/wiki/Caching-compiled-program-binaries)
- **The cache that makes warm loads instant is Chrome's GPU-process program disk
  cache** ([`shader_disk_cache.cc`](https://chromium.googlesource.com/chromium/chromium/+/trunk/content/browser/gpu/shader_disk_cache.cc),
  [GPU Program Caching design doc](https://docs.google.com/document/d/1Vceem-nF4TCICoeGSh7OMXxfGuJEJYblGXRgN9V9hcE/mobilebasic)).
  It transparently stores the ANGLE-translated + driver-compiled binary, **keyed
  on the untranslated shader source + driver version + translator version**,
  persists to disk, and is loaded into memory on browser startup. Clearing the
  browser cache clears it. `--disable-gpu-shader-disk-cache` turns it off (which
  is exactly what the cold-measurement diagnostics do).
- **Implication (load-bearing):** the only ways to "reduce cold compiles" in a
  web app are (a) **emit byte-identical shader source for identical configs** so
  the Chrome cache key matches (any nondeterminism in source generation — map
  ordering, float formatting, comment timestamps — silently misses the cache and
  forces a recompile), and (b) **actually compile the common variants once** so
  they enter the cache (idle pre-warm). There is no API to pre-populate it.

### 7.2 `KHR_parallel_shader_compile` — non-blocking, not necessarily faster

- The extension only enables a **non-blocking poll** (`COMPLETION_STATUS_KHR`);
  it moves compile off the main-thread critical path but **does not reduce
  wall-clock compile time, and may slightly increase it** (status checked once
  per frame). [Khronos spec](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/),
  [MDN](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile)
- `glLinkProgram` does the full PSO compilation/optimization — that's the work
  being polled.
- **Implication:** the engine already uses this via `compileAsync` + the two-
  stage preview (ADR-0040), which is the *correct* use — it hides latency, it
  doesn't remove it. There is **no further wall-time win available from parallel
  compile itself**; the win is purely UX (already captured). Don't chase it.

### 7.3 What makes fxc/D3D11 compile slow — loop unrolling + register allocation

- **Loop unrolling is the primary fxc cost**, with possible O(N²) behavior; the
  D3D runtime tries to unroll all loops and long loops are expensive. Manually
  controlling unroll (or keeping loops rolled) beats letting fxc unroll.
  [GameDev.net](https://gamedev.net/forums/topic/624349-speed-up-shader-compilation-hlsl/),
  [ANGLE project thread](https://groups.google.com/g/angleproject/c/eWaMGHqioXY)
- **Register allocation is the other slow part** of HLSL compilation.
- ANGLE can emit `[fastopt] [loop]` on GLSL→HLSL loop translation to prevent
  unrolling/optimization and cut compile time. ANGLE owns this translation, not
  the app — but it confirms **runtime-bounded loops (which ANGLE emits as
  `[loop]`) are cheaper to compile than constant-bounded ones (which fxc
  unrolls).** This *matches* `feedback_angle_d3d11_optimizer`: our define-bounded
  loops are already `[loop]`-emitted (not unrolled), which is why the +IS cost
  was straight-line code, not the CDF loop.
- **Implication:** per-compile cost reduction is mostly about **emitting less
  code into the active variant** (so fxc has less to translate/allocate) and
  **avoiding constant-bounded loops that fxc will unroll**. This is consistent
  with the only confirmed wins being IR shrinkage / dead-code removal, not
  hand-hoisting.

> **Corrected 2026-12-18 (Session 6):** "our define-bounded loops are already
> `[loop]`-emitted" is wrong as stated (§4.3's note): ANGLE emits `[loop]` only where a
> gradient op forces it, and fxc does not unroll the PT loops anyway, so the unroll
> literature above does not apply to them. The register-allocation half does: fxc's
> cost for code inside the PT bounce loop grows with what is inlined there
> (`dcl_temps 149` at the 2026-12-18 HEAD), which is what §8 L9 cuts.

### 7.4 Net research conclusion

Two independent literature threads, with two different implications:

1. **Cache-is-king** (§7.1) — confirms the cold compile is genuinely expensive
   and the warm path is free. Per our scope decision (§0) we do **not** chase the
   framework-level cache/pre-warm levers this exploits; it's context, parked in
   §8 Appendix.
2. **fxc-cost-is-unroll + register-allocation** (§7.3) — this is the actionable
   thread for *our* goal. Making a shader compile faster means giving fxc **less
   to translate and allocate**: fewer instructions in the active variant, no
   constant-bounded loops it will unroll (O(N²)-ish), lower register pressure.
   This aligns with the only confirmed historical wins (IR shrinkage / dead-code
   removal / function swaps — `BENCH_SHADER_HANDOFF`, `feedback_angle_d3d11_optimizer`),
   **not** hand-hoisting or per-instruction micro-opt (which ANGLE/fxc already
   handle — §4.3).

So the prioritization is: **shrink and structurally simplify the active variant's
emitted code** (§8 Tier A/B). Parallel-compile is already correctly used for UX
latency-hiding and offers no further wall-time win (§7.2).

---

## 8. Prioritized backlog (levers → execution sessions)

**Scope (§0):** make a given shader variant's GLSL compile faster with the same
features on. Ranked by **expected payoff × applicability ÷ risk**. Payoff is
*cold `gpu=` ms saved* on a fixed-feature variant. Every lever is measured cold
per §5 and reverted if it isn't a win. Status: 🔲 not started.

### Tier A — the core work: make the expensive GLSL compile faster

These take the measured hogs (§2.3) and rewrite the GLSL so fxc translates it
faster — **feature set unchanged**. The win class is **algorithmic + structural
only** (§4.3): cheaper-to-translate constructs, less work for fxc — never hand-
hoisting expressions ANGLE/fxc already optimizes.

> **Corrected 2026-12-18 (Session 6):** inside the PT bounce loop, the count of
> inlines is the structure that matters most: L9.

- 🟡 **L5 — Rewrite the biggest PT chunks to compile faster, hog-first.** Ordered
  by measured marginal cost: **Env MIS+IS (+2579ms)** → **Area lights (+2027ms)**
  → **Env MIS (+1361ms)** → **NEE (+832ms)**. In
  [`shaders/chunks/pathtracer.ts`](../../engine-gmt/shaders/chunks/pathtracer.ts)
  + the lighting chunks, with the feature *on*: simplify the algorithm, remove
  genuinely dead/redundant emitted GLSL *inside* the chunk, collapse duplicate
  helper emissions, swap heavy functions for lighter equivalents (DE→DE_Dist
  style). Measure each change cold (§5.3); revert non-wins; gate quality on
  `BENCH_SHADER` thresholds.

  **Session 2 (2026-06-19) — Env MIS+IS hog opened. Two structural levers tried,
  both measured cold, both sub-noise → reverted (no GLSL shipped):**
  - **Dedup the duplicated CDF-cell pdf reconstruction** (the 4-`textureLod` +
    successive-difference block is identical in `sampleEnvImportance` and
    `pdfEnvImportance`) — factored into shared `envCDFCellDiffs`/`envCellPdf`
    helpers. Env MIS+IS delta 2790→2526ms, within a run whose noise floor was
    demonstrably ≥1s (Env MIS read *higher* than Env MIS+IS — impossible since
    MIS+IS is a superset). **Verdict: no measurable win.** Re-confirms §4.3 — fxc
    inlines helpers, so "collapse duplicate emissions" is a no-op for translation
    cost on straight-line GLSL.
  - **Force the two CDF binary-search loops to a runtime `[loop]`** (bound on the
    uniform-derived `N`/`W` instead of `const ENV_CDF_SEARCH_STEPS=9`, so fxc
    can't unroll the constant-trip loop — the §7.3 "primary fxc cost" hypothesis).
    Env MIS+IS delta 2790→2161ms, but that run's **Sobol control read −496ms**
    (deltas biased ~500ms low); adjusted, indistinguishable from baseline. **No
    >1s drop → the loops were already emitted as `[loop]`; not unrolled.** This
    independently re-confirms session-1's falsification and the
    `feedback_angle_d3d11_optimizer` prior.

  **Conclusion for the +IS hog:** its ~1.2s marginal (Env MIS+IS − Env MIS) is the
  *irreducible* fxc translate+register cost of the texture-sampling + trig math —
  there is **no structural/algorithmic GLSL win available without changing what it
  computes** (quality regression). The only lever for that specific cost is the
  out-of-scope default change (reflMode→1; parked in the §8 Appendix).

  **Session 3 (2026-06-19) — Area lights hog localized + a real win shipped
  (ADR-0074).** Split `PT_AREA_LIGHTS` into measured sub-pieces via temporary
  sub-gates (bounce-side light-hit, NEE-side sphere sampling, env-NEE occlusion,
  and the sphere **shadow override**) and measured each cold (§5).
  - **Localization (Mandelbulb, baseline 11107ms):** the sphere shadow override
    alone = **+969ms** (>half the area-lights cost); bounce+nee+envocc together
    only ~+496ms (sub-noise individually). The override was the hog because it
    issued a **separate `GetHardShadow(...)` call** for sphere lights, wrapping the
    default `GetSoftShadow` march — two *different* functions, each a full 256-step
    `DE_Dist` raymarch, both inlined into the NEE loop. (This also explains why the
    first sub-gate run showed a non-additive ~1150ms floor across every subset: the
    override was still gated on `PT_AREA_LIGHTS`, present in all of them.)
  - **Fix (shipped):** fold the sphere case into the single march already present —
    soft variant drives `k=2000` (near-binary) for spheres and reuses the one
    `GetSoftShadow` call; stochastic variant points its (already-`GetHardShadow`)
    march at the sphere sample with no re-jitter. `GetHardShadow` then DCEs in the
    soft variant → one march, not two. **Same feature on**; non-sphere lights are
    byte-identical.
  - **Measured saving (within-run A/B, noise-canceled, Sobol control clean):**
    **−630ms Mandelbulb** (13055→12425ms total), **−1356ms Great Stellated Dodec.**
    (19044→17688ms total). The saving scales with DE weight = the signature of a
    removed `DE_Dist` march. Post-fix production marginal for `ptAreaLights`:
    **+345–977ms** (was +2027). Cold-compile variance is real here — the absolute
    marginal swings run-to-run; the within-run A/B is the trustworthy figure.
  - **Lesson:** unlike function-level dedup (§4.3, a fxc no-op), removing a
    *duplicated inlined `DE_Dist` march* is a real, large win. Prefer one
    parameterized march over a second near-identical inlined march — the cost is
    the inlined body, not the call.

  **Session 3 (cont.) — biggest L5 win: PT single normal estimator (ADR-0075).**
  Dumped the live assembled PT shader (new tool `debug/dump-pt-shader.mts` →
  `window.__gmtProxy._lastGeneratedFrag`, §6) and counted `DE_Dist` (heavy-body)
  inlines: 13 sites, the largest being the adaptive normal in `getSurfaceMaterial`:
  `if (highQuality) GetNormal(4 taps) else GetFastNormal(4 taps)` = **8 `DE_Dist`
  taps**. Both branches inline only in **PT**, where `highQuality = bounce==0` is
  *runtime* (fxc can't DCE either). In **Direct** every call site passes a constant
  `highQuality` → fxc already DCEs one branch (4 taps).
  - **Fix (shipped):** gate on `RENDER_MODE_PATHTRACING` — PT collapses to one
    `GetNormal(p, highQuality ? eps : eps*1.5)` call (4 taps, 8→4); Direct keeps its
    `if/else` (byte-identical). The win needs ONE call site — two sites of the same
    function still inline 8 taps.
  - **Measured (within-run A/B, cold; in-process program-cache hits identified +
    discarded):** **PT −0.9..−2.5s Mandelbulb, ~−4.6s Great Stellated Dodec.**
    (19963→15351ms); **Direct ~0** (≈50ms) — fxc already optimal there. Cross-run
    production PT-baseline confirmation: −994ms Mandelbulb (11003→10009), −2120ms
    Great Stellated (15822→13702). The PT saving scales with DE weight. PT bounce 0
    byte-identical; indirect bounces upgrade forward-diff → tetrahedron (better).
  - **Method for L4:** dump the assembled shader, count `DE_Dist`/heavy-body
    inlines, collapse any kept alive only because a *runtime* predicate keeps both
    `if/else` branches live in a variant.

  **Session-4 leads (3-agent shader-dump dig, 2026-06-19).** Ranked candidates for
  the next session; all need cold within-run A/B (§5) before believing. The cost
  model is confirmed: `DE_Dist` is a 1-line wrapper over `mapDist` (the geometry
  fractal march), and `map()` is the *full* fractal body (march + orbit-trap +
  decomposition + coloring snapshot, ~177 lines, `de.ts:26-198`) — the **heaviest
  body in the shader**. Census of LIVE heavy inlines in PT: `map()` ×6,
  `mapDist`/`DE_Dist` ×6.

  1. 🎯 **`traceScene` vs `traceSceneLean` — a 3×`map()` duplicate march (biggest
     lead).** `trace.ts`/`ShaderBuilder.ts:585-588` emit two near-identical trace
     functions (camera ray vs bounce ray) differing ONLY in injected volume code;
     each inlines **3 full `map()`** (march + refinement + recovery). That's the
     ADR-0074 "second inlined march" pattern on the heaviest body. **Experiment:**
     point `tracePTBounce` at a single shared trace fn (compile-gate the volume
     body) and measure cold `gpu=`. **Risk/uncertainty:** fxc *may* already share
     one translated body when the lean volume injection is empty (→ no-op, negative
     result) — the A/B settles it in one run. Watch: `traceScene` carries volume
     accum the bounce discards (DCE'd, harmless).
  2. ❌ **Dead heavy bodies emitted into PT — TESTED, NEGATIVE (session 3, 2026-06-19).**
     `GetAO` (32-trip loop + a `DE_Dist` tap) and `GetFastNormal` (4 `DE_Dist` taps)
     are emitted but never called in PT. Stripped both from PT builds (gated on
     `RENDER_MODE_PATHTRACING`) and A/B-measured cold: **Mandelbulb −467ms, Great
     Stellated −5ms** — both below the ~1s floor (the other two cells were
     in-process-cache flakes, discarded). **Verdict: fxc DCEs uncalled functions
     cheaply — there is no meaningful inline-before-DCE cost.** This closes the
     dead-body sub-tier AND confirms a load-bearing assumption for leads 1/3/4: the
     wins must come from *removing **live** duplicated heavy inlines*, not from
     stripping dead ones. Don't re-pursue dead-code stripping for compile time.
  3. **Env MIS (+1361ms): fold `envVisibility` into `GetHardShadow`.** `envVisibility`
     (`pathtracer.ts:437`) is a standalone `DE_Dist` march that is a near-clone of
     `GetHardShadow` (`shadows.ts:100`) — the only *new* heavy march Env MIS adds.
     ADR-0074 pattern. **Localize first** with sub-gates `…VIS / …EVAL / …BSDFSIDE /
     …DIRPDF` (march vs GGX-eval vs miss-side MIS vs dir-pdf); predict `…VIS` carries
     ≳1s. If `…VIS` is sub-noise → Env MIS is compile-tight like +IS; document + stop.
  4. **Refinement-loop `map()`→`mapDist()` (measure with care).** The surface-
     refinement loop (`trace.ts:131-143`) iterates on distance only (`h_ref.x`) but
     inlines the *full* `map()`. Swapping to `mapDist` + one final `map()` on hit
     trims a heavy inline. **But:** a prior map/mapDist *main-march* split was reverted
     (+5% runtime; `trace.ts:33-38`), and bounce shading may consume `result.yzw`
     coloring from the lean trace — verify before swapping; gate on BENCH render p50.
  5. **NEE-all-lights (+832ms): NOT a march — likely L4 (loop/register).** Adds no
     new heavy body; only flips the const-3 NEE loop (`pathtracer.ts:710`) from
     compile-peeled-1 to a runtime trip. The +832ms is most plausibly loop-realization
     / register pressure (§7.3), not march duplication. **Pre-check:** dump the shader
     gate-on vs gate-off and diff the `DE_Dist` count (expect identical → confirms no
     march to collapse). Sub-gate `…LOOPONLY` vs `…PDFONLY`; candidate rewrite: bound
     the loop on `neeCount` not the literal `3`. Lower priority.

  **Confirmed negatives (don't re-pursue):** the triplicated GGX specular eval
  (light-NEE / env-NEE / `pdfVNDF`) is straight-line ALU → dedup is a fxc no-op
  (§4.3); `intersectAreaLight` ×2 is a small analytic loop, not a march → no-op;
  CDF binary-search loops already `[loop]` (session 2); `GetNormal`/`GetSoftShadow`/
  `envVisibility` are each already a single march at the floor. **Sequencing
  (updated after lead 2 closed negative):** lead 1 first (biggest — the
  `traceScene`/`traceSceneLean` 3×`map()` duplicate), then lead 3
  (`envVisibility`→`GetHardShadow` fold), then lead 4 (refinement `map`→`mapDist`,
  with the render-perf caveat). Lead 5 (NEE) is L4-flavoured, lowest priority.
  **Payoff: high (lead 1); risk medium** (quality/correctness on leads 1+4).

  **Session 4 (2026-06-19) — RESULTS: two `map()`-inline wins shipped (ADR-0076);
  leads 1, 3 falsified; lead 5 deferred. The session corrected the cost model.**
  All measured cold, within-run A/B, clean Sobol controls.

  **The corrected cost model (load-bearing):** the duplicate-*function* premise
  was wrong; the right unit is the **`map()` *inline*.**
  - ANGLE/fxc **folds byte-identical functions.** `traceScene`/`traceSceneLean`
    are byte-identical when the volume injection is empty (the default — no
    glow/fog), so collapsing them (lead 1) was a measured **no-op** (Mandelbulb
    B−A +335ms / D−C −570ms; Great Stellated +134 / −297 — signs flip, control
    read ±700ms). The doc's "no-op risk when volume empty" was realized.
  - But fxc **inlines `map()` per call-site, each inline ≈2s of cold translate**
    (`map()` is the ~177-line heaviest body). Removing one genuine `map()`
    inline is a large win — *that* is what ADR-0074/0075 actually did (made a
    distinct body uncalled/DCE'd), not "dedup."
  - ✅ **Lead 4 — refine loop `map`→`mapDist` (SHIPPED).** The refinement loop
    converges on distance only, so it uses `mapDist` (geometry-only twin) and
    keeps `h.yzw` coloring from the hit-point `map()`. **−1986ms Mandelbulb /
    −2412ms Great Stellated** (B−A; D−C −1779 / −1553; control −339 / −449).
    Quality: byte-identical at the default (`refinementSteps`=0 → loop off);
    sub-pixel coloring shift only with Edge Polish on.
  - ✅ **Lead 4b — overstep-recovery reuses the captured candidate `map()`
    (SHIPPED, byte-identical).** The inner march already computes the full
    `map()` each step; candidate tracking now snapshots `h`→`candidateH` and the
    recovery block reuses it instead of re-evaluating `map(p_cand)` (same
    position → identical output). **−1650ms Mandelbulb / −2763ms Great Stellated**
    (B−A; D−C −1851 / −2099; control +123 / −319).
  - **Combined (ADR-0076): PT baseline ~13.4s→~10.0s Mandelbulb (−25%),
    ~17.2s→~12.8s Great Stellated (−26%).** Census: maximal-PT `map()` call-sites
    **6→2**. 44/44 formulas `webglCompile`-green. L6: `BASE_COMPILE_MS` 4200→3900
    (Direct-measurable trace saving; the PT-baseline drop is a PT-only effect the
    per-toggle model doesn't separately represent).
  - ❌ **Lead 3 — env-NEE visibility reuse GetSoftShadow (FALSIFIED).** Routing
    env-NEE through the already-live `GetSoftShadow` (high `k`) to DCE
    `envVisibility` was **sub-noise / marginally positive** (B−A +408 / +134;
    D−C −55 / −297; controls +378 / +749). Reusing GetSoftShadow's heavier
    penumbra body roughly cancels the `envVisibility` removal — unlike ADR-0074,
    where the removed march was a per-light NEE-loop inline. **Env MIS is
    compile-tight at this level** (matches session 2's +IS conclusion).
  - **Lead 5 (NEE-all-lights) — deferred to L4.** By inspection NEE-all flips
    `neeCount` 1→activeCount + the `lightIdx` source; it adds **no new `DE_Dist`
    site** (shadow march body unchanged), so there is no march to collapse. Its
    +832ms is loop-realization/register (an L4/fxc-construct item); the candidate
    "bound the loop on `neeCount` not literal 3" lever is predicted no-op by
    session 2's finding that define-bounded loops are already emitted `[loop]`.
  - **Confirmed negatives added:** collapsing byte-identical trace functions
    (fxc folds them — lead 1); env-NEE→shadow-march reuse (lead 3). **The
    remaining `map()` inlines are the 2 inner-march calls** — the inner-march
    `map`→`mapDist` split is the historically-reverted +5%-runtime one
    (`trace.ts:33-38`); don't touch. Future L5 wins must remove a genuine heavy
    inline or make a distinct heavy body uncalled (DCE) — not "dedup a function."

  **Session 4 (cont.) — Edge Polish + Step Relaxation removed (ADR-0077, owner
  decision; +~1.2–1.7s).** Two never-useful quality controls (`refinementSteps`,
  `stepRelaxation`), both default-0 and inert there, with no formula/preset
  setting them non-zero → removal is invisible. A cold within-run A/B (two runs,
  formula-paired) attributed each: **Step Relaxation −53/+55ms (Mandelbulb),
  −127/+97ms (Great Stellated) → ~0** (it's straight-line `smoothstep`/`mix` ALU
  in the march loop — the §4.3 fxc no-op, confirmed yet again); **Edge Polish
  −692/−1689ms / −1451/−1365ms → real ~1.2–1.7s** (its refine loop carried a live
  `mapDist` inline + the loop). The refine-loop removal **supersedes ADR-0076's
  refine `map`→`mapDist`** (loop gone); ADR-0076's recovery-reuse stands.
  maximal-PT `map()` sites **6→2**; 44/44 `webglCompile`-green; `BASE_COMPILE_MS`
  3900→3600. (Note: this is a feature *removal*, not the §0 "make the same
  variant compile faster" scope — but it removes genuinely dead, owner-retired
  controls, not a benchmark dodge. A re-confirmation of the relax=ALU=no-op model
  came free.)

- ⛔ **L4 — fxc-construct audit (avoid what fxc is slow on). WORKED, no win —
  every PT loop is already `[loop]`; the chunk is compile-tight at the construct
  level.** Find the GLSL constructs that make fxc slow (§7.3) inside the active
  shader: constant-bounded loops it will unroll, high register-pressure blocks,
  and code emitted into a variant that is provably unreachable for that variant.

  **Session 5 (2026-06-19) — RESULTS. All measured cold (Mandelbulb, within-run
  marginals + Sobol control); no GLSL shipped. The session confirms the §7.3
  unroll hypothesis is falsified for *every* loop in the PT shader, small and
  large.** Note: this session's machine baselined faster (PT baseline ~5.7s vs
  the session-1 ~10.3s), so absolute marginals are smaller than §2.3 — read the
  *deltas*, and the ~1s noise floor still applies.

  - ❌ **NEE-all-lights (+832ms §2.3) loop construct — FALSIFIED → compile-tight.**
    The const-3 NEE loop (`pathtracer.ts:710`: `for(nee_i<3){ if(nee_i>=neeCount)
    break; }`) carries one `GetSoftShadow` inline (the shadow march). Hypothesis:
    the literal-3 bound is unrolled → 3 march inlines when NEE-all flips
    `neeCount` 1→activeCount. **Two-run A/B (both Sobol-clean): NEE marginal
    +385ms (literal-3) → +218ms (loop rebounded on runtime `neeCount`), a 167ms
    swing that is deep sub-noise — and the control itself drifted 76ms run-to-run.
    Baseline byte-identical (5699↔5715ms), confirming the NEE-OFF peeled-1 case is
    unchanged.** Decisive magnitude argument: an unrolled 3× would add **two** full
    shadow marches ≈ +1.9s (cf. ADR-0074's single extra march = +969ms); the
    observed marginal is *below one march* → the body is inlined **once** → the
    loop is already `[loop]`. **NEE's marginal is loop-realization + register
    pressure (§7.3), irreducible by the construct change.** Reverted the
    `<neeCount` rewrite (a no-op, even if marginally cleaner) to keep the
    change-set to measured wins only — exactly as session 2 handled the +IS hog.

  - ❌ **The 8-bounce PT loop construct (the biggest, never-before-probed loop) —
    FALSIFIED.** Prior sessions only tested *small* loops (NEE ≤3, CDF ≤9, AO 32,
    shadow 256); a 3-agent dig on the live dump flagged the main bounce loop
    (`pathtracer.ts:561`: `for(bounce<8){ if(bounce>=maxBounces) break; }`,
    `maxBounces=uPTBounces`∈[1,8]) as the one untested big-ticket construct — its
    ~450-line body wraps the *entire* NEE / env-MIS / BSDF chunk, so an 8× unroll
    would be the single largest lever in the shader. **Rebounded it on runtime
    `maxBounces` (`for(bounce<maxBounces)`, behaviour-identical since uPTBounces is
    clamped ≤8) and measured the PT baseline: 5270ms (run 1, noisy — Sobol control
    +247ms) then 5651ms (run 2, clean — control +97ms) vs the literal-8 baselines
    5699/5715ms. The clean run is ~50ms below → sub-noise; the run-1 437ms drop was
    thermal noise flagged by its elevated control.** Decisive: an unrolled-8×
    bounce body collapsing to `[loop]` would drop the baseline by *seconds*, not
    ~50ms. **The bounce loop is already `[loop]` — its ~450-line body's many
    function calls (getSurfaceMaterial / tracePTBounce / GetSoftShadow) trigger
    ANGLE's `[loop]` emission, exactly as the cost model predicts.** This extends
    the "already `[loop]`" finding to the largest loop in the shader.

  - ❌ **Census for a new DCE-able heavy body — NEGATIVE (re-confirms the model).**
    Dumped the maximal-PT shader (`debug/dump-pt-shader.mts`) and censused every
    heavy-body call-site. **Live** heavy inlines in maximal PT: `map()` ×2 (the two
    inner-march calls, 1755/1956 — the historically-reverted `map`→`mapDist` split,
    don't touch), `mapDist` via `DE_Dist` (shadow/normal marches), one `GetNormal`
    (ADR-0075 single 4-tap), one `GetSoftShadow` (NEE), `envVisibility`,
    `intersectAreaLight`. Every **dead** heavy body (`DE()` coloring wrapper,
    `GetHardShadow`, `GetAO`, `GetFastNormal`-in-PT) is already uncalled → fxc DCEs
    it cheaply (S4 lead 2). No heavy body is kept live by a runtime double-branch
    that a compile-gate could collapse — the ADR-0075 normal-estimator collapse was
    the last such case. **Nothing left to harvest** — the win classes ADR-0074/75/
    76/77 exploited are exhausted.

  **Conclusion: the maximal-PT shader is compile-tight at the construct level.**
  Every loop is `[loop]`; there is no unrolled body to collapse, no live heavy
  body kept alive by a removable runtime branch, no dead body with meaningful
  inline-before-DCE cost. The remaining cold cost is the irreducible fxc
  translate + register-allocation of the genuinely-live IR. Further compile
  reduction would require either an *algorithmic* change to what the shader
  computes (a quality trade, e.g. fewer DE taps / cheaper sampling) or the
  out-of-scope §8-Appendix levers (default/load-order changes). **L4/L5 closed
  for structural wins.** **Payoff: none remaining at this level.**

  > **Superseded 2026-12-18 (Session 6):** the shader was not compile-tight. The
  > bounce loop's repeated inlines were the cost, and L9 took 7.6 s off the boot
  > scene's 14.8 s; the "every loop is already `[loop]`" reading above was wrong
  > too (§4.3's note). The two June A/Bs stand as measurements: rebounding a loop
  > on a runtime count changes nothing, because fxc never unrolled it.

- ✅ **L9 — One call site in an opaque loop (Session 6, 2026-12-18; ADR-0149).**
  **The cost model, corrected** (investigation in `debug/scratch/pt-compile/report.md`):
  fxc inlines every call and does not unroll the PT loops, but code inside the
  bounce loop costs it about 2.5x the same code outside (the loop's bound 8 -> 1,
  same body: 15.3 -> 6.3 s), and 87 % of the PT shader's inlined code sits in loops
  (76 % in the bounce loop; Direct has 82 % at loop depth 0). So the unit of cost is
  one inline inside the bounce loop: a function called four times there is compiled
  four times. The June "~2 s per `map()` inline" was this cost for `map()`.
  **The lever:** route the repeated calls through ONE call site, inside a loop whose
  trip count fxc cannot fold (`k < 4 + uOpaqueZero`; `uOpaqueZero` is an int uniform
  that is always 0, declared by path-tracing programs only). Calls on exclusive paths
  join at one call; a value read on two branches is read once. Each call keeps its
  arguments and order, so the output is unchanged. `chunks/opaque_loop.ts` explains
  it once and lists the sites; each site `@see`s ADR-0149.
  **Measured** (boot scene, paired cold compile of the emitted frag, a fresh headed
  Chrome per compile, d3d11, no shader disk cache, interleaved, n = 4-5, mean ± SEM;
  each run's control within ±0.11 s; output: 16 accumulated frames vs the commit
  before):

  | rewrite (commit) | saving | output |
  |---|---|---|
  | Layer 3 value + 3 bump taps -> one `getLayer3Noise` (29ee630b) | -3.75 ± 0.06 s | identical; Layer 3 on, 1 bounce: 4 channels <= 3/255 (turbulence's float rounding) |
  | a bounce's QMC samples -> one `qmc2` (4dfcb6f3) | -1.34 ± 0.02 s | identical (each decision keeps its dimension) |
  | a miss ray's `fogRadiance` read once (63cdfb80) | -0.99 ± 0.02 s | identical, light spheres in fog too |
  | `GetNormal`'s 4 taps -> one `DE_Dist` (f1861582) | -0.44 ± 0.00 s | identical |
  | one `envLight` per bounce: miss ray or env-NEE (bd98539b) | -0.79 ± 0.01 s | identical, visible backdrop + DoF too |
  | NEE's two visibility marches in one loop (32233e72) | -0.25 ± 0.02 s | identical; PT_NEE_ALL_LIGHTS + sphere lights: 1 channel 1/255 |
  | **all six** | **14.83 -> 7.20 s, -7.63 ± 0.04 s (-51 %)** | |

  The app's own PT `gpu=`: 16.9 s (one sample) -> 7.7 / 8.0 s. Direct: 2.77 -> 2.77 s
  (0.00 ± 0.01, n = 5): every rewrite is path-tracing code or under
  `#ifdef RENDER_MODE_PATHTRACING`, so Direct's program is the same after the
  preprocessor; Direct `gpu=` 2.90 -> 2.89-2.93 s. PT ms/draw (1280x720, boot scene):
  unchanged through the first five (8.26 vs 8.26, n = 10), then -12 % from the shared
  NEE march (8.25 -> 7.24, n = 8): a lane done with the shadow ray starts the env ray
  instead of idling while its neighbours finish. **PT Lab** (full run on 32233e72,
  then 2 rounds interleaved against f9866e07 on its own Vite): the lab's cold PT
  compile 18.9 / 19.3 -> 8.3 / 8.6 s (history row 23.3 -> 8.4 s), Direct 2.9 s on both;
  accuracy vs Mitsuba within its noise (chrome-ball, the noisiest, reads -0.9 to
  +1.6 % here and +0.8 / +1.5 % on the baseline; every other scene within 0.07 % of the
  last row); hero means identical; hero ms/spp unchanged within about 1 % (bonetower
  15.7 / 15.9 -> 16.0 / 16.0, metallonian 16.0 / 16.3 -> 16.2 / 16.4): the shared march
  pays where a light's shadow ray and the env-NEE ray both march, as at the boot scene.
  **Measured and dropped:** NEE's rays as iterations of one loop with their set-up and
  contribution inside it (+0.61 ± 0.02 s: code moved to loop depth 2 costs more than
  the march it saves); a 2-trip opaque loop around a one-ray march (-0.07 s: the march
  at depth 3); skipping a bounce's unread QMC samples at run time (+0.21 ± 0.02 s of
  compile for no measurable ms/spp).
  **Next options (not built; estimates from the investigation's ablations):** fog
  radiance from a small baked map, `fogRadiance` becoming one lookup (the rest of
  fog's 3.1 s, est. -1.5 to -1.9 s in PT and some in Direct; risk: the bake's
  resolution, small since fog is a maximally blurred env read); the camera ray traced
  inside the bounce loop, dropping `traceScene`'s `map()` (est. up to -1.5 s; medium
  risk: glow / volumetric accumulation on the camera ray, shared with Direct's
  `renderPixel`). Outside §0: multi-pass PT with no bounce loop (the loop alone is
  -9 s of the June-model cost) and compiling PT in the background during Direct.

### Tier B — measurement + hygiene (enables Tier A)

- ✅ **L7 — Instrument the first-draw/"unfold" phase.** *(Done 2026-06-19.)*
  Wrapped the post-swap `pipelineRender()` ([`CompileScheduler.ts:363`](../../engine-gmt/engine/CompileScheduler.ts#L363))
  in a `tFirstDrawStart/End` timer and appended `firstDraw=…ms` to the two-stage
  `[Compile]` log (§1.1). Both `measure-pt-*.mts` parsers now capture and print
  it. The protocol can now attribute fxc (`gpu=`) vs first-draw. Emitted on the
  two-stage path only (single-stage returns before the post-swap render).

- ✅ **L6 — Recalibrate `estCompileMs` against §2.3.** *(Done 2026-06-19;
  Area lights re-recalibrated session 3.)* PT switch annotations updated to
  measured cold marginals (Env MIS+IS 650→2579, Env MIS 250→1361, NEE +832 added,
  Sobol 50→25) on the lighting feature params; `@stale` cleared from
  [`profiles.ts`](../../engine-gmt/features/engine/profiles.ts). **Area lights:
  600→2027 (session 1/2) → 1230 (session 3, after ADR-0074's single-march fix
  removed the duplicate shadow march; ≈2027 × the within-run new/old marginal
  ratio 0.61).** **Session 4: `BASE_COMPILE_MS` 4200→3600** — ADR-0076 (refine→mapDist +
  recovery reuse) then ADR-0077 (Edge Polish refine loop removed entirely) cut the
  always-present trace code; the Direct-measurable trace saving drove the −600 (the
  much larger PT-baseline drop is a PT-only effect the per-toggle model can't
  separately represent). Refresh after each L5/L4 win.

  **Session 5 (2026-06-19) — full recalibration against the §2.5/§2.6 comprehensive
  cost maps** (the structural passes are exhausted, so the maps are now ground
  truth). Calibrated to the session-5 machine (the current one). Fixed the gross
  (4–100×) errors across both estimators:
  - **viewport.ts subsystem tiers (the Viewport Quality dropdown):** Shadows
    500/3000/3800 → 300/350/400 (tiers are ~equal, §2.6); Reflections Raymarched
    7500→1500 & Full 12000→1600 (§2.6.1); Glow Fast 200→650 & Color 400→200
    (swapped — Fast measured higher). New `pathtracer` subsystem tiers (Balanced
    100 / Full 2200) were set from the map at creation.
  - **Feature params (Engine-panel estimator):** reflections Raymarched 7500→1500,
    bounceShadows 4500→**50** (~free); lighting Cook-Torrance 400→30 (~free),
    shadowsCompile 1500→500, shadowAlgorithm tiers 500/1500/3000→0/100/100 (cheap),
    ptReflMode 1361/2579→1150/1700, ptAreaLights 1230→400, ptNEEAllLights 832→80.
  - **Deliberately deferred (not gross, and entangled):** `BASE_COMPILE_MS` (both
    3600 profiles / 4200 viewport — calibrated to the slower session-1 scale, so a
    uniform over-read remains) and the `lighting_quality` Preview/Path-Traced/PT+NEE
    tiers (the PT-module-vs-`renderMode` accounting is tangled — `ptEnabled`
    compiles the PT module independent of which shader is active). Per-switch
    *deltas* are now right (relative tier comparisons accurate); the absolute base
    offset is a separate follow-up. Volumetric (5900, PT, unmeasured) left as-is.

- 🔲 **L8 — Fix the `BENCH_SHADER_HANDOFF.md` `dev/` path drift** (§6 stale
  flag). `@stale` / fold on next touch. **Trivial.**

### Suggested sequencing

1. ✅ **Session 2 (2026-06-19):** L7 (firstDraw timer — found first-draw ~0ms,
   all cost is `gpu=`) + L6 (estCompileMs recalibrated to measured) done. Opened
   L5 on the Env MIS+IS hog: dedup + loop-bound both measured sub-noise →
   reverted → hog confirmed compile-tight. Also added the accum-fps side-metric
   (§5.5).
2. ✅ **Session 3 (2026-06-19):** localized **Area lights (+2027ms)** via temporary
   sub-gates → the sphere shadow override (a *second* full `DE_Dist` march from a
   separate `GetHardShadow` call) was +969ms, >half the cost. Shipped the
   single-march fold (ADR-0074): within-run A/B saving −630ms (Mandelbulb) /
   −1356ms (Great Stellated). L6 re-recalibrated (2027→1230). **First real L5 win.**
3. ✅ **Session 4 (2026-06-19):** shipped **ADR-0076** — dropped two `map()`
   inlines from the trace template (refine→`mapDist`; recovery reuses the
   captured candidate `map()`). **PT baseline −25/26%** (Mandelbulb ~13.4→10.0s,
   Great Stellated ~17.2→12.8s). Falsified lead 1 (collapse `traceScene`/
   `traceSceneLean` — fxc folds identical functions → no-op) and lead 3
   (env-NEE→GetSoftShadow reuse — sub-noise; Env MIS compile-tight). **Corrected
   the cost model:** the unit is the `map()` *inline* (≈2s each), not the
   duplicate *function* — ADR-0074/0075 wins were "make a distinct body
   uncalled/DCE'd," not "dedup." Also removed two never-useful quality controls
   (Edge Polish + Step Relaxation, ADR-0077): +~1.2–1.7s, and re-confirmed
   Step Relaxation's ALU is a fxc no-op. L6: `BASE_COMPILE_MS` 4200→3600.
4. ⛔ **Session 5 (2026-06-19):** L4 (fxc-construct audit) — **worked, no win;
   L4/L5 closed for structural wins.** Falsified the NEE-all-lights loop construct
   (literal-3 → runtime `neeCount`: sub-noise; the loop is already `[loop]`, the
   +832ms is irreducible loop-realization/register) and — prompted by a 3-agent
   dump dig — the never-before-probed **8-bounce PT loop** (literal-8 → runtime
   `maxBounces`: ~50ms = sub-noise; the biggest loop is `[loop]` too, its
   function-call-laden body triggers ANGLE's `[loop]` emission). Census found no
   new DCE-able live heavy body (the ADR-0074/75/76/77 win classes are exhausted).
   **The maximal-PT shader is compile-tight at the construct level** — every loop
   is `[loop]`, the remaining cold cost is the irreducible fxc translate+register
   of live IR. Further reduction needs an *algorithmic* quality trade or the
   out-of-scope §8-Appendix levers. No GLSL shipped; no ADR (no change).
5. Re-run L6 after each landed win so the estimate tracks reality. *(No L6 refresh
   after session 5 — nothing shipped; the §2.3 marginals stand. Note the session-5
   machine baselined ~1.8× faster, so its absolute marginals aren't comparable to
   §2.3's — only its within-run deltas are.)*
6. ✅ **Session 6 (2026-12-18):** corrected the cost model (inside the PT bounce loop
   the unit of cost is an inline; fxc does not unroll; `[loop]` is not a lever) and
   shipped L9, one call site in an opaque loop, in six commits: boot scene cold PT
   compile 14.83 -> 7.20 s (-51 %), Direct unchanged, PT -12 % ms/spp. ADR-0149.

### Appendix — out of scope (do NOT pursue under the current scope decision §0)

Documented so a future session doesn't re-derive these or mistake them for the
work. They either change *what* compiles (config/load-order) or *work around* the
compile rather than making the shader compile faster. Revisit only with a
deliberate scope change.

- **Changing feature defaults / load order** — e.g. defaulting `ptReflMode` to
  Env MIS so the default shader omits the +IS CDF chunk. Reduces *what gets
  compiled by default*, not how fast a shader compiles. **Explicitly not the
  work.**
- **Cache-hit determinism** — byte-identical source per config so the Chrome GPU
  program cache (§7.1) hits across reloads. Turns repeat colds warm; doesn't make
  any single compile faster.
- **Idle pre-warm** — compile common variants during idle so they enter the cache
  before the user reaches them. Hides cost; doesn't remove it.
- **Parallel-compile tuning** — already correctly used (ADR-0040); §7.2 confirms
  no further wall-time win is available.

### 8.1 Measured: uniform-count headroom is (almost) free — 2026-07-04

Question (weave param-lane planning): what does WIDENING the uniform slot
vocabulary cost, i.e. declaring more `uniform float/vec4` lanes that most
shaders never read? Measured with `debug/probe-uniform-headroom.mts` (headed
Chrome → ANGLE/D3D11, RTX 2070; the live production frag snapshot, 89 KB /
250 declared uniforms; interleaved cache-busted rounds, median of 7 full
compile+link cycles):

| variant | median compile+link | Δ vs base | ACTIVE_UNIFORMS |
|---|---|---|---|
| base | 2426 ms | — | 122 |
| +24 float +6 vec4 unread | 2473 ms | +47 ms (+1.9%) | 122 |
| +96 float +24 vec4 unread | 2476 ms | +50 ms (+2.1%) | 122 |

Findings:
- **Cold-compile cost ≈ +2%, flat** — the delta barely moves between +30 and
  +120 declarations (GLSL parse overhead, not per-uniform translation work).
- **Zero runtime cost** — `ACTIVE_UNIFORMS` is unchanged: uniforms a program
  never reads are INACTIVE after link (no D3D constant registers), and
  three.js's WebGLUniforms upload loop iterates only active uniforms, so idle
  lanes are never uploaded either. FPS is structurally unaffected.
- Implication: the real price of widening the slot vocabulary is **code
  surface** (FractalParameter id union, SCALAR_SLOTS/VEC*_SLOTS, animation
  targets, GMF round-trip compat), not performance. Dense packing remains
  worthwhile only as an opt-in for the marginal compile-time and for keeping
  the animation-target list short.

---

## 9. See also

- ADR-0040 — two-stage shader compile (the async pipeline this builds on).
- ADR-0043/0044 — 17-position assembly, canonical uniform syncframe.
- ADR-0050/0055 — compile/runtime split (the constraint in §4.1).
- ADR-0070 — procedural-sun NEE (lives in the PT_ENV_MIS chunk L5 rewrites).
- ADR-0073 — adopts the measure-pt-* diagnostics as protocol tooling.
- ADR-0074 — area-light PT shadows fold into a single march (first L5 win).
- ADR-0075 — PT single normal estimator (8→4 DE_Dist taps; biggest L5 win).
- ADR-0076 — trace fn drops two `map()` inlines (refine→mapDist + recovery reuse;
  PT baseline −25/26%; corrected the cost model: fxc folds identical functions
  but inlines `map()` per-site ≈2s each).
- ADR-0077 — remove Edge Polish + Step Relaxation (never-useful, default-inert
  controls; +~1.2–1.7s from the refine loop; re-confirmed Step Relaxation's ALU
  is a fxc no-op).
- `docs/BENCH_SHADER_HANDOFF.md` — render-perf + quality bench harness (S1–S3
  optimization log; the proof-record for "ANGLE is smart, only algorithmic wins").
- Memories: `feedback_angle_d3d11_optimizer`, `feedback_no_compile_gate_realtime`,
  `feedback_shader_testing_gates`, `feedback_gpu_over_cpu_render_tests`.

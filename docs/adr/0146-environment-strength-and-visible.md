# ADR-0146: The environment has a Strength and a Visible

> **Update 2026-12-18, later (amended by ADR-0148):** Direct now lights with Strength as the path
> tracer does; its hidden ×0.33 is gone. Decision 6's mapping gains a factor k: 0.33 for a file
> saved in Direct, 1 for one saved path traced. Strength becomes E·k, Visible becomes B / (E·k), and
> Visible's cap becomes 100 / k. Modulation rules scale their gain and offset by the same factor.
> The built-in scenes made in Direct were rescaled once by k. The rest stands.

**Status:** Accepted, 2026-12-18. The owner's design. Supersedes ADR-0098's independent Sky
Visibility; the rest of ADR-0098 stands: the backdrop is the sky, and Solid is a Source.

## Context

Two independent dials set the environment: Env. Light (`envStrength`, default 0) for how strongly
it lights the scene, and Sky Visibility (`envBackgroundStrength`, default 0) for the backdrop's
brightness. Users had to set them in step, or they saw one sky and were lit by another. A new
scene showed nothing until both were raised. The owner asked for one idea per control.

## Decision

1. **Strength** (`materials.envIntensity`, shortId `ei`, default 1, 0 to 5) is how bright the
   world around the fractal is. It lights the scene (Ground + Sky) and is what the camera sees.
   Sun lights keep their own Power.
2. **Visible** (`materials.envVisible`, shortId `ew`, default 1, slider 0 to 4, soft max) scales
   it for the backdrop: backdrop = Strength x Visible. Sun discs in the backdrop scale by Visible.
3. **At Strength 0, Visible is independent** (the owner's rule): backdrop = Visible. This keeps a
   background you can see that does not light the fractal. Both rules are computed in one place,
   on the CPU, feeding the shader's backdrop scale.
4. **Off is a black Solid ground.** Where that would not be exact (a non-black fog colour, the
   Sky, a Sun light, animated levels), off is Strength 0 / Visible 0 instead.
5. Both controls come first in the Environment popup, above Ground and Sky.
6. **Old files convert exactly** (app-gmt/migrations.ts v11), by key, because the version tag is
   never saved. Old absent keys mean 0, the old defaults. With E = old Env. Light and B = old Sky
   Visibility:
   - E > 0: Strength E, Visible B / E (capped at 100);
   - E = 0 and B > 0: Strength 0, Visible B;
   - both 0: a black Solid.
   Keyframes, LFOs and modulation rules on the old keys move to the new ones. Old share links
   still decode the old shortIds through a generic DDFS field, `retiredParams`. v5 skips scenes
   that use the new keys.
7. **Built-in data is rewritten** to the new keys by the same mapping: the formula presets and the
   bundled .gmf scenes. They never go through the migration. Presets that named neither key now
   carry an explicit black Solid.
8. **A user-opened old scene says so.** When v11 converts a scene the user opened (a file, a share
   link, the gallery; not a formula switch or bundled data), a subtle toast says it was made with
   an earlier GMT, with a link to GMT 0.9.8 (`LEGACY_APP_URL` in app-gmt/legacyNotice.ts). A share
   link opens the same scene there. The seam is generic: a migration flags the preset
   (`_migrationNotices`, never saved), and the load path that knows it was a user load raises the
   app's handler.

## Consequences

- Every built-in preset keeps its lighting and backdrop scale, within 3.3e-7. The boot scene opens
  at Strength 0.3 / Visible 0, its exact conversion, not at the new defaults.
- `LEGACY_APP_URL` points at v098.gmt-fractals.com. It does not exist until the owner publishes a
  frozen branch of the live 0.9.8, adds the custom domain in Cloudflare Pages, and adds the host to
  the feedback CORS allow-list (backend repo).
- Found on the way, fixed separately (cb2be501): migration v6 reset Fog Tint to 1 on every load of a
  scene with fog on, because it did not guard by key.

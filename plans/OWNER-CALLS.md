# Owner calls

Decisions and checks that wait on the owner, one line each, numbered so he can answer
"close 3, 7" (or write the answer under the line, as he did on 2026-10-16). Deep zoom keeps its
own record: [`deep-zoom-shell/OPEN-CALLS.md`](deep-zoom-shell/OPEN-CALLS.md).

How this file is kept:
- A call is added when it is put to him, with the date; the line says enough to decide on, and
  gives a recommendation when there is one.
- When he answers, delete the line. His answer goes where it is acted on (the commit message,
  the plan, an ADR), not here. Renumbering is fine.
- Verify a line against the code before acting on it; the tree moves faster than this file.

## Before the release

1. **Still to try by hand**: 30 short things, in [`TRY-BY-HAND.md`](TRY-BY-HAND.md). (2026-12-28)
2. **The scene that crashed Chrome** (your Julia 3D save, path traced at 4K). Fixed on 2026-12-26 (`tryOut` in
   FractalEngine), and it has not come back. You will try it hard with your next animation: a heavy scene with adaptive
   resolution off, or a detailed 300-frame render. (2026-12-28)

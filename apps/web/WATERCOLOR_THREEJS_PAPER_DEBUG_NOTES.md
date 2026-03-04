# Watercolor Main Page: Paper-in-Three.js Debug Notes

## Goal
- Keep the visual style from commit `8f1f157f57e86efc16f3f0f028e5cdc691d38358`.
- Preserve newer compatibility direction by moving paper compositing into Three.js.
- Avoid divergent desktop/mobile code paths.

## What Caused the Visual Regressions
- Paper compositing and simulation feedback were getting mixed conceptually.
- Changes to final compositing pipeline (material/shader/blend/color space) altered ink perception even when simulation math stayed similar.
- A direct shader multiply path can look darker than CSS `mix-blend-multiply` if color space handling is off.
- Double compositing (DOM paper + Three.js paper) can over-darken.

## Key Learnings
1. Keep paper outside simulation feedback.
- The simulation FBO should evolve ink state only.
- Paper must be a post layer, not fed back into `tPrev`.

2. Preserve baseline ink render path first.
- Keep the final simulation display quad as the original `MeshBasicMaterial` path.
- Add paper as a separate full-screen overlay layer rather than rewriting the entire final pass.

3. Match CSS tiling behavior explicitly.
- Paper texture repeat should mirror `680px` CSS tiling:
  - `paperRepeat = vec2(width / 680, height / 680)`.

4. Blending state details matter.
- With `THREE.MultiplyBlending`, runtime requires:
  - `material.transparent = true`
  - `material.premultipliedAlpha = true`
- Without this, Three.js throws:
  - `THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`

5. Color-space assumptions should be explicit.
- For this path, paper texture is sampled as raw data in overlay shader (`NoColorSpace`) and multiplied in controlled overlay output.
- Do not mix multiple implicit/explicit conversions while debugging; isolate one approach.

## Final Implemented Structure
- `WatercolorCanvas` passes `paperUrl` into `WatercolorSketch`.
- `WatercolorHome` removes DOM paper overlay and relies on Three.js paper overlay only.
- `WatercolorSketch` now renders:
  1. Simulation output quad (baseline final pass).
  2. Paper overlay quad (`paperOverlayShader`) with multiply blending.
- Paper overlay uniforms:
  - `tPaper`
  - `paperRepeat`
  - `paperStrength` (default `1.0` to mimic full-strength paper intent).

## Practical Debugging Playbook (for future edits)
1. First ensure baseline look without paper changes.
2. Add paper only as separate post overlay.
3. Confirm no DOM paper layer remains active.
4. Validate blend state requirements (`premultipliedAlpha` for multiply).
5. Validate color-space assumptions.
6. Hard refresh browser when testing rendering/state changes.

## Current Scope
- This work is intentionally limited to main page watercolor files.
- No broad/global rendering or unrelated page behavior was altered.

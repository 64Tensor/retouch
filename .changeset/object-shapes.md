---
"@64tensor/retouch": minor
"@64tensor/retouch-ml": minor
---

Detect can outline objects by their shape, not just a box. Pick **Shapes** once objects are found: it's an 18 MB model of its own (Sparrow, Apache-2.0), downloaded only when asked for. Pixelate then follows the shape, and **Cut out** makes a new image of the picked object, or all of them. Set `detect: { shapes: false }` to leave it out, or call `outlineObjects` directly. For tools, `ctx.objects()` draws an `outline` in place of an object's box.

Two fixes: opening another photo right after closing one shows it, so Upscale and Cut out open their result again in browsers with view transitions; and Detect's flags name what the latest run found.

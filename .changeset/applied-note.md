---
"@64tensor/retouch": minor
"@64tensor/retouch-ml": minor
---

AI tools that change the photo in place (Cutout, Erase, Select's Erase it, Depth, Detect and Read text's Pixelate, Denoise) now say so in their pane while the change is in the photo, such as "Background blurred", with a count once it's applied more than once. Undo and Reset take it back. Tools get this through `ctx.applied(tool)`, and `replaceImageSource` takes a `tool` to record it.

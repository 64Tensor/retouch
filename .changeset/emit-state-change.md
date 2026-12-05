---
"@64tensor/retouch": patch
---

`state:change` now fires with `{ from, to }` on every transition (drop zone, gallery, editor, destroyed). It was declared but never emitted.

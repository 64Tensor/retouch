# Changelog

## 0.8.0

### Minor Changes

- [#19](https://github.com/64Tensor/retouch/pull/19) [`405ac08`](https://github.com/64Tensor/retouch/commit/405ac08593e2c4bea950628e1c2b80dffa5f4bed) Thanks [@64tensor-dev](https://github.com/64tensor-dev)! - Detect can outline objects by their shape, not just a box. Pick **Shapes** once objects are found: it's an 18 MB model of its own (Sparrow, Apache-2.0), downloaded only when asked for. Pixelate then follows the shape, and **Cut out** makes a new image of the picked object, or all of them. Set `detect: { shapes: false }` to leave it out, or call `outlineObjects` directly. For tools, `ctx.objects()` draws an `outline` in place of an object's box.
  
  Two fixes: opening another photo right after closing one shows it, so Upscale and Cut out open their result again in browsers with view transitions; and Detect's flags name what the latest run found.

### Patch Changes

- Updated dependencies [[`405ac08`](https://github.com/64Tensor/retouch/commit/405ac08593e2c4bea950628e1c2b80dffa5f4bed)]:
  - @64tensor/retouch@0.8.0

## 0.7.0

### Minor Changes

- [#13](https://github.com/64Tensor/retouch/pull/13) [`4347b16`](https://github.com/64Tensor/retouch/commit/4347b16361619051587d0d7e95bcf0e07385b01c) Thanks [@64tensor-dev](https://github.com/64tensor-dev)! - AI tools that change the photo in place (Cutout, Erase, Select's Erase it, Depth, Detect and Read text's Pixelate, Denoise) now say so in their pane while the change is in the photo, such as "Background blurred", with a count once it's applied more than once. Undo and Reset take it back. Tools get this through `ctx.applied(tool)`, and `replaceImageSource` takes a `tool` to record it.

### Patch Changes

- Updated dependencies [[`4347b16`](https://github.com/64Tensor/retouch/commit/4347b16361619051587d0d7e95bcf0e07385b01c)]:
  - @64tensor/retouch@0.7.0

## 0.6.1

### Patch Changes

- Updated dependencies [[`90432a1`](https://github.com/64Tensor/retouch/commit/90432a1c5c8d80360650dd55de9078ea136821a4)]:
  - @64tensor/retouch@0.6.1

## 0.6.0

### Minor Changes

- [#9](https://github.com/64Tensor/retouch/pull/9) [`9494703`](https://github.com/64Tensor/retouch/commit/9494703c1c6ab0b69c36fe1b08ab81d52a100be9) Thanks [@64tensor-dev](https://github.com/64tensor-dev)! - Detect and Track use better models: YuNet for faces and D-FINE-N for objects, in place of UltraFace and YOLOX-nano. Detect finds more faces with fewer false boxes (WIDER FACE medium recall 76% vs 61%), and objects are far more accurate (COCO AP 45.9 vs 27.4). The first download grows from 4.9 MB to 16 MB, and object detection is slower without WebGPU. UltraFace and YOLOX-nano files still work through `modelUrl`.

### Patch Changes

- Updated dependencies []:
  - @64tensor/retouch@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`7c97a2d`](https://github.com/64Tensor/retouch/commit/7c97a2db9f613a23ba0f4b8d4bec2376dec287b9)]:
  - @64tensor/retouch@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [[`8e50f89`](https://github.com/64Tensor/retouch/commit/8e50f89cae626da4d8acb04ef939b305123d44fb)]:
  - @64tensor/retouch@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [[`66f0e7c`](https://github.com/64Tensor/retouch/commit/66f0e7c402547fc4044b833be327f339c4b38608)]:
  - @64tensor/retouch@0.4.0

All notable changes to `@64tensor/retouch-ml`. It shares its version number with
`@64tensor/retouch`, whose changelog also holds both packages' history before 0.3.0.

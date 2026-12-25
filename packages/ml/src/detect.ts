import { loadOrt, type RuntimeOptions, runResilient } from "./runtime";

/**
 * Detection models. Faces: YuNet (MIT, 0.23 MB) — anchor-free, per-stride
 * cls/obj/bbox outputs decoded here (score = √(cls·obj), xy = (pred+cell)·
 * stride, wh = exp(pred)·stride). It takes **BGR** CHW in raw 0–255 at any
 * size; we draw the longest side at 640, top-left, padded to multiples of 32.
 * Objects: D-FINE-N (Apache-2.0, ~15 MB) — 300 queries of per-class logits
 * and center boxes, no NMS; it takes RGB CHW 0–1 squashed to 640×640.
 *
 * The previous generation still works through `modelUrl`, told apart by its
 * output names. UltraFace RFB-320 decodes its priors in-graph: softmaxed
 * scores [1,N,2] and corner boxes [1,N,4] from RGB (v−127)/128 at a squashed
 * 320×240. YOLOX-nano gives raw per-anchor output [1,3549,85] from **BGR**
 * raw 0–255 on a 114-gray 416 letterbox, image pasted top-left.
 */

export const DEFAULT_FACE_MODEL_URL =
  "https://media.githubusercontent.com/media/opencv/opencv_zoo/26cc381e4d2594bb9f47a26eb8fd96c94a13660d/models/face_detection_yunet/face_detection_yunet_2026may.onnx";

export const DEFAULT_OBJECT_MODEL_URL =
  "https://huggingface.co/64Tensor/dfine-n-coco-onnx/resolve/fd1bebdd631f017af8b67a88eca18a13ba9c5812/model.onnx";

const INPUT_W = 320;
const INPUT_H = 240;

/** YOLOX-nano's fixed square input. */
const YOLOX_SIZE = 416;
const YOLOX_STRIDES = [8, 16, 32];

/** YuNet's longest side: faces of ~10–300 px at this scale. */
const YUNET_SIZE = 640;
const YUNET_STRIDES = [8, 16, 32];

/** D-FINE's square input. */
const DFINE_SIZE = 640;

/** Default score thresholds per model, from the WIDER FACE / COCO runs. */
const ULTRAFACE_SCORE = 0.7;
const YUNET_SCORE = 0.7;
const YOLOX_SCORE = 0.35;
const DFINE_SCORE = 0.5;
/** Tracking needs surer boxes: at 0.5 D-FINE starts many short-lived tracks. */
export const DFINE_TRACK_SCORE = 0.6;

/**
 * Which model a session holds, by its outputs: the face and object entry
 * points accept either generation, so a `modelUrl` alone switches.
 */
function faceModelKind(outputNames: readonly string[]): "yunet" | "ultraface" {
  return outputNames.includes("cls_8") ? "yunet" : "ultraface";
}
function objectModelKind(outputNames: readonly string[]): "dfine" | "yolox" {
  return outputNames.includes("pred_boxes") ? "dfine" : "yolox";
}

/** The 80 COCO class names, in YOLOX output order. */
export const COCO_CLASSES = [
  "person",
  "bicycle",
  "car",
  "motorcycle",
  "airplane",
  "bus",
  "train",
  "truck",
  "boat",
  "traffic light",
  "fire hydrant",
  "stop sign",
  "parking meter",
  "bench",
  "bird",
  "cat",
  "dog",
  "horse",
  "sheep",
  "cow",
  "elephant",
  "bear",
  "zebra",
  "giraffe",
  "backpack",
  "umbrella",
  "handbag",
  "tie",
  "suitcase",
  "frisbee",
  "skis",
  "snowboard",
  "sports ball",
  "kite",
  "baseball bat",
  "baseball glove",
  "skateboard",
  "surfboard",
  "tennis racket",
  "bottle",
  "wine glass",
  "cup",
  "fork",
  "knife",
  "spoon",
  "bowl",
  "banana",
  "apple",
  "sandwich",
  "orange",
  "broccoli",
  "carrot",
  "hot dog",
  "pizza",
  "donut",
  "cake",
  "chair",
  "couch",
  "potted plant",
  "bed",
  "dining table",
  "toilet",
  "tv",
  "laptop",
  "mouse",
  "remote",
  "keyboard",
  "cell phone",
  "microwave",
  "oven",
  "toaster",
  "sink",
  "refrigerator",
  "book",
  "clock",
  "vase",
  "scissors",
  "teddy bear",
  "hair drier",
  "toothbrush",
];

/** A detected box, normalized 0–1 over the source image. */
export interface Detection {
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
  /** COCO class name for object detections; faces leave it unset. */
  label?: string;
  /** Its shape, once `outlineObjects` has found it. */
  outline?: Outline;
}

/**
 * A shape as closed rings of [x, y], normalized 0–1 over the source. A ring
 * inside another is a hole: fill with the even-odd rule.
 */
export type Outline = ReadonlyArray<ReadonlyArray<readonly [x: number, y: number]>>;

export interface DetectFacesOptions extends RuntimeOptions {
  modelUrl?: string;
  /** Minimum face score. Defaults to 0.7. */
  scoreThreshold?: number;
  /** NMS overlap threshold. Defaults to 0.3 for YuNet, 0.35 for UltraFace. */
  iouThreshold?: number;
}

export interface DetectObjectsOptions extends RuntimeOptions {
  modelUrl?: string;
  /** Minimum class score. Defaults to 0.5 for D-FINE, 0.35 for YOLOX. */
  scoreThreshold?: number;
  /** YOLOX's per-class NMS overlap threshold. Defaults to 0.45. D-FINE needs none. */
  iouThreshold?: number;
}

/** RGBA bytes → UltraFace tensor data: RGB CHW, (v−127)/128. */
export function rgbaToUltraFaceTensor(data: Uint8ClampedArray, pixelCount: number): Float32Array {
  const chw = new Float32Array(pixelCount * 3);
  for (let p = 0; p < pixelCount; p++) {
    chw[p] = (data[p * 4] - 127) / 128;
    chw[pixelCount + p] = (data[p * 4 + 1] - 127) / 128;
    chw[pixelCount * 2 + p] = (data[p * 4 + 2] - 127) / 128;
  }
  return chw;
}

/** Intersection-over-union of two normalized boxes. */
export function iou(a: Detection, b: Detection): number {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

/** Greedy non-maximum suppression, highest score first. */
export function nms(detections: Detection[], iouThreshold: number): Detection[] {
  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const det of sorted) {
    if (kept.every((k) => iou(k, det) < iouThreshold)) kept.push(det);
  }
  return kept;
}

/**
 * Threshold the raw UltraFace outputs into candidate boxes (still
 * overlapping — run `nms` after). Boxes are clamped to the frame; empty or
 * inverted ones are dropped.
 */
export function decodeUltraFace(
  scores: Float32Array,
  boxes: Float32Array,
  count: number,
  scoreThreshold: number,
): Detection[] {
  const out: Detection[] = [];
  for (let i = 0; i < count; i++) {
    const score = scores[i * 2 + 1];
    if (score < scoreThreshold) continue;
    const x0 = Math.max(0, Math.min(1, boxes[i * 4]));
    const y0 = Math.max(0, Math.min(1, boxes[i * 4 + 1]));
    const x1 = Math.max(0, Math.min(1, boxes[i * 4 + 2]));
    const y1 = Math.max(0, Math.min(1, boxes[i * 4 + 3]));
    if (x1 <= x0 || y1 <= y0) continue;
    out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, score });
  }
  return out;
}

/**
 * Per-anchor grid coordinates and strides for YOLOX at 416: 52² + 26² + 13²
 * anchors, level-major in stride order 8/16/32.
 */
export function buildYoloxGrid(): { gridX: Int32Array; gridY: Int32Array; stride: Int32Array } {
  let total = 0;
  for (const s of YOLOX_STRIDES) total += (YOLOX_SIZE / s) ** 2;
  const gridX = new Int32Array(total);
  const gridY = new Int32Array(total);
  const stride = new Int32Array(total);
  let i = 0;
  for (const s of YOLOX_STRIDES) {
    const n = YOLOX_SIZE / s;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        gridX[i] = x;
        gridY[i] = y;
        stride[i] = s;
        i++;
      }
    }
  }
  return { gridX, gridY, stride };
}

/**
 * Letterboxed-canvas RGBA → YOLOX tensor data: CHW **BGR**, raw 0–255.
 * The canvas is expected to already hold the 114-gray letterbox.
 */
export function rgbaToYoloxTensor(data: Uint8ClampedArray, pixelCount: number): Float32Array {
  const chw = new Float32Array(pixelCount * 3);
  for (let p = 0; p < pixelCount; p++) {
    chw[p] = data[p * 4 + 2]; // B plane first
    chw[pixelCount + p] = data[p * 4 + 1];
    chw[pixelCount * 2 + p] = data[p * 4]; // R plane last
  }
  return chw;
}

/**
 * Decode raw YOLOX output [N,85] into thresholded candidate boxes,
 * normalized 0–1 over the source (still overlapping — run `nms` after).
 * `ratio` is the letterbox scale min(416/w, 416/h).
 */
export function decodeYolox(
  output: Float32Array,
  grid: { gridX: Int32Array; gridY: Int32Array; stride: Int32Array },
  ratio: number,
  srcWidth: number,
  srcHeight: number,
  scoreThreshold: number,
): Detection[] {
  const out: Detection[] = [];
  const count = grid.stride.length;
  for (let i = 0; i < count; i++) {
    const o = i * 85;
    const objectness = output[o + 4];
    // score = objectness × classProb ≤ objectness, so this skip is exact.
    if (objectness < scoreThreshold) continue;
    let bestCls = 0;
    let bestProb = 0;
    for (let c = 0; c < 80; c++) {
      const p = output[o + 5 + c];
      if (p > bestProb) {
        bestProb = p;
        bestCls = c;
      }
    }
    const score = objectness * bestProb;
    if (score < scoreThreshold) continue;
    const s = grid.stride[i];
    const cx = (output[o] + grid.gridX[i]) * s;
    const cy = (output[o + 1] + grid.gridY[i]) * s;
    const w = Math.exp(output[o + 2]) * s;
    const h = Math.exp(output[o + 3]) * s;
    // Back to source pixels, then normalize
    const x0 = Math.max(0, (cx - w / 2) / ratio);
    const y0 = Math.max(0, (cy - h / 2) / ratio);
    const x1 = Math.min(srcWidth, (cx + w / 2) / ratio);
    const y1 = Math.min(srcHeight, (cy + h / 2) / ratio);
    if (x1 <= x0 || y1 <= y0) continue;
    out.push({
      x: x0 / srcWidth,
      y: y0 / srcHeight,
      w: (x1 - x0) / srcWidth,
      h: (y1 - y0) / srcHeight,
      score,
      label: COCO_CLASSES[bestCls],
    });
  }
  return out;
}

/**
 * YuNet's input: longest side → `size`, the canvas padded bottom/right up to
 * multiples of 32 (the strides divide it evenly).
 */
export function yuNetCanvasSize(
  srcWidth: number,
  srcHeight: number,
  size = YUNET_SIZE,
): { width: number; height: number; scale: number; padWidth: number; padHeight: number } {
  const scale = size / Math.max(srcWidth, srcHeight, 1);
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));
  const pad = (v: number) => Math.ceil(v / 32) * 32;
  return { width, height, scale, padWidth: pad(width), padHeight: pad(height) };
}

/**
 * Decode YuNet's per-stride outputs (`cls_8`, `obj_8`, `bbox_8`, …) into
 * thresholded candidate boxes, normalized 0–1 over the source (still
 * overlapping — run `nms` after). Score = √(cls × obj); xy = (pred + cell)
 * · stride, wh = exp(pred) · stride, as OpenCV's FaceDetectorYN decodes.
 */
export function decodeYuNet(
  outputs: Record<string, Float32Array>,
  padWidth: number,
  padHeight: number,
  scale: number,
  srcWidth: number,
  srcHeight: number,
  scoreThreshold: number,
): Detection[] {
  const out: Detection[] = [];
  for (const s of YUNET_STRIDES) {
    const cls = outputs[`cls_${s}`];
    const obj = outputs[`obj_${s}`];
    const bbox = outputs[`bbox_${s}`];
    if (!cls || !obj || !bbox) continue;
    const cols = padWidth / s;
    const count = cols * (padHeight / s);
    for (let i = 0; i < count; i++) {
      const score = Math.sqrt(Math.min(Math.max(cls[i], 0), 1) * Math.min(Math.max(obj[i], 0), 1));
      if (score < scoreThreshold) continue;
      const cx = ((i % cols) + bbox[i * 4]) * s;
      const cy = (Math.floor(i / cols) + bbox[i * 4 + 1]) * s;
      const w = Math.exp(bbox[i * 4 + 2]) * s;
      const h = Math.exp(bbox[i * 4 + 3]) * s;
      const x0 = Math.max(0, (cx - w / 2) / scale);
      const y0 = Math.max(0, (cy - h / 2) / scale);
      const x1 = Math.min(srcWidth, (cx + w / 2) / scale);
      const y1 = Math.min(srcHeight, (cy + h / 2) / scale);
      if (x1 <= x0 || y1 <= y0) continue;
      out.push({
        x: x0 / srcWidth,
        y: y0 / srcHeight,
        w: (x1 - x0) / srcWidth,
        h: (y1 - y0) / srcHeight,
        score,
      });
    }
  }
  return out;
}

/** RGBA bytes → D-FINE tensor data: RGB CHW, 0–1 (no mean/std). */
export function rgbaToDFineTensor(data: Uint8ClampedArray, pixelCount: number): Float32Array {
  const chw = new Float32Array(pixelCount * 3);
  for (let p = 0; p < pixelCount; p++) {
    chw[p] = data[p * 4] / 255;
    chw[pixelCount + p] = data[p * 4 + 1] / 255;
    chw[pixelCount * 2 + p] = data[p * 4 + 2] / 255;
  }
  return chw;
}

/**
 * Decode D-FINE's queries: per query the best class by sigmoid score, boxes
 * as normalized cx/cy/w/h. The image was squashed to the square input, so
 * normalized boxes map straight back onto the source. One box per query —
 * the model was trained to give each object one, so there's no NMS.
 */
export function decodeDFine(
  logits: Float32Array,
  boxes: Float32Array,
  queries: number,
  classes: number,
  scoreThreshold: number,
): Detection[] {
  const out: Detection[] = [];
  // sigmoid is monotonic: compare logits, take one exp per query.
  const minLogit = Math.log(scoreThreshold / (1 - scoreThreshold));
  for (let q = 0; q < queries; q++) {
    let best = 0;
    let bestLogit = -Infinity;
    for (let c = 0; c < classes; c++) {
      const l = logits[q * classes + c];
      if (l > bestLogit) {
        bestLogit = l;
        best = c;
      }
    }
    if (bestLogit < minLogit) continue;
    const [cx, cy, w, h] = [boxes[q * 4], boxes[q * 4 + 1], boxes[q * 4 + 2], boxes[q * 4 + 3]];
    const x0 = Math.max(0, cx - w / 2);
    const y0 = Math.max(0, cy - h / 2);
    const x1 = Math.min(1, cx + w / 2);
    const y1 = Math.min(1, cy + h / 2);
    if (x1 <= x0 || y1 <= y0) continue;
    out.push({
      x: x0,
      y: y0,
      w: x1 - x0,
      h: y1 - y0,
      score: 1 / (1 + Math.exp(-bestLogit)),
      label: COCO_CLASSES[best],
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** NMS per class: boxes of different labels never suppress each other. */
export function nmsByClass(detections: Detection[], iouThreshold: number): Detection[] {
  const byLabel = new Map<string, Detection[]>();
  for (const d of detections) {
    const key = d.label ?? "";
    const list = byLabel.get(key);
    if (list) list.push(d);
    else byLabel.set(key, [d]);
  }
  const kept: Detection[] = [];
  for (const list of byLabel.values()) kept.push(...nms(list, iouThreshold));
  return kept.sort((a, b) => b.score - a.score);
}

export function sourceSize(source: HTMLImageElement | HTMLCanvasElement): [number, number] {
  return "naturalWidth" in source
    ? [source.naturalWidth, source.naturalHeight]
    : [source.width, source.height];
}

/** Draw `source` onto a fresh canvas and read its pixels back. */
export function pixels(
  source: HTMLImageElement | HTMLCanvasElement,
  canvasWidth: number,
  canvasHeight: number,
  drawWidth: number,
  drawHeight: number,
  fill?: string,
  drawX = 0,
  drawY = 0,
): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("[Retouch ML] Failed to create canvas context");
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
  ctx.drawImage(source, drawX, drawY, drawWidth, drawHeight);
  return ctx.getImageData(0, 0, canvasWidth, canvasHeight).data;
}

/** Detect COCO objects in an image or canvas. Boxes come back normalized 0–1. */
export function detectObjects(
  source: HTMLImageElement | HTMLCanvasElement,
  options: DetectObjectsOptions = {},
): Promise<Detection[]> {
  return findObjects(source, options, DFINE_SCORE);
}

/** `detectObjects` with D-FINE's default threshold chosen by the caller. */
export async function findObjects(
  source: HTMLImageElement | HTMLCanvasElement,
  options: DetectObjectsOptions,
  dfineScore: number,
): Promise<Detection[]> {
  const [srcW, srcH] = sourceSize(source);
  if (srcW < 2 || srcH < 2) return [];

  const ort = await loadOrt();
  const ratio = Math.min(YOLOX_SIZE / srcW, YOLOX_SIZE / srcH);
  const { session, results } = await runResilient(
    options.modelUrl ?? DEFAULT_OBJECT_MODEL_URL,
    options,
    (s) => {
      if (objectModelKind(s.outputNames) === "dfine") {
        const data = pixels(source, DFINE_SIZE, DFINE_SIZE, DFINE_SIZE, DFINE_SIZE);
        const tensor = rgbaToDFineTensor(data, DFINE_SIZE * DFINE_SIZE);
        return {
          [s.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, DFINE_SIZE, DFINE_SIZE]),
        };
      }
      const w = Math.round(srcW * ratio);
      const h = Math.round(srcH * ratio);
      const data = pixels(source, YOLOX_SIZE, YOLOX_SIZE, w, h, "rgb(114, 114, 114)");
      const tensor = rgbaToYoloxTensor(data, YOLOX_SIZE * YOLOX_SIZE);
      return {
        [s.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, YOLOX_SIZE, YOLOX_SIZE]),
      };
    },
  );

  if (objectModelKind(session.outputNames) === "dfine") {
    const logits = results.logits;
    const boxes = results.pred_boxes;
    const [, queries, classes] = logits.dims as number[];
    return decodeDFine(
      logits.data as Float32Array,
      boxes.data as Float32Array,
      queries,
      classes,
      options.scoreThreshold ?? dfineScore,
    );
  }
  const output = results[session.outputNames[0]].data as Float32Array;
  const candidates = decodeYolox(
    output,
    buildYoloxGrid(),
    ratio,
    srcW,
    srcH,
    options.scoreThreshold ?? YOLOX_SCORE,
  );
  return nmsByClass(candidates, options.iouThreshold ?? 0.45);
}

/** Detect faces in an image or canvas. Boxes come back normalized 0–1. */
export async function detectFaces(
  source: HTMLImageElement | HTMLCanvasElement,
  options: DetectFacesOptions = {},
): Promise<Detection[]> {
  const [srcW, srcH] = sourceSize(source);
  if (srcW < 2 || srcH < 2) return [];

  const ort = await loadOrt();
  const yu = yuNetCanvasSize(srcW, srcH);
  const { session, results } = await runResilient(
    options.modelUrl ?? DEFAULT_FACE_MODEL_URL,
    options,
    (s) => {
      if (faceModelKind(s.outputNames) === "yunet") {
        // The padding stays transparent black: zeros, as OpenCV pads.
        const data = pixels(source, yu.padWidth, yu.padHeight, yu.width, yu.height);
        const tensor = rgbaToYoloxTensor(data, yu.padWidth * yu.padHeight); // BGR, raw 0–255
        return {
          [s.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, yu.padHeight, yu.padWidth]),
        };
      }
      const data = pixels(source, INPUT_W, INPUT_H, INPUT_W, INPUT_H);
      const tensor = rgbaToUltraFaceTensor(data, INPUT_W * INPUT_H);
      return { [s.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, INPUT_H, INPUT_W]) };
    },
  );

  if (faceModelKind(session.outputNames) === "yunet") {
    const outputs: Record<string, Float32Array> = {};
    for (const name of session.outputNames) outputs[name] = results[name].data as Float32Array;
    const candidates = decodeYuNet(
      outputs,
      yu.padWidth,
      yu.padHeight,
      yu.scale,
      srcW,
      srcH,
      options.scoreThreshold ?? YUNET_SCORE,
    );
    return nms(candidates, options.iouThreshold ?? 0.3);
  }
  const scores = results[session.outputNames[0]];
  const boxes = results[session.outputNames[1]];
  const candidates = decodeUltraFace(
    scores.data as Float32Array,
    boxes.data as Float32Array,
    (scores.dims as number[])[1],
    options.scoreThreshold ?? ULTRAFACE_SCORE,
  );
  return nms(candidates, options.iouThreshold ?? 0.35);
}

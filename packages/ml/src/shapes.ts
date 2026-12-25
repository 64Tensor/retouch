import {
  COCO_CLASSES,
  type Detection,
  iou,
  type Outline,
  pixels,
  rgbaToDFineTensor,
  sourceSize,
} from "./detect";
import { loadOrt, type RuntimeOptions, runResilient } from "./runtime";

/**
 * Shapes for the objects Detect finds. Sparrow (Apache-2.0, 18 MB) sees the
 * photo whole, letterboxed to 640 on 114 gray, RGB 0–1, and gives 640
 * candidate boxes with 32 coefficients each, plus 32 prototype masks at
 * 160×160. A candidate's mask is its coefficients times the prototypes.
 *
 * D-FINE has already found and named the objects, so Sparrow's own boxes only
 * serve to pick the candidate for each. The mask becomes an outline: one path
 * that the layer draws, Pixelate clips to and Cut out fills, at any size.
 */
export const DEFAULT_SHAPE_MODEL_URL =
  "https://huggingface.co/64Tensor/sparrow-coco-onnx/resolve/4c001ebf94e86c9d3af77624da08b837c7b06e1f/model.onnx";

export interface ShapeOptions extends RuntimeOptions {
  modelUrl?: string;
}

const SIZE = 640;
/** Candidates below this are noise. */
const MIN_SCORE = 0.05;
/** How well a candidate's box has to fit the object's. */
const MIN_FIT = 0.5;
/** Candidates that fit the best one this well are the same object, and have a say in its mask. */
const SAME_OBJECT = 0.75;
/** Where the authors cut the mask: a probability of 0.47, as a logit. */
const MASK_LOGIT = Math.log(0.47 / 0.53);
/** Room around the object's box, as a share of it: a box can clip a hand or a tail. */
const BOX_ROOM = 0.03;
/** Pieces and holes smaller than this share of the biggest piece are specks. */
const SPECK = 0.01;
/** A shape that fills less of its box than this isn't the object. */
const MIN_FILL = 0.05;
/** Model pixels between the points where the mask is read. */
const TRACE_STEP = 2;

/** Where the photo sits in the model's square input. */
export interface Letterbox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function letterbox(srcWidth: number, srcHeight: number, size = SIZE): Letterbox {
  const scale = Math.min(size / srcWidth, size / srcHeight);
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));
  return {
    x: Math.floor((size - width) / 2),
    y: Math.floor((size - height) / 2),
    width,
    height,
  };
}

/** A model run, as flat arrays. */
export interface ShapeOutputs {
  /** Per candidate: x0, y0, x1, y1 in input pixels, score, class. */
  detections: Float32Array;
  /** Per candidate: one weight per prototype. */
  coefficients: Float32Array;
  /** Prototype masks, one after another. */
  prototypes: Float32Array;
  /** Prototypes, and how many weights a candidate has. */
  channels: number;
  /** A prototype's width and height. */
  gridWidth: number;
  gridHeight: number;
}

interface Candidate extends Detection {
  index: number;
}

/** The candidates worth matching, normalized 0–1 over the photo like the objects' boxes. */
function readCandidates(detections: Float32Array, frame: Letterbox): Candidate[] {
  const out: Candidate[] = [];
  for (let index = 0; index * 6 < detections.length; index++) {
    const o = index * 6;
    const score = detections[o + 4];
    if (!(score >= MIN_SCORE)) continue;
    const x0 = Math.max(0, (detections[o] - frame.x) / frame.width);
    const y0 = Math.max(0, (detections[o + 1] - frame.y) / frame.height);
    const x1 = Math.min(1, (detections[o + 2] - frame.x) / frame.width);
    const y1 = Math.min(1, (detections[o + 3] - frame.y) / frame.height);
    if (!(x1 > x0 && y1 > y0)) continue;
    const label = COCO_CLASSES[Math.round(detections[o + 5])];
    out.push({ index, x: x0, y: y0, w: x1 - x0, h: y1 - y0, score, label });
  }
  return out;
}

/**
 * The mask weights for `object`: those of the candidate that fits its box
 * best, preferring its own class, averaged with that candidate's near-copies
 * as the authors do. Null when nothing fits.
 */
function weightsFor(
  object: Detection,
  candidates: readonly Candidate[],
  { coefficients, channels }: ShapeOutputs,
): Float32Array | null {
  let best: Candidate | null = null;
  let bestRank = 0;
  for (const candidate of candidates) {
    const fit = iou(object, candidate);
    if (fit < MIN_FIT) continue;
    const rank =
      fit * fit * Math.sqrt(candidate.score) * (candidate.label === object.label ? 2 : 1);
    if (rank > bestRank) {
      best = candidate;
      bestRank = rank;
    }
  }
  if (!best) return null;
  const weights = new Float32Array(channels);
  let total = 0;
  for (const candidate of candidates) {
    if (candidate.label !== best.label || iou(best, candidate) < SAME_OBJECT) continue;
    // Capped, so a near-copy that fits the object worse can't outvote the best.
    const say = Math.min(1, candidate.score / best.score) ** 6;
    total += say;
    for (let c = 0; c < channels; c++) {
      weights[c] += say * coefficients[candidate.index * channels + c];
    }
  }
  for (let c = 0; c < channels; c++) weights[c] /= total;
  return weights;
}

/** Twice the area inside a ring; negative for a hole. */
function signedArea(ring: ReadonlyArray<readonly [number, number]>): number {
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    twice += bx * ay - ax * by;
  }
  return twice;
}

/** A cell's sides, in the order the table below names them. */
const [TOP, RIGHT, BOTTOM, LEFT] = [0, 1, 2, 3];

/**
 * Marching squares: for each set of corners inside (top-left 1, top-right 2,
 * bottom-right 4, bottom-left 8), the sides the line enters and leaves by,
 * always with the inside on its left. 5 and 10 are split by the cell's middle.
 */
const CELL_LINES: ReadonlyArray<ReadonlyArray<readonly [from: number, to: number]>> = [
  [],
  [[LEFT, TOP]],
  [[TOP, RIGHT]],
  [[LEFT, RIGHT]],
  [[RIGHT, BOTTOM]],
  [],
  [[TOP, BOTTOM]],
  [[LEFT, BOTTOM]],
  [[BOTTOM, LEFT]],
  [[BOTTOM, TOP]],
  [],
  [[BOTTOM, RIGHT]],
  [[RIGHT, LEFT]],
  [[RIGHT, TOP]],
  [[TOP, LEFT]],
  [],
];
const CORNERS_APART: Record<number, ReadonlyArray<readonly [number, number]>> = {
  5: [
    [LEFT, TOP],
    [RIGHT, BOTTOM],
  ],
  10: [
    [TOP, RIGHT],
    [BOTTOM, LEFT],
  ],
};
const CORNERS_JOINED: Record<number, ReadonlyArray<readonly [number, number]>> = {
  5: [
    [LEFT, BOTTOM],
    [RIGHT, TOP],
  ],
  10: [
    [TOP, LEFT],
    [BOTTOM, RIGHT],
  ],
};

/**
 * The lines where a field crosses zero, as closed rings around what's above
 * it. `values` is row by row at the crossings of `xs` and `ys`; beyond them
 * counts as outside, so a shape that reaches the edge is closed along it.
 */
export function traceRings(
  values: Float32Array,
  xs: readonly number[],
  ys: readonly number[],
): Array<Array<readonly [number, number]>> {
  const cols = xs.length + 2;
  const rows = ys.length + 2;
  // A border of "outside", in the same place as the edge itself.
  const px = [xs[0], ...xs, xs[xs.length - 1]];
  const py = [ys[0], ...ys, ys[ys.length - 1]];
  const at = (i: number, j: number): number =>
    i === 0 || j === 0 || i === cols - 1 || j === rows - 1
      ? -1
      : values[(j - 1) * xs.length + i - 1];

  /** Each side of a cell, numbered once for the two cells that share it. */
  const sideId = (i: number, j: number, side: number): number => {
    if (side === TOP) return 2 * (j * cols + i);
    if (side === BOTTOM) return 2 * ((j + 1) * cols + i);
    return 2 * (j * cols + i + (side === RIGHT ? 1 : 0)) + 1;
  };
  const crossing = (id: number): readonly [number, number] => {
    const cell = id >> 1;
    const i = cell % cols;
    const j = (cell - i) / cols;
    const a = at(i, j);
    const [i2, j2] = id & 1 ? [i, j + 1] : [i + 1, j];
    const t = a / (a - at(i2, j2));
    return [px[i] + (px[i2] - px[i]) * t, py[j] + (py[j2] - py[j]) * t];
  };

  const next = new Map<number, number>();
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const [tl, tr, br, bl] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const inside = (tl > 0 ? 1 : 0) | (tr > 0 ? 2 : 0) | (br > 0 ? 4 : 0) | (bl > 0 ? 8 : 0);
      const split = tl + tr + br + bl > 0 ? CORNERS_JOINED[inside] : CORNERS_APART[inside];
      for (const [from, to] of split ?? CELL_LINES[inside]) {
        next.set(sideId(i, j, from), sideId(i, j, to));
      }
    }
  }

  const rings: Array<Array<readonly [number, number]>> = [];
  for (const start of next.keys()) {
    const ring: Array<readonly [number, number]> = [];
    let id: number | undefined = start;
    while (id !== undefined && next.has(id)) {
      const following: number | undefined = next.get(id);
      next.delete(id);
      ring.push(crossing(id));
      id = following;
    }
    if (ring.length > 2) rings.push(ring);
  }
  return rings;
}

/** The outline of one object's mask, or null when there's no shape to speak of. */
function traceMask(
  object: Detection,
  weights: Float32Array,
  { prototypes, channels, gridWidth, gridHeight }: ShapeOutputs,
  frame: Letterbox,
): Outline | null {
  // The object's box with a little room, inside the photo, in input pixels.
  const x0 = frame.x + Math.max(0, object.x - object.w * BOX_ROOM) * frame.width;
  const y0 = frame.y + Math.max(0, object.y - object.h * BOX_ROOM) * frame.height;
  const x1 = frame.x + Math.min(1, object.x + object.w * (1 + BOX_ROOM)) * frame.width;
  const y1 = frame.y + Math.min(1, object.y + object.h * (1 + BOX_ROOM)) * frame.height;
  if (!(x1 > x0 && y1 > y0)) return null;

  // The mask on the prototypes' own grid, only where the box is.
  const clampTo = (v: number, max: number): number => Math.min(max, Math.max(0, v));
  const toGridX = gridWidth / SIZE;
  const toGridY = gridHeight / SIZE;
  const gx0 = clampTo(Math.floor(x0 * toGridX - 0.5), gridWidth - 1);
  const gy0 = clampTo(Math.floor(y0 * toGridY - 0.5), gridHeight - 1);
  const gx1 = clampTo(Math.ceil(x1 * toGridX - 0.5), gridWidth - 1);
  const gy1 = clampTo(Math.ceil(y1 * toGridY - 0.5), gridHeight - 1);
  const maskWidth = gx1 - gx0 + 1;
  const mask = new Float32Array(maskWidth * (gy1 - gy0 + 1)).fill(-MASK_LOGIT);
  for (let c = 0; c < channels; c++) {
    const weight = weights[c];
    const plane = c * gridWidth * gridHeight;
    for (let gy = gy0; gy <= gy1; gy++) {
      const row = plane + gy * gridWidth;
      const into = (gy - gy0) * maskWidth - gx0;
      for (let gx = gx0; gx <= gx1; gx++) mask[into + gx] += weight * prototypes[row + gx];
    }
  }

  // Read between its points, finer than the grid, and trace that.
  const steps = (length: number): number => Math.max(4, Math.ceil(length / TRACE_STEP));
  const spread = (from: number, to: number): number[] => {
    const n = steps(to - from);
    return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  };
  const xs = spread(x0, x1);
  const ys = spread(y0, y1);
  const values = new Float32Array(xs.length * ys.length);
  ys.forEach((y, j) => {
    const gy = Math.min(gy1, Math.max(gy0, y * toGridY - 0.5));
    const top = Math.min(gy1, Math.floor(gy));
    const below = Math.min(gy1, top + 1);
    const ty = gy - top;
    xs.forEach((x, i) => {
      const gx = Math.min(gx1, Math.max(gx0, x * toGridX - 0.5));
      const left = Math.min(gx1, Math.floor(gx));
      const right = Math.min(gx1, left + 1);
      const tx = gx - left;
      const read = (cx: number, cy: number): number => mask[(cy - gy0) * maskWidth + cx - gx0];
      values[j * xs.length + i] =
        (read(left, top) * (1 - tx) + read(right, top) * tx) * (1 - ty) +
        (read(left, below) * (1 - tx) + read(right, below) * tx) * ty;
    });
  });

  const rings = traceRings(values, xs, ys);
  const areas = rings.map(signedArea);
  const biggest = Math.max(0, ...areas);
  const kept = rings.filter((_, i) => Math.abs(areas[i]) >= biggest * SPECK);
  const filled = areas.reduce((sum, area) => sum + area, 0) / 2;
  if (biggest === 0 || filled < (x1 - x0) * (y1 - y0) * MIN_FILL) return null;
  return kept.map((ring) =>
    ring.map(([x, y]) => [(x - frame.x) / frame.width, (y - frame.y) / frame.height] as const),
  );
}

/** Give each object the shape the model saw in its box. One it saw nothing in goes without. */
export function decodeShapes(
  objects: readonly Detection[],
  outputs: ShapeOutputs,
  frame: Letterbox,
): Detection[] {
  const candidates = readCandidates(outputs.detections, frame);
  return objects.map((object) => {
    const { outline: _, ...plain } = object;
    const weights = weightsFor(object, candidates, outputs);
    const outline = weights && traceMask(object, weights, outputs, frame);
    return outline ? { ...plain, outline } : plain;
  });
}

/**
 * Find the shapes of objects already found in `source`, by `detectObjects`
 * say. The same objects come back in the same order, with an `outline` on
 * each one whose shape was found.
 */
export async function outlineObjects(
  source: HTMLImageElement | HTMLCanvasElement,
  objects: readonly Detection[],
  options: ShapeOptions = {},
): Promise<Detection[]> {
  const [width, height] = sourceSize(source);
  if (objects.length === 0 || width < 2 || height < 2) return [...objects];
  const ort = await loadOrt();
  const frame = letterbox(width, height);
  const { results } = await runResilient(
    options.modelUrl ?? DEFAULT_SHAPE_MODEL_URL,
    options,
    (session) => {
      const gray = "rgb(114, 114, 114)";
      const data = pixels(source, SIZE, SIZE, frame.width, frame.height, gray, frame.x, frame.y);
      const tensor = rgbaToDFineTensor(data, SIZE * SIZE);
      return { [session.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, SIZE, SIZE]) };
    },
  );
  const { detections, coefficients, prototypes } = results;
  if (!detections || !coefficients || !prototypes) {
    throw new Error("[Retouch ML] This model doesn't give shapes");
  }
  const [, channels, gridHeight, gridWidth] = prototypes.dims as number[];
  return decodeShapes(
    objects,
    {
      detections: detections.data as Float32Array,
      coefficients: coefficients.data as Float32Array,
      prototypes: prototypes.data as Float32Array,
      channels,
      gridWidth,
      gridHeight,
    },
    frame,
  );
}

/** Add an outline to the current path, scaled to a canvas. Fill or clip it with "evenodd". */
export function traceOutline(
  ctx: CanvasRenderingContext2D,
  outline: Outline,
  width: number,
  height: number,
): void {
  for (const ring of outline) {
    ring.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * width, y * height);
      else ctx.lineTo(x * width, y * height);
    });
    ctx.closePath();
  }
}

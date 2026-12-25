import type { Detection } from "../src/detect";
import { decodeShapes, letterbox, type ShapeOutputs, traceRings } from "../src/shapes";

type Ring = ReadonlyArray<readonly [number, number]>;

/** Shoelace area: the same whichever way round. */
function areaOf(ring: Ring): number {
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    twice += ax * by - bx * ay;
  }
  return Math.abs(twice) / 2;
}

const bounds = (ring: Ring) => ({
  x0: Math.min(...ring.map((p) => p[0])),
  y0: Math.min(...ring.map((p) => p[1])),
  x1: Math.max(...ring.map((p) => p[0])),
  y1: Math.max(...ring.map((p) => p[1])),
});

/** A picture of a field: "#" is inside, anything else outside. */
function field(...rows: string[]) {
  const values = new Float32Array(rows.flatMap((row) => [...row].map((c) => (c === "#" ? 1 : -1))));
  return traceRings(
    values,
    [...rows[0]].map((_, i) => i),
    rows.map((_, j) => j),
  );
}

describe("letterbox", () => {
  it("centers the photo in the square, whole", () => {
    expect(letterbox(1280, 960)).toEqual({ x: 0, y: 80, width: 640, height: 480 });
    expect(letterbox(300, 600)).toEqual({ x: 160, y: 0, width: 320, height: 640 });
  });
});

describe("traceRings", () => {
  it("draws nothing around nothing", () => {
    expect(field("...", "...", "...")).toEqual([]);
  });

  it("closes one ring around a shape, halfway to its neighbors", () => {
    const rings = field("....", ".##.", ".##.", "....");
    expect(rings).toHaveLength(1);
    expect(bounds(rings[0])).toEqual({ x0: 0.5, y0: 0.5, x1: 2.5, y1: 2.5 });
  });

  it("closes a shape that reaches the edge along the edge", () => {
    const rings = field("###", "###", "###");
    expect(rings).toHaveLength(1);
    expect(bounds(rings[0])).toEqual({ x0: 0, y0: 0, x1: 2, y1: 2 });
    expect(areaOf(rings[0])).toBeCloseTo(4);
  });

  it("gives a hole a ring of its own", () => {
    const rings = field("#####", "#...#", "#...#", "#...#", "#####");
    expect(rings).toHaveLength(2);
    expect(rings.map(areaOf).sort((a, b) => b - a)[0]).toBeCloseTo(16);
  });

  it("keeps pieces apart", () => {
    expect(field("#..#", "#..#")).toHaveLength(2);
  });

  it("closes every ring where only corners touch", () => {
    for (const rings of [field("#..", ".#.", "..#"), field("..#", ".#.", "#..")]) {
      expect(rings.length).toBeGreaterThan(0);
      for (const ring of rings) expect(ring.length).toBeGreaterThan(2);
    }
  });
});

describe("decodeShapes", () => {
  const GRID = 160;
  /** The photo fills the square, so a share of one is the same share of the other. */
  const frame = letterbox(640, 640);
  const PERSON = 0;
  const DOG = 16;

  /** Two prototypes: a disc in the middle, and everything. */
  function outputs(rows: number[][], coefficients: number[][]): ShapeOutputs {
    const prototypes = new Float32Array(2 * GRID * GRID).fill(1);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        prototypes[y * GRID + x] = Math.hypot(x + 0.5 - 80, y + 0.5 - 80) < 40 ? 1 : -1;
      }
    }
    return {
      detections: new Float32Array(rows.flat()),
      coefficients: new Float32Array(coefficients.flat()),
      prototypes,
      channels: 2,
      gridWidth: GRID,
      gridHeight: GRID,
    };
  }
  const object = (x: number, y: number, w: number, h: number, label = "person"): Detection => ({
    x,
    y,
    w,
    h,
    score: 0.9,
    label,
  });

  it("traces the object's mask, in shares of the photo", () => {
    const seen = outputs([[160, 160, 480, 480, 0.9, PERSON]], [[5, 0]]);
    const [found] = decodeShapes([object(0.25, 0.25, 0.5, 0.5)], seen, frame);
    expect(found.outline).toHaveLength(1);
    const ring = found.outline?.[0] ?? [];
    // A disc of a quarter of the photo's width.
    expect(areaOf(ring)).toBeCloseTo(Math.PI * 0.25 ** 2, 2);
    expect(bounds(ring).x0).toBeCloseTo(0.25, 2);
    expect(bounds(ring).y1).toBeCloseTo(0.75, 2);
    // Everything else about the object stays.
    expect(found).toMatchObject(object(0.25, 0.25, 0.5, 0.5));
  });

  it("maps the shape back through the letterbox", () => {
    // A 2:1 photo sits in the middle 320 rows, so the disc fills its height.
    const wide = letterbox(1000, 500);
    const seen = outputs([[160, 160, 480, 480, 0.9, PERSON]], [[5, 0]]);
    const [found] = decodeShapes([object(0.25, 0, 0.5, 1)], seen, wide);
    const { x0, y0, x1, y1 } = bounds(found.outline?.[0] ?? []);
    expect(x0).toBeCloseTo(0.25, 2);
    expect(x1).toBeCloseTo(0.75, 2);
    expect(y0).toBeCloseTo(0, 2);
    expect(y1).toBeCloseTo(1, 2);
  });

  it("prefers the candidate of the object's own class", () => {
    const box = [160, 160, 480, 480];
    const seen = outputs(
      [
        [...box, 0.9, DOG],
        [...box, 0.6, PERSON],
      ],
      [
        [0, 5],
        [5, 0],
      ],
    );
    const [person] = decodeShapes([object(0.25, 0.25, 0.5, 0.5)], seen, frame);
    const [dog] = decodeShapes([object(0.25, 0.25, 0.5, 0.5, "dog")], seen, frame);
    expect(areaOf(person.outline?.[0] ?? [])).toBeCloseTo(Math.PI * 0.25 ** 2, 2);
    // The dog's mask is everything, held to its box and a little room.
    expect(areaOf(dog.outline?.[0] ?? [])).toBeCloseTo(0.53 ** 2, 2);
  });

  it("leaves an object nothing fits, or with an empty mask, without a shape", () => {
    const elsewhere = outputs([[0, 0, 100, 100, 0.9, PERSON]], [[5, 0]]);
    const empty = outputs([[160, 160, 480, 480, 0.9, PERSON]], [[0, -5]]);
    const unsure = outputs([[160, 160, 480, 480, 0.01, PERSON]], [[5, 0]]);
    for (const seen of [elsewhere, empty, unsure]) {
      const [found] = decodeShapes([object(0.25, 0.25, 0.5, 0.5)], seen, frame);
      expect(found.outline).toBeUndefined();
    }
  });
});

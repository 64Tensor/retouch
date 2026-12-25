import type { EditorToolPlugin, ToolContext } from "@64tensor/retouch";
import { DEFAULT_EDITS } from "../../retouch/src/constants";
import { createObjectLayer } from "../../retouch/src/ui/editor/object-layer";
import { createTaskRegistry } from "../../retouch/src/ui/editor/tasks";
import { createToolUi } from "../../retouch/src/ui/editor/tool-ui";
import {
  DEFAULT_FACE_MODEL_URL,
  DEFAULT_OBJECT_MODEL_URL,
  type Detection,
  detectObjects,
} from "../src/detect";
import { installMlTools, type MlToolsOptions } from "../src/plugin";
import { DEFAULT_SHAPE_MODEL_URL, outlineObjects } from "../src/shapes";

vi.mock("../src/detect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/detect")>();
  return { ...actual, detectFaces: vi.fn(), detectObjects: vi.fn() };
});
vi.mock("../src/shapes", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/shapes")>();
  return { ...actual, outlineObjects: vi.fn() };
});
const { detectFaces } = await import("../src/detect");

const DOG: Detection = { x: 0.1, y: 0.1, w: 0.4, h: 0.4, score: 0.9, label: "dog" };
const CAT: Detection = { x: 0.6, y: 0.6, w: 0.2, h: 0.2, score: 0.8, label: "cat" };
const TRIANGLE = [
  [
    [0.1, 0.1],
    [0.5, 0.1],
    [0.3, 0.5],
  ],
] as const;

function context(): ToolContext {
  const image = new Image();
  Object.defineProperty(image, "naturalWidth", { value: 800 });
  Object.defineProperty(image, "naturalHeight", { value: 600 });
  const canvasArea = document.createElement("div");
  const container = document.createElement("div");
  canvasArea.appendChild(container);
  document.body.appendChild(canvasArea);
  const entry = {
    id: "e1",
    kind: "image",
    file: new File(["x"], "photo.jpg", { type: "image/jpeg" }),
    image,
    edits: structuredClone(DEFAULT_EDITS),
  };
  return {
    kind: "image",
    entry: entry as never,
    edits: entry.edits,
    render: vi.fn(),
    record: vi.fn(),
    undoable: vi.fn(),
    canvasArea,
    ui: createToolUi(),
    objects: (options) =>
      createObjectLayer(options, {
        host: () => container,
        area: canvasArea,
        signal: new AbortController().signal,
      }),
    preview: () => "",
    reveal: async () => () => {},
    applied: () => 0,
    tasks: createTaskRegistry().tasksFor(entry),
  };
}

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise((r) => setTimeout(r, 0));
};

describe("Detect's shapes", () => {
  let saved: string[];

  beforeEach(() => {
    saved = [DEFAULT_FACE_MODEL_URL, DEFAULT_OBJECT_MODEL_URL, DEFAULT_SHAPE_MODEL_URL];
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      value: {
        open: async () => ({
          match: async (url: RequestInfo | URL) =>
            saved.includes(String(url)) ? new Response("w") : undefined,
        }),
      },
    });
    vi.mocked(detectObjects).mockReset().mockResolvedValue([DOG, CAT]);
    vi.mocked(detectFaces)
      .mockReset()
      .mockResolvedValue([{ ...DOG, label: undefined }]);
    vi.mocked(outlineObjects)
      .mockReset()
      .mockResolvedValue([{ ...DOG, outline: TRIANGLE }, CAT]);
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function open(options: MlToolsOptions = {}) {
    const tools = new Map<string, EditorToolPlugin>();
    installMlTools(
      {
        constructor: { registerTool: (plugin: EditorToolPlugin) => tools.set(plugin.id, plugin) },
      } as never,
      options,
    );
    const ctx = context();
    const pane = (tools.get("detect") as EditorToolPlugin).mount(ctx);
    document.body.appendChild(pane.root);
    pane.onActivate?.();
    await flush();
    const button = (label: string) =>
      [...pane.root.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent === label);
    const isShown = (label: string) => {
      const found = button(label);
      return found !== undefined && found.closest("[hidden]") === null;
    };
    const press = async (label: string) => {
      button(label)?.click();
      await flush();
    };
    const paths = () =>
      [...ctx.canvasArea.querySelectorAll(".rt-objects__shape")].map(
        (path) => path.getAttribute("d") ?? "",
      );
    return { pane, isShown, press, paths };
  }

  it("offers shapes for objects, and not for faces", async () => {
    const { isShown, press } = await open();
    expect(isShown("Shapes")).toBe(false);
    await press("Find faces");
    expect(isShown("Shapes")).toBe(false);
    await press("Find objects");
    expect(isShown("Shapes")).toBe(true);
    expect(isShown("Cut out")).toBe(false);
    expect(outlineObjects).not.toHaveBeenCalled();
  });

  it("names what this run found, not the last", async () => {
    const { pane, press } = await open();
    const flags = () =>
      [...document.querySelectorAll(".rt-objects__tag")].map((t) => t.textContent);
    await press("Find objects");
    expect(flags()).toEqual(["dog", "cat"]);
    await press("Find faces");
    expect(flags()).toEqual(["face"]);
    expect(pane.root.textContent).toContain("1 face");
  });

  it("offers the download first, and leaves the boxes until it's here", async () => {
    saved.pop();
    const { pane, press, paths } = await open();
    const strips = () =>
      [...pane.root.querySelectorAll<HTMLElement>("button")].filter(
        (b) => b.textContent?.includes("Download") && b.closest("[hidden]") === null,
      );
    await press("Find objects");
    expect(strips()).toHaveLength(0);
    await press("Shapes");
    expect(strips()).toHaveLength(1);
    expect(outlineObjects).not.toHaveBeenCalled();
    expect(paths()[0]).toBe("M0.1,0.1 0.5,0.1 0.5,0.5 0.1,0.5Z");
  });

  it("outlines the objects, says which kept a box, and goes back to boxes", async () => {
    const { pane, isShown, press, paths } = await open();
    await press("Find objects");
    await press("Shapes");
    expect(paths()[0]).toBe("M0.1,0.1 0.5,0.1 0.3,0.5Z");
    expect(pane.root.textContent).toContain("No shape found for 1 of 2, so a box stays.");
    expect(isShown("Cut out")).toBe(true);
    expect(isShown("Hide shapes")).toBe(true);

    await press("Boxes");
    expect(paths()[0]).toBe("M0.1,0.1 0.5,0.1 0.5,0.5 0.1,0.5Z");
    expect(isShown("Cut out")).toBe(false);

    // The shapes are kept: asking again doesn't look again.
    await press("Shapes");
    expect(paths()[0]).toBe("M0.1,0.1 0.5,0.1 0.3,0.5Z");
    expect(outlineObjects).toHaveBeenCalledTimes(1);
  });

  it("keeps the choice for the next run", async () => {
    const { press, paths } = await open();
    await press("Find objects");
    await press("Shapes");
    await press("Find objects");
    expect(outlineObjects).toHaveBeenCalledTimes(2);
    expect(paths()[0]).toBe("M0.1,0.1 0.5,0.1 0.3,0.5Z");
  });

  it("leaves the choice out when the app turns shapes off", async () => {
    const { isShown, press } = await open({ detect: { shapes: false } });
    await press("Find objects");
    expect(isShown("Shapes")).toBe(false);
  });
});

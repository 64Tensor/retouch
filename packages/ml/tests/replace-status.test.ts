import type { EditorToolPlugin, ToolContext } from "@64tensor/retouch";
import { DEFAULT_EDITS } from "../../retouch/src/constants";
import { createObjectLayer } from "../../retouch/src/ui/editor/object-layer";
import { createTaskRegistry } from "../../retouch/src/ui/editor/tasks";
import { createToolUi } from "../../retouch/src/ui/editor/tool-ui";
import { DEFAULT_DENOISE_DATA_URL, DEFAULT_DENOISE_MODEL_URL } from "../src/denoise";
import { DEFAULT_FACE_MODEL_URL, DEFAULT_OBJECT_MODEL_URL } from "../src/detect";
import { installMlTools } from "../src/plugin";

vi.mock("../src/denoise", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/denoise")>();
  return {
    ...actual,
    denoiseImage: vi.fn(
      async (
        _image: unknown,
        options: { onTileProgress?: (done: number, total: number) => void },
      ) => {
        options.onTileProgress?.(1, 1);
        return document.createElement("canvas");
      },
    ),
  };
});

vi.mock("../src/detect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/detect")>();
  return {
    ...actual,
    detectFaces: vi.fn(async () => [{ x: 0.4, y: 0.3, w: 0.2, h: 0.2, score: 0.9 }]),
  };
});

/**
 * A pane's context on a photo whose pixel changes are `applied`, as
 * Retouch keeps them: Undo takes the last one off.
 */
function context(applied: string[]): ToolContext {
  const image = new Image();
  Object.defineProperty(image, "naturalWidth", { value: 800 });
  Object.defineProperty(image, "naturalHeight", { value: 600 });
  const canvasArea = document.createElement("div");
  const container = document.createElement("div");
  container.appendChild(document.createElement("canvas"));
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
    applied: (tool) => applied.filter((t) => t === tool).length,
    tasks: createTaskRegistry().tasksFor(entry),
  };
}

const flush = async (times = 4) => {
  for (let i = 0; i < times; i++) await new Promise((r) => setTimeout(r, 0));
};

type Pane = ReturnType<EditorToolPlugin["mount"]>;

/** The line saying the tool's change is in the photo. */
const appliedLine = (pane: Pane | null) => pane?.root.querySelector<HTMLElement>(".rt-ml-applied");
/** The run's own status line. */
const status = (pane: Pane | null) =>
  pane?.root.querySelector<HTMLElement>(".rt-status:not(.rt-ml-applied)");
const press = (pane: Pane | null, label: string) =>
  [...(pane?.root.querySelectorAll("button") ?? [])].find((b) => b.textContent === label)?.click();

/**
 * The ML tools on a stand-in for Retouch that keeps `applied` as Retouch
 * does, and, as the editor does, mounts the tool's pane afresh on the new pixels.
 */
function install(ctx: ToolContext, applied: string[]) {
  const tools = new Map<string, EditorToolPlugin>();
  const remounts: Pane[] = [];
  installMlTools({
    constructor: { registerTool: (plugin: EditorToolPlugin) => tools.set(plugin.id, plugin) },
    replaceImageSource: async (_id: string, _file: File, options: { tool?: string }) => {
      if (options.tool) applied.push(options.tool);
      const pane = tools.get(options.tool ?? "")?.mount(ctx);
      if (pane) {
        document.body.appendChild(pane.root);
        remounts.push(pane);
      }
    },
  } as never);
  const mount = (id: string): Pane => {
    const pane = (tools.get(id) as EditorToolPlugin).mount(ctx);
    document.body.appendChild(pane.root);
    return pane;
  };
  return { mount, last: () => remounts.at(-1) ?? null };
}

describe("a tool that replaces the photo", () => {
  const toBlob = HTMLCanvasElement.prototype.toBlob;
  const getContext = HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    HTMLCanvasElement.prototype.toBlob = (callback: BlobCallback) => {
      callback(new Blob(["x"], { type: "image/jpeg" }));
    };
    HTMLCanvasElement.prototype.getContext = (() => ({
      drawImage() {},
      imageSmoothingEnabled: true,
    })) as never;
    // The models are on this device, so the actions are on.
    const saved = [
      DEFAULT_DENOISE_MODEL_URL,
      DEFAULT_DENOISE_DATA_URL,
      DEFAULT_FACE_MODEL_URL,
      DEFAULT_OBJECT_MODEL_URL,
    ];
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      value: {
        open: async () => ({
          match: async (url: RequestInfo | URL) =>
            saved.includes(String(url)) ? new Response("w") : undefined,
        }),
      },
    });
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.toBlob = toBlob;
    HTMLCanvasElement.prototype.getContext = getContext;
    document.body.innerHTML = "";
  });

  it("says it's applied, once, for as long as the change is in the photo", async () => {
    const applied: string[] = [];
    const ctx = context(applied);
    const { mount, last } = install(ctx, applied);

    // Nothing applied yet: nothing to say.
    const pane = mount("denoise");
    await flush();
    expect(appliedLine(pane)?.hidden).toBe(true);

    press(pane, "Remove the noise");
    await flush();
    expect(applied).toEqual(["denoise"]);
    expect(appliedLine(last())?.dataset.state).toBe("done");
    expect(appliedLine(last())?.textContent).toContain("Noise removed");
    // The applied line says it; the run's status doesn't say it again.
    expect(status(last())?.hidden).toBe(true);

    // Opened again later, it still says so.
    expect(appliedLine(mount("denoise"))?.textContent).toContain("Noise removed");

    // Again: it counts.
    press(last(), "Remove the noise");
    await flush();
    expect(appliedLine(last())?.textContent).toContain("2×");

    // Undone, both times: the editor remounts, with nothing to say.
    applied.length = 0;
    expect(appliedLine(mount("denoise"))?.hidden).toBe(true);
  });

  it("only says so in the tool that made the change", async () => {
    const ctx = context(["denoise"]);
    const { mount } = install(ctx, []);
    expect(appliedLine(mount("cutout"))?.hidden).toBe(true);
    expect(appliedLine(mount("denoise"))?.hidden).toBe(false);
  });

  it("keeps Detect's finds on its status line beside Pixelated", async () => {
    const applied: string[] = [];
    const ctx = context(applied);
    const { mount, last } = install(ctx, applied);
    const pane = mount("detect");
    await flush();

    press(pane, "Find faces");
    await flush();
    expect(status(pane)?.textContent).toContain("1 face");

    press(pane, "Pixelate");
    await flush();
    expect(applied).toEqual(["detect"]);
    expect(appliedLine(last())?.textContent).toContain("Pixelated");
    expect(status(last())?.hidden).toBe(false);
    expect(status(last())?.textContent).toContain("1 face");
  });
});

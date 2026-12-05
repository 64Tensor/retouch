import { Retouch } from "../src/retouch";
import type { MediaEntry } from "../src/types";
import { registerEditorTool, type ToolContext } from "../src/ui/editor/tool-registry";
import { stubLayout } from "./editor-helpers";

// jsdom decodes no images, so files become entries here without loading.
vi.mock("../src/utils/image", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/image")>();
  const { DEFAULT_EDITS } = await import("../src/constants");
  const image = () => {
    const img = new Image();
    Object.defineProperty(img, "naturalWidth", { value: 1200 });
    Object.defineProperty(img, "naturalHeight", { value: 800 });
    return img;
  };
  return {
    ...actual,
    revokeThumbnailUrl: vi.fn(),
    createThumbnailUrl: vi.fn(() => "blob:thumb"),
    loadImage: vi.fn(async () => image()),
    processFiles: async (files: File[]) => {
      const entries: MediaEntry[] = files.map((file) => ({
        kind: "image",
        id: `id-${file.name}`,
        file,
        image: image(),
        thumbnailUrl: `blob:${file.name}`,
        edits: structuredClone(DEFAULT_EDITS),
        edited: false,
      }));
      return { entries, rejected: [] };
    },
  };
});

/** A tool that keeps the context of its latest pane: each pixel change mounts a new one. */
let probe: ToolContext;
registerEditorTool({
  id: "probe",
  label: "Probe",
  icon: "<svg></svg>",
  mount(ctx) {
    probe = ctx;
    return { root: document.createElement("div") };
  },
});

const png = (name: string) => new File(["x"], name, { type: "image/png" });
/** Click Undo or Redo; a step on other pixels swaps them back a moment later. */
async function press(label: "Undo" | "Redo"): Promise<void> {
  (document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).click();
  await new Promise((r) => setTimeout(r, 0));
}

describe("what tools applied to the photo", () => {
  let retouch: Retouch;
  let restoreLayout: () => void;

  beforeEach(async () => {
    restoreLayout = stubLayout(800, 600);
    const container = document.createElement("div");
    document.body.appendChild(container);
    retouch = new Retouch({ target: container });
    await retouch.addFiles([png("a.png")]);
    retouch.openEditor("id-a.png", { tool: "probe" });
  });

  afterEach(() => {
    retouch.destroy();
    document.body.innerHTML = "";
    restoreLayout();
  });

  it("counts each tool's pixel changes, and Undo and Redo take them back and forth", async () => {
    expect(probe.applied("depth")).toBe(0);

    await retouch.replaceImageSource("id-a.png", png("a.png"), {
      label: "Depth blur",
      tool: "depth",
    });
    expect(probe.applied("depth")).toBe(1);
    await retouch.replaceImageSource("id-a.png", png("a.png"), {
      label: "Denoise",
      tool: "denoise",
    });
    await retouch.replaceImageSource("id-a.png", png("a.png"), {
      label: "Depth blur",
      tool: "depth",
    });
    expect(probe.applied("depth")).toBe(2);
    expect(probe.applied("denoise")).toBe(1);
    // A change no tool claims counts for none.
    await retouch.replaceImageSource("id-a.png", png("a.png"));
    expect(probe.applied("depth")).toBe(2);

    await press("Undo");
    await press("Undo");
    expect(probe.applied("depth")).toBe(1);
    expect(probe.applied("denoise")).toBe(1);
    await press("Undo");
    expect(probe.applied("denoise")).toBe(0);
    await press("Redo");
    expect(probe.applied("denoise")).toBe(1);
  });

  it("forgets them when the original comes back", async () => {
    await retouch.replaceImageSource("id-a.png", png("a.png"), { tool: "depth" });
    expect(probe.applied("depth")).toBe(1);
    await retouch.restoreOriginal("id-a.png");
    expect(probe.applied("depth")).toBe(0);
  });

  it("keeps them through closing and opening the photo again", async () => {
    await retouch.replaceImageSource("id-a.png", png("a.png"), { tool: "depth" });
    retouch.closeEditor(false);
    retouch.openEditor("id-a.png", { tool: "probe" });
    expect(probe.applied("depth")).toBe(1);
  });
});

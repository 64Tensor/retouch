import { Retouch } from "../src/retouch";
import type { AppState, MediaEntry } from "../src/types";
import { stubLayout } from "./editor-helpers";

// jsdom decodes no images, so files become entries here without loading.
vi.mock("../src/utils/image", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/image")>();
  const { DEFAULT_EDITS } = await import("../src/constants");
  return {
    ...actual,
    revokeThumbnailUrl: vi.fn(),
    processFiles: async (files: File[]) => {
      const entries: MediaEntry[] = files.map((file) => {
        const image = new Image();
        Object.defineProperty(image, "naturalWidth", { value: 1200 });
        Object.defineProperty(image, "naturalHeight", { value: 800 });
        return {
          kind: "image",
          id: `id-${file.name}`,
          file,
          image,
          thumbnailUrl: `blob:${file.name}`,
          edits: structuredClone(DEFAULT_EDITS),
          edited: false,
        };
      });
      return { entries, rejected: [] };
    },
  };
});

describe("state:change", () => {
  let restoreLayout: () => void;
  let retouch: Retouch;
  let changes: { from: AppState; to: AppState }[];

  beforeEach(() => {
    restoreLayout = stubLayout(800, 600);
    const container = document.createElement("div");
    document.body.appendChild(container);
    retouch = new Retouch({ target: container });
    changes = [];
    retouch.on("state:change", (change) => {
      // The state has moved by the time listeners hear of it.
      expect(retouch.state).toBe(change.to);
      changes.push(change);
    });
  });

  afterEach(() => {
    retouch.destroy();
    document.body.innerHTML = "";
    restoreLayout();
  });

  it("fires on every transition: add, open, Done, Cancel, remove, destroy", async () => {
    await retouch.addFiles([new File(["x"], "a.png", { type: "image/png" })]);
    retouch.openEditor("id-a.png");
    retouch.closeEditor(true);
    retouch.openEditor("id-a.png");
    retouch.closeEditor(false);
    retouch.removeImage("id-a.png");
    retouch.destroy();

    expect(changes).toEqual([
      { from: "dropzone", to: "gallery" },
      { from: "gallery", to: "editor" },
      { from: "editor", to: "gallery" },
      { from: "gallery", to: "editor" },
      { from: "editor", to: "gallery" },
      { from: "gallery", to: "dropzone" },
      { from: "dropzone", to: "destroyed" },
    ]);
  });

  it("stays quiet when nothing transitions", async () => {
    await retouch.addFiles([new File(["x"], "a.png", { type: "image/png" })]);
    await retouch.addFiles([new File(["y"], "b.png", { type: "image/png" })]);
    retouch.closeEditor(true);
    expect(changes).toEqual([{ from: "dropzone", to: "gallery" }]);
  });
});

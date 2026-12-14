import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultTheme,
  validateDocument,
  renderTheme,
  renderContentCanvas,
} from "../server/theme-engine.mjs";
import { validateDetails } from "../server/v2-utils.mjs";
import { applyOutlineCommand } from "../shared/outline-document.ts";
import definitions from "../shared/theme-blocks.json" with { type: "json" };

const image = (id, settings = {}) => ({
  id,
  type: "core/image",
  settings: {
    source: "url",
    url: "https://example.com/image.png",
    alt: "External photo",
    caption: "A caption",
    ...settings,
  },
});
const gallery = () => ({
  id: "blk_gallery_fixture",
  type: "core/gallery",
  settings: {
    columns: 3,
    galleryGap: 12,
    thumbnailRatio: "square",
    lightbox: true,
    showCaptions: true,
  },
  children: [
    image("blk_gallery_external"),
    image("blk_gallery_library", { source: "media", mediaId: "photo" }),
  ],
});
const context = {
  kind: "home",
  settings: {},
  allContent: [],
  media: [
    {
      id: "photo",
      type: "image",
      url: "/media/photo.webp",
      altText: "Library photo",
    },
  ],
};
test("gallery renders native image children from the library and external URLs", async () => {
  const theme = defaultTheme();
  theme.templates.home.children = [gallery()];
  const html = renderTheme(validateDocument(theme, true), context).html;
  assert.match(html, /class="cl-gallery/);
  assert.match(html, /grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(html, /gap:12px/);
  assert.match(html, /src="https:\/\/example.com\/image.png"/);
  assert.match(html, /src="\/media\/photo.webp"/);
  assert.match(html, /data-gallery-lightbox="true"/);
  assert.match(html, /<figcaption>A caption<\/figcaption>/);
  assert.doesNotMatch(html, /<script/);
  const details = await validateDetails(
    {
      prepare: () => ({
        first: async () => null,
        bind: () => ({ first: async () => ({ type: "image" }) }),
      }),
    },
    { contentBlocks: [gallery()] },
  );
  for (const kind of ["page", "post"]) {
    const canvas = renderContentCanvas(
      defaultTheme(),
      { ...context, kind, content: { title: "Gallery", details } },
      "main",
    );
    assert.match(canvas.html, /data-gallery-preview="true"/);
    assert.match(canvas.html, /cl-gallery/);
  }
});
test("gallery allows Image children and rejects unrelated children in storage and outline commands", async () => {
  const theme = defaultTheme();
  theme.templates.home.children = [gallery()];
  const bad = {
    id: "blk_bad_child",
    type: "core/heading",
    settings: { text: "Wrong child" },
  };
  theme.templates.home.children[0].children = [bad];
  assert.throws(() => validateDocument(theme, true), /Gallery.*Image/i);
  await assert.rejects(
    () =>
      validateDetails(
        { prepare: () => ({ first: async () => null }) },
        { contentBlocks: [theme.templates.home.children[0]] },
      ),
    /Gallery.*Image/i,
  );
  const root = {
    id: "blk_root_fixture",
    type: "core/container",
    settings: {},
    children: [gallery()],
  };
  assert.throws(
    () =>
      applyOutlineCommand(
        root,
        {
          type: "insert",
          parentId: "blk_gallery_fixture",
          blockType: "core/heading",
          index: 0,
        },
        definitions,
      ),
    /accept|contain|inside|place/i,
  );
  applyOutlineCommand(
    root,
    {
      type: "insert",
      parentId: "blk_gallery_fixture",
      blockType: "core/image",
      index: 0,
    },
    definitions,
  );
  assert.equal(root.children[0].children.length, 3);
});

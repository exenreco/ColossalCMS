import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultTheme,
  validateDocument,
  renderTheme,
  renderContentCanvas,
} from "../server/theme-engine.mjs";
import { validateDetails } from "../server/v2-utils.mjs";
import {
  customImageDimensions,
  imageSizeFieldVisible,
} from "../shared/image-size.ts";

test("Image matches Featured Image aspect ratio and cover/contain behavior", () => {
  for (const fit of ["cover", "contain"]) {
    const theme = defaultTheme();
    theme.templates.home.children = [
      {
        id: "blk_regular_image",
        type: "core/image",
        settings: {
          source: "url",
          url: "https://example.com/photo.png",
          size: "full",
          aspectRatio: "1/1",
          objectFit: fit,
        },
      },
    ];
    const html = renderTheme(validateDocument(theme, true), {
      kind: "home",
      settings: {},
      allContent: [],
      media: [],
    }).html;
    const image = html.match(/<img[^>]*>/)?.[0];
    assert.match(image, /width:100%/);
    assert.match(image, /aspect-ratio:1\/1/);
    assert.ok(image.includes(`object-fit:${fit}`));
  }
});

test("custom-sized gallery images honor left, center and right alignment", () => {
  for (const [align, margins] of [
    ["left", ["0px", "auto"]],
    ["center", ["auto", "auto"]],
    ["right", ["auto", "0px"]],
  ]) {
    const theme = defaultTheme();
    theme.templates.home.children = [
      {
        id: "blk_alignment_gallery",
        type: "core/gallery",
        settings: {},
        children: [
          {
            id: "blk_alignment_image",
            type: "core/image",
            settings: {
              source: "url",
              url: "/photo.png",
              size: "custom",
              customWidth: 80,
              align,
            },
          },
        ],
      },
    ];
    const html = renderTheme(validateDocument(theme, true), {
      kind: "home",
      settings: {},
      allContent: [],
      media: [],
    }).html;
    const image = html.match(/<img[^>]*>/)?.[0];
    assert.ok(image.includes(`margin:0px ${margins[1]} 0px ${margins[0]}`));
  }
});

test("image dimension controls appear only for Custom size and dimensions are bounded", () => {
  assert.equal(
    imageSizeFieldVisible("core/image", { size: "full" }, "customWidth"),
    false,
  );
  assert.equal(
    imageSizeFieldVisible("core/image", { size: "custom" }, "customHeight"),
    true,
  );
  assert.equal(imageSizeFieldVisible("core/gltf", {}, "customHeight"), true);
  assert.deepEqual(
    customImageDimensions({
      size: "custom",
      customWidth: 320,
      customHeight: 180,
    }),
    { width: 320, height: 180 },
  );
  assert.deepEqual(
    customImageDimensions({
      size: "custom",
      customWidth: -3,
      customHeight: 99999,
    }),
    { width: 0, height: 4096 },
  );
  assert.deepEqual(
    customImageDimensions({
      size: "full",
      customWidth: 320,
      customHeight: 180,
    }),
    { width: 0, height: 0 },
  );
});

test("custom image dimensions render in themes and page/post canvases without changing presets", async () => {
  const image = {
    id: "blk_custom_image",
    type: "core/image",
    settings: {
      source: "url",
      url: "https://example.com/image.png",
      size: "custom",
      customWidth: 320,
      customHeight: 180,
    },
  };
  const theme = defaultTheme();
  theme.templates.home.children = [image];
  const context = { kind: "home", settings: {}, allContent: [], media: [] };
  const html = renderTheme(validateDocument(theme, true), context).html;
  assert.match(html, /width:320px;height:180px/);
  assert.match(html, /width="320" height="180"/);
  const details = await validateDetails(
    { prepare: () => ({ first: async () => null }) },
    { contentBlocks: [image] },
  );
  for (const kind of ["page", "post"]) {
    const rendered = renderContentCanvas(
      defaultTheme(),
      { ...context, kind, content: { title: "Image", details } },
      "main",
    );
    assert.match(rendered.html, /width:320px;height:180px/);
  }
  for (const [size, expected] of [
    ["small", "max-width:320px"],
    ["medium", "max-width:640px"],
    ["large", "max-width:960px"],
    ["full", "border-radius:0px"],
  ]) {
    image.settings.size = size;
    const output = renderTheme(validateDocument(theme, true), context).html;
    assert.ok(output.includes(expected), size);
    assert.doesNotMatch(output, /height:180px/);
  }
  image.settings.size = "custom";
  image.settings.customHeight = 0;
  assert.match(
    renderTheme(validateDocument(theme, true), context).html,
    /width:320px;height:auto/,
  );
});

test("custom library images retain responsive delivery and use authored dimensions once", () => {
  const theme = defaultTheme();
  theme.templates.home.children = [
    {
      id: "blk_library_image",
      type: "core/image",
      settings: {
        source: "media",
        mediaId: "image-fixture",
        size: "custom",
        customWidth: 320,
        customHeight: 180,
      },
    },
  ];
  const rendered = renderTheme(validateDocument(theme, true), {
    kind: "home",
    settings: {},
    allContent: [],
    media: [
      {
        id: "image-fixture",
        type: "image",
        mime: "image/png",
        url: "/api/media/image-fixture/file",
        updatedAt: "2026-12-13",
        metadata: { width: 1280, height: 720 },
      },
    ],
  });
  const image = rendered.html.match(/<img[^>]+>/)?.[0] || "";
  assert.match(image, /srcset=/);
  assert.match(image, /sizes="\(max-width: 320px\) 100vw, 320px"/);
  assert.equal((image.match(/\swidth=/g) || []).length, 1);
  assert.match(image, /width="320" height="180"/);
});

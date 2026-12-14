import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "htmlparser2";
import {
  defaultTheme,
  validateDocument,
  renderTheme,
  renderContentCanvas,
} from "../server/theme-engine.mjs";
import { validateDetails } from "../server/v2-utils.mjs";
import { applyOutlineCommand } from "../shared/outline-document.ts";
import definitions from "../shared/theme-blocks.json" with { type: "json" };
import { listFieldVisible } from "../shared/list-blocks.ts";

const node = (id, type, settings = {}, children) => ({
  id: `blk_${id}`,
  type,
  settings,
  ...(children ? { children } : {}),
});
const item = (id) =>
  node(id, "core/list-item", {}, [
    node(id + "_paragraph", "core/paragraph", { html: "Item text" }),
    node(id + "_heading", "core/heading", { text: "More detail" }),
  ]);
const list = (settings = {}) =>
  node("list_fixture", "core/list", settings, [
    item("first_item"),
    item("second_item"),
  ]);
const context = { kind: "home", settings: {}, allContent: [], media: [] };
test("lists render semantic ordered/unordered markup with native List Item children", async () => {
  for (const [listType, tag] of [
    ["ordered", "ol"],
    ["unordered", "ul"],
  ]) {
    const theme = defaultTheme();
    theme.templates.home.children = [
      list({ listType, start: 4, reversed: true }),
    ];
    const html = renderTheme(validateDocument(theme, true), context).html;
    const find = (node) =>
      node.name === tag ? node : node.children?.map(find).find(Boolean);
    const element = find(parseDocument(html));
    assert.ok(element);
    assert.deepEqual(
      element.children
        .filter((child) => child.type === "tag")
        .map((child) => child.name),
      ["li", "li"],
    );
    if (listType === "ordered") {
      assert.equal(element.attribs.start, "4");
      assert.ok(Object.hasOwn(element.attribs, "reversed"));
    } else assert.equal(element.attribs.start, undefined);
    const details = await validateDetails(
      { prepare: () => ({ first: async () => null }) },
      { contentBlocks: [list({ listType })] },
    );
    for (const kind of ["page", "post"])
      assert.match(
        renderContentCanvas(
          defaultTheme(),
          { ...context, kind, content: { title: "List", details } },
          "main",
        ).html,
        new RegExp(`<${tag} class="cl-native-list"`),
      );
  }
});
test("list placement rejects non-items and orphan items while items accept normal blocks and nested lists", async () => {
  const theme = defaultTheme();
  const bad = list();
  bad.children = [node("invalid_heading", "core/heading", { text: "Invalid" })];
  theme.templates.home.children = [bad];
  assert.throws(() => validateDocument(theme, true), /List.*List Item/i);
  await assert.rejects(
    () =>
      validateDetails(
        { prepare: () => ({ first: async () => null }) },
        { contentBlocks: [item("orphan_item")] },
      ),
    /List Item.*List/i,
  );
  const root = node("root_fixture", "core/container", {}, [list()]);
  assert.throws(
    () =>
      applyOutlineCommand(
        root,
        {
          type: "insert",
          parentId: "blk_list_fixture",
          index: 0,
          blockType: "core/heading",
        },
        definitions,
      ),
    /placed|contain|accept/i,
  );
  applyOutlineCommand(
    root,
    {
      type: "insert",
      parentId: "blk_first_item",
      index: 0,
      blockType: "core/list",
    },
    definitions,
  );
  assert.equal(
    root.children[0].children[0].children[0].children[0].type,
    "core/list-item",
  );
  applyOutlineCommand(
    root,
    {
      type: "insert",
      parentId: "blk_first_item",
      index: 0,
      blockType: "core/image",
    },
    definitions,
  );
  assert.equal(root.children[0].children[0].children[0].type, "core/image");
});
test("ordered-only controls are hidden for unordered lists", () => {
  assert.equal(
    listFieldVisible("core/list", { listType: "unordered" }, "start"),
    false,
  );
  assert.equal(
    listFieldVisible("core/list", { listType: "ordered" }, "start"),
    true,
  );
  assert.equal(
    listFieldVisible("core/list", { listType: "ordered" }, "unorderedStyle"),
    false,
  );
});

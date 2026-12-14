import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "htmlparser2";
import { textContent } from "domutils";
import {
  defaultTheme,
  validateDocument,
  renderTheme,
  renderContentCanvas,
} from "../server/theme-engine.mjs";
import { validateDetails } from "../server/v2-utils.mjs";
import { renderCodeBlock } from "../server/code-renderer.mjs";

const source = 'const greeting = "Hello";\n\tconsole.log(greeting, 42);';
const block = (settings = {}) => ({
  id: "blk_code_fixture",
  type: "core/code",
  settings: {
    code: source,
    language: "javascript",
    filename: "example.js",
    ...settings,
  },
});
const context = {
  kind: "home",
  settings: { title: "Site title" },
  allContent: [],
  media: [],
};
function codeText(html) {
  const find = (node) =>
    node.name === "code" ? node : node.children?.map(find).find(Boolean);
  return textContent(find(parseDocument(html)));
}
test("code block highlights syntax and preserves the exact source as text", () => {
  const html = renderCodeBlock(block().settings);
  assert.match(html, /hljs-keyword/);
  assert.match(html, /hljs-string/);
  assert.match(html, /hljs-number/);
  assert.match(html, /Copy code/);
  assert.match(html, /example.js/);
  assert.equal(codeText(html), source);
});
test("HTML examples and CMS tokens remain inert code in theme output", () => {
  const code =
    '<script>window.executed = true;</script>\n{{site.title}}\n{{block:abc}}\n<img src=x onerror="bad()">';
  const theme = defaultTheme();
  theme.templates.home.children = [block({ code, language: "html" })];
  const html = renderTheme(validateDocument(theme, true), context).html;
  assert.equal(codeText(html), code);
  assert.doesNotMatch(html, /<script|<img src=x|onerror="bad\(\)"/);
  assert.match(html, /hljs-tag/);
});
test("code block validates language and size, and persists in page/post canvases", async () => {
  const db = { prepare: () => ({ first: async () => null }) };
  const details = await validateDetails(db, {
    contentBlocks: [block({ wrapCode: true, showCopy: false })],
  });
  for (const kind of ["page", "post"]) {
    const canvas = renderContentCanvas(
      defaultTheme(),
      { ...context, kind, content: { title: "Code", details } },
      "main",
    );
    assert.equal(codeText(canvas.html), source);
    assert.match(canvas.html, /data-code-wrap="true"/);
    assert.doesNotMatch(canvas.html, /data-code-copy/);
  }
  await assert.rejects(
    () =>
      validateDetails(db, {
        contentBlocks: [block({ language: "javascript<script>" })],
      }),
    /language/i,
  );
  await assert.rejects(
    () =>
      validateDetails(db, {
        contentBlocks: [block({ code: "x".repeat(20001) })],
      }),
    /20,000/,
  );
});

test("dense snippets stay renderable when highlighting would expand beyond the markup budget", () => {
  const code = "<a>".repeat(6666);
  const theme = defaultTheme();
  theme.templates.home.children = [block({ code, language: "html" })];
  const html = renderTheme(validateDocument(theme, true), context).html;
  assert.equal(codeText(html), code);
  assert.ok(html.length < 200000);
});

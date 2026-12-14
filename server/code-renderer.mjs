import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import json from "highlight.js/lib/languages/json";
import python from "highlight.js/lib/languages/python";
import bash from "highlight.js/lib/languages/bash";
import sql from "highlight.js/lib/languages/sql";
import yaml from "highlight.js/lib/languages/yaml";
import markdown from "highlight.js/lib/languages/markdown";
import java from "highlight.js/lib/languages/java";
import csharp from "highlight.js/lib/languages/csharp";
import php from "highlight.js/lib/languages/php";
import go from "highlight.js/lib/languages/go";
import rust from "highlight.js/lib/languages/rust";
import { CODE_LANGUAGES, MAX_CODE_LENGTH } from "../shared/code-settings.ts";
import { renderIcon } from "../shared/icon-catalog.ts";

const highlighter = hljs.newInstance();
for (const [name, grammar] of Object.entries({
  javascript,
  typescript,
  xml,
  css,
  json,
  python,
  bash,
  sql,
  yaml,
  markdown,
  java,
  csharp,
  php,
  go,
  rust,
}))
  highlighter.registerLanguage(name, grammar);
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Code examples may themselves contain CMS template tokens. Keep them literal until final HTML parsing.
const literalBraces = (html) =>
  html.replace(/[{}]/g, (c) => (c === "{" ? "&#123;" : "&#125;"));
export function renderCodeBlock(settings) {
  const code = String(settings.code ?? "").slice(0, MAX_CODE_LENGTH);
  const language = CODE_LANGUAGES.includes(settings.language)
    ? settings.language
    : "plaintext";
  let highlighted = escape(code);
  if (language !== "plaintext") {
    try {
      highlighted = highlighter.highlight(code, {
        language,
        ignoreIllegals: true,
      }).value;
      if (highlighted.length > 150000) highlighted = escape(code);
    } catch {
      /* Malformed snippets still display as escaped text. */
    }
  }
  return `<div class="cl-code-block" data-code-wrap="${settings.wrapCode === true}"><div class="cl-code-heading"><span class="cl-code-filename">${literalBraces(escape(String(settings.filename || "").slice(0, 160)))}</span><span class="cl-code-language">${language === "plaintext" ? "Plain text" : language}</span>${settings.showCopy !== false ? `<button type="button" class="cl-code-copy" data-code-copy="true" aria-label="Copy code"${!code ? " disabled" : ""}>${renderIcon({ iconName: "copy", iconSize: 16 })}<span>Copy</span></button>` : ""}</div><pre class="cl-code-pre" tabindex="0" aria-label="Code snippet"><code class="cl-code-source language-${language}">${literalBraces(highlighted)}</code></pre><span class="cl-code-status" role="status" aria-live="polite"></span></div>`;
}
export const CODE_BLOCK_CSS = `
.theme-root .cl-code-block{position:relative;overflow:hidden;border:1px solid #363b43;border-radius:12px;background:#15181d;color:#e3e7ee;max-width:100%;min-width:0}
.theme-root .cl-code-heading{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 14px;border-bottom:1px solid #363b43;background:#1d2128;font:12px/1.5 system-ui,sans-serif}
.theme-root .cl-code-filename{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.theme-root .cl-code-language{color:#b6c1d0}
.theme-root .cl-code-copy{display:inline-flex;align-items:center;justify-content:center;gap:7px;flex-shrink:0;padding:5px 9px;background:#ffffff0b;color:#e3e7ee;border:1px solid #ffffff25;border-radius:6px;font:12px/1.5 system-ui,sans-serif;cursor:pointer}
.theme-root .cl-code-copy:hover{background:#ffffff1a}.theme-root .cl-code-copy:disabled{opacity:.55;cursor:default}
.theme-root .cl-code-copy:focus-visible,.theme-root .cl-code-pre:focus-visible{outline:2px solid #56df95;outline-offset:-3px}
.theme-root .cl-code-block .cl-code-pre{box-sizing:border-box;margin:0;padding:16px;max-height:520px;overflow:auto;background:transparent;color:inherit;white-space:pre;text-align:left;tab-size:2;line-height:1.7}
.theme-root .cl-code-block code{display:block;margin:0;padding:0;background:transparent;color:inherit;border:0;font:13px/1.7 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:normal;text-transform:none;text-align:left}
.theme-root .cl-code-block[data-code-wrap=true] pre,.theme-root .cl-code-block[data-code-wrap=true] code{white-space:pre-wrap;overflow-wrap:anywhere}
.cl-code-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.cl-code-source .hljs-keyword,.cl-code-source .hljs-selector-tag,.cl-code-source .hljs-literal{color:#c8a5ff}
.cl-code-source .hljs-string,.cl-code-source .hljs-attr,.cl-code-source .hljs-addition{color:#a8df9f}
.cl-code-source .hljs-number,.cl-code-source .hljs-symbol,.cl-code-source .hljs-attribute{color:#f4bb85}
.cl-code-source .hljs-comment,.cl-code-source .hljs-quote{color:#9aa8b9;font-style:italic}
.cl-code-source .hljs-title,.cl-code-source .hljs-built_in,.cl-code-source .hljs-type{color:#8ccfff}
.cl-code-source .hljs-name,.cl-code-source .hljs-tag,.cl-code-source .hljs-deletion{color:#ff9ba8}
.cl-code-source .hljs-meta,.cl-code-source .hljs-section,.cl-code-source .hljs-selector-class{color:#f4d88a}
`;

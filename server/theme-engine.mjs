import { responsiveSourceSet } from "../plugins/media/delivery.mjs";
import {
  customImageDimensions,
  imageAspectStyle,
  imageAlignmentStyle,
} from "../shared/image-size.ts";
import { renderGallery, GALLERY_CSS } from "./gallery-renderer.mjs";
import { renderCodeBlock, CODE_BLOCK_CSS } from "./code-renderer.mjs";
import { codeSettingsError } from "../shared/code-settings.ts";
import {
  listPlacementError,
  renderList,
  LIST_BLOCK_CSS,
} from "../shared/list-blocks.ts";
import {
  renderProjectRelease,
  releaseSettingsError,
  PROJECT_RELEASE_CSS,
} from "../shared/project-release.ts";
import {
  migrateTable,
  tablePlacement,
  tableStructureError,
} from "../shared/table-tree.ts";
import { validateBlockPatterns } from "../shared/block-patterns.ts";
import {
  renderProtectedFile,
  PROTECTED_FILE_CSS,
} from "./protected-file-renderer.mjs";
import {
  MAX_BLOCK_DEPTH,
  MAX_THEME_BLOCKS,
  MAX_RENDER_DEPTH,
  MAX_RENDER_BLOCKS,
} from "../shared/block-limits.ts";
import {
  renderButton,
  renderMenu,
  renderMenuItem,
  navigationSettingsError,
  MENU_CSS,
} from "../shared/navigation-blocks.ts";
import sanitizeHtml from "sanitize-html";
import postcss from "postcss";
import { parseDocument } from "htmlparser2";
import { textContent } from "domutils";
import semver from "semver";
import definitions from "../shared/theme-blocks.json" with { type: "json" };
import {
  normalizeIconSettings,
  renderIcon,
  validIcon,
} from "../shared/icon-catalog.ts";
import { validOutlineMetadata } from "../shared/outline-document.ts";
import { sharedPartsError } from "../shared/shared-part-blocks.ts";
import {
  paginationPlacementValid,
  postListChildren,
} from "../shared/context-blocks.ts";
import { fail } from "./v2-utils.mjs";
import { pluginBlocks } from "./plugin-blocks.mjs";
import { renderTableBlock, TABLE_BLOCK_CSS } from "./table-block.mjs";
import {
  renderProjectDetails,
  renderTableOfContents,
  SIDEBAR_BLOCK_CSS,
} from "./sidebar-blocks.mjs";
import {
  BRILLIANT_MODEL_URL,
  BRILLIANT_POSTER_URL,
  modelSourceUrl,
} from "./model-assets.mjs";
import {
  DEFAULT_THEME_LOADING,
  resolveThemeLoading,
  validThemeLoading,
} from "../shared/theme-loading.ts";
export const CMS_VERSION = "0.0.3",
  CORE_THEME_ID = "com.colossal.theme.default";
export const TYPES = ["home", "page", "post", "post-index", "search", "404"];
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const safePath = (p) =>
  typeof p === "string" &&
  p.length > 0 &&
  p.length < 240 &&
  !p.startsWith("/") &&
  !p.includes("\\") &&
  !p.includes(":") &&
  !p.split("/").some((s) => s === ".." || s === "." || !s) &&
  !/[\x00-\x1f]/.test(p);
const color = (v) => (/^#[a-f0-9]{3,8}$/i.test(v || "") ? v : "");
const projectImage = (entry) => {
  const src = entry?.details?.panelData?.projectImageUrl;
  let remote = false;
  try {
    const url = new URL(src);
    remote = url.protocol === "https:" && !url.username && !url.password;
  } catch {
    // Relative bundled paths are checked below.
  }
  if (!remote) return "";
  return `<img src="${esc(src)}" alt="${esc(entry.title || "Project image")}" loading="lazy">`;
};
const num = (v, min = 0, max = 240) =>
  Math.max(min, Math.min(max, Number(v) || 0));
const cssLength = (value, min = 0, max = 240) => {
  if (typeof value === "number") return `${num(value, min, max)}px`;
  const match = String(value ?? "").match(
    /^(-?\d{1,4}(?:\.\d{1,2})?)(px|rem|em|%|vw|vh)$/,
  );
  if (!match) return `${num(value, min, max)}px`;
  const unit = match[2];
  const limit = unit === "px" ? max : unit === "%" ? 1000 : 100;
  return `${num(match[1], min < 0 ? -limit : 0, limit)}${unit}`;
};
const timingMs = (value, fallback) => {
  const match = typeof value === "string" && value.match(/^(\d+(?:\.\d+)?)s$/);
  return num(match ? Number(match[1]) * 1000 : (value ?? fallback), 0, 3000);
};
const lengthCssPattern = String.raw`-?\d+(?:\.\d+)?(?:px|rem|em|%|vw|vh)`;
const positiveLengthCssPattern = String.raw`\d+(?:\.\d+)?(?:px|rem|em|%|vw|vh)`;
const tags = [
  "div",
  "section",
  "article",
  "main",
  "header",
  "footer",
  "aside",
  "nav",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "br",
  "hr",
  "blockquote",
  "pre",
  "code",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "figure",
  "figcaption",
  "audio",
  "video",
  "source",
  "table",
  "caption",
  "colgroup",
  "col",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "details",
  "summary",
];
const styles = {
  "*": {
    "font-family": [
      /^(monospace|'(?:Arial|Georgia|system-ui|Times New Roman|monospace)')$/,
    ],
    "font-size": [new RegExp(`^${positiveLengthCssPattern}$`)],
    "font-weight": [/^(400|700)$/],
    "font-style": [/^(normal|italic)$/],
    "line-height": [new RegExp(`^${positiveLengthCssPattern}$`)],
    "letter-spacing": [new RegExp(`^${lengthCssPattern}$`)],
    "list-style-type": [
      /^(disc|circle|square|decimal|lower-alpha|upper-alpha|lower-roman|upper-roman|none)$/,
    ],
    "text-indent": [new RegExp(`^${positiveLengthCssPattern}$`)],
    "text-decoration": [
      /^(none|underline|line-through|underline line-through)$/,
    ],
    color: [/^#[a-f0-9]{3,8}$/i],
    "background-color": [/^#[a-f0-9]{3,8}$/i],
    "text-align": [/^(left|center|right|justify)$/],
    "background-image": [
      /^(?:linear-gradient\(\d+(?:\.\d+)?deg,#[a-f0-9]{3,8},#[a-f0-9]{3,8}\)|radial-gradient\(circle,#[a-f0-9]{3,8},#[a-f0-9]{3,8}\))$/i,
      /^(?:linear-gradient\(\d+(?:\.\d+)?deg,|radial-gradient\(circle,)(?:#[a-f0-9]{3,8} \d{1,3}%,){1,7}#[a-f0-9]{3,8} \d{1,3}%\)$/i,
    ],
    padding: [
      new RegExp(
        `^(?:${positiveLengthCssPattern})(?: ${positiveLengthCssPattern}){3}$`,
      ),
    ],
    margin: [
      new RegExp(
        `^(?:auto|${lengthCssPattern})(?: (?:auto|${lengthCssPattern})){3}$`,
      ),
    ],
    border: [/^[0-9]+px (?:solid|dashed|dotted|double) #[a-f0-9]{3,8}$/i],
    "border-width": [
      new RegExp(
        `^(?:${positiveLengthCssPattern})(?: ${positiveLengthCssPattern}){3}$`,
      ),
    ],
    "border-style": [/^(?:(?:solid|dashed|dotted|double)(?: |$)){1,4}$/],
    "border-color": [/^(?:(?:#[a-f0-9]{3,8}|currentColor)(?: |$)){1,4}$/i],
    "border-radius": [
      new RegExp(
        `^(?:${positiveLengthCssPattern})(?: ${positiveLengthCssPattern}){0,3}$`,
      ),
    ],
    height: [/^(?:[0-9]+(?:px|vh|rem)|auto)$/],
    width: [new RegExp(`^(?:${positiveLengthCssPattern}|auto)$`)],
    "min-height": [new RegExp(`^${positiveLengthCssPattern}$`)],
    "max-height": [new RegExp(`^(?:${positiveLengthCssPattern}|none)$`)],
    "--menu-direction": [/^(row|column)$/],
    "--menu-mobile-direction": [/^(row|column)$/],
    "--menu-align": [/^(flex-start|center|flex-end)$/],
    "--menu-mobile-align": [/^(flex-start|center|flex-end)$/],
    "flex-direction": [/^(row|column)$/],
    "justify-content": [/^(flex-start|center|flex-end)$/],
    "max-width": [new RegExp(`^(?:${positiveLengthCssPattern}|none)$`)],
    display: [/^(grid|flex|inline-flex|block)$/],
    "align-items": [/^(stretch|flex-start|center|flex-end)$/],
    "object-fit": [/^(cover|contain)$/],
    "aspect-ratio": [/^(16\/9|4\/3|1\/1|3\/4)$/],
    position: [/^(relative|absolute|fixed|sticky)$/],
    "pointer-events": [/^(auto|none)$/],
    top: [new RegExp(`^${lengthCssPattern}$`)],
    right: [new RegExp(`^${lengthCssPattern}$`)],
    bottom: [new RegExp(`^${lengthCssPattern}$`)],
    left: [new RegExp(`^${lengthCssPattern}$`)],
    "z-index": [/^-?\d{1,4}$/],
    transform: [
      new RegExp(
        `^translate\\(${lengthCssPattern},${lengthCssPattern}\\) rotate\\(-?\\d+(?:\\.\\d+)?deg\\) scale\\(\\d+(?:\\.\\d+)?,\\d+(?:\\.\\d+)?\\)$`,
      ),
    ],
    flex: [/^\d+(?:\.\d+)? \d+(?:\.\d+)? (?:auto|\d+px|\d+%)$/],
    "flex-wrap": [/^(nowrap|wrap|wrap-reverse)$/],
    "flex-shrink": [/^\d+(?:\.\d+)?$/],
    "backdrop-filter": [/^blur\(\d+(?:\.\d+)?px\) saturate\(\d+(?:\.\d+)?%\)$/],
    gap: [new RegExp(`^${positiveLengthCssPattern}$`)],
    "grid-template-columns": [
      /^repeat\((?:[1-9]|1[0-2]), ?minmax\(0, ?1fr\)\)$/,
    ],
  },
};
/** Template markup is data. No scripts, frames, handlers, executable URLs or external CSS resources survive. */
export function sanitizeTemplate(
  html,
  report = [],
  label = "template",
  rendered = false,
) {
  const original = String(html);
  if (original.length > 500000) fail("Template exceeds 500 KB.");
  const output = sanitizeHtml(original, {
    allowedTags: [
      ...tags,
      ...(rendered ? ["form", "input", "button", "svg", "path"] : []),
    ],
    allowedAttributes: {
      "*": [
        "class",
        "id",
        "title",
        "role",
        "aria-roledescription",
        "style",
        "data-block-id",
        "data-table-row",
        "data-table-column",
        "data-geometry-count",
        "data-geometry-speed",
        "data-geometry-distance",
        "data-particle-text",
        "data-particle-color",
        "data-particle-radius",
        "data-particle-strength",
        "data-toc-min",
        "data-toc-max",
        "data-toc-offset",
        "data-toc-highlight",
        "data-toc-numbered",
        "data-trivia-scope",
        "data-trivia-count",
        "data-trivia-style",
        "data-trivia-content",
        "data-trivia-preview",
        "data-messaging-preview",
        "data-messaging-title",
        "data-messaging-description",
        "data-protected-file",
        "data-protected-preview",
        "data-release-auto",
        "data-release-preview",
        "data-release-label",
        "data-release-href",
        "data-release-platform",
        "data-gallery-columns",
        "data-gallery-lightbox",
        "data-gallery-captions",
        "data-gallery-preview",
        "data-code-wrap",
        "data-code-copy",
        "aria-disabled",
        "aria-current",
        "aria-live",
        "data-source-block-id",
        "data-content-id",
        "data-theme-template",
        "data-theme-id",
        "aria-label",
        "aria-hidden",
        "aria-expanded",
        "data-model-url",
        "data-portrait-url",
        "data-fragment-count",
        "data-pointer-interactive",
        "data-motion-strength",
        "data-ice-tint",
        "data-light-intensity",
        "data-scene-preset",
        "data-full-viewport",
        "data-moon-enabled",
        "data-moon-placement",
        "data-moon-size",
        "data-moon-elevation",
        "data-moon-tint",
        "data-terrain-enabled",
        "data-snow-enabled",
        "data-snow-density",
        "data-snow-size",
        "data-snow-speed",
        "data-snow-flutter",
        "data-scene-speed",
        "data-background-zoom",
        "data-scene-veil-enabled",
        "data-search-mode",
        "data-search-open",
        "data-scene-veil-opacity",
        "data-scene-veil-mobile-gradient",
        "data-scene-veil-color",
        "data-scene-rain-enabled",
        "data-scene-rain-cross-enabled",
        "data-scene-rain-density",
        "data-scene-rain-speed",
        "data-scene-rain-width",
        "data-scene-rain-opacity",
        "data-scene-pixels-enabled",
        "data-scene-pixel-size",
        "data-wind-enabled",
        "data-wind-strength",
        "data-controls",
        "data-auto-rotate",
        "data-rotate-speed",
        "data-scroll-interactive",
        "data-scroll-strength",
        "data-camera-zoom",
        "data-google-ad-client",
        "data-google-ad-slot",
        "data-google-ad-format",
        "data-google-ad-sizing",
        "data-google-ad-width",
        "data-google-ad-height",
        "data-lazy-load",
        "data-swiper-per-view",
        "data-swiper-gap",
        "data-swiper-speed",
        "data-swiper-effect",
        "data-swiper-loop",
        "data-swiper-autoplay",
        "data-swiper-delay",
        "tabindex",
      ],
      a: ["href", "target", "rel"],
      th: ["scope", "rowspan", "colspan"],
      td: ["rowspan", "colspan"],
      img: [
        "src",
        "alt",
        "width",
        "height",
        "loading",
        ...(rendered ? ["srcset", "sizes", "decoding", "fetchpriority"] : []),
      ],
      audio: ["src", "controls", "preload", "autoplay", "loop", "muted"],
      video: [
        "src",
        "controls",
        "preload",
        "poster",
        "autoplay",
        "loop",
        "muted",
        "playsinline",
      ],
      source: ["src", "type"],
      ol: ["start", "reversed"],
      form: ["action", "method", "role"],
      input: ["type", "name", "value", "placeholder", "aria-label"],
      button: ["type", "disabled"],
      svg: rendered
        ? [
            "viewbox",
            "width",
            "height",
            "fill",
            "stroke",
            "stroke-width",
            "stroke-linecap",
            "stroke-linejoin",
            "focusable",
          ]
        : [],
      path: rendered ? ["d"] : [],
    },
    allowedStyles: styles,
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tag, attrs) => ({
        tagName: tag,
        attribs: {
          ...attrs,
          target: rendered && attrs.target === "_blank" ? "_blank" : "_self",
          rel: "noopener noreferrer",
        },
      }),
      form: (tag, a) => ({
        tagName: "form",
        attribs: {
          ...(rendered
            ? {
                class: a.class || "",
                "data-search-mode":
                  a["data-search-mode"] === "inline" ? "inline" : "expand",
              }
            : {}),
          action: "/search",
          method: "get",
          role: "search",
        },
      }),
      input: (tag, a) =>
        a.type === "hidden" && a.name === "themePreview"
          ? {
              tagName: tag,
              attribs: {
                type: "hidden",
                name: "themePreview",
                value: a.value || "",
              },
            }
          : {
              tagName: tag,
              attribs: {
                type: "search",
                name: "q",
                value: a.value || "",
                placeholder: a.placeholder || "Search",
                "aria-label": "Search content",
              },
            },
    },
    parser: { lowerCaseTags: true },
  });
  if (output !== original)
    report.push(
      label + ": unsafe or unsupported markup removed; HTML normalized.",
    );
  return output;
}
/** Paragraphs contain inline markup only, never nested blocks or executable content. */
export function sanitizeParagraph(html) {
  return sanitizeHtml(sanitizeTemplate(html ?? ""), {
    allowedTags: [
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "strike",
      "code",
      "span",
      "small",
      "mark",
      "sup",
      "sub",
      "a",
    ],
    allowedAttributes: { a: ["href", "target", "rel"], span: ["style"] },
    allowedStyles: styles,
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
  });
}
export function sanitizeCss(css, report = []) {
  if (String(css).length > 200000) fail("Theme styles exceed 200 KB.");
  const allowed = new Set([
    "color",
    "background-color",
    "background-image",
    "backdrop-filter",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-decoration",
    "display",
    "grid-template-columns",
    "grid-column",
    "gap",
    "column-gap",
    "row-gap",
    "align-items",
    "justify-content",
    "flex-wrap",
    "flex-direction",
    "padding",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "margin",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "width",
    "max-width",
    "min-width",
    "height",
    "min-height",
    "max-height",
    "border",
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "z-index",
    "scroll-margin-top",
    "border-radius",
    "border-color",
    "border-width",
    "border-style",
    "box-shadow",
    "object-fit",
    "overflow",
    "list-style",
    "opacity",
    "box-sizing",
    "border-top",
    "border-bottom",
    "transition",
    "transform",
    "aspect-ratio",
    "object-position",
    "text-transform",
    "text-wrap",
    "white-space",
    "outline",
    "outline-offset",
    "align-self",
    "justify-items",
    "cursor",
  ]);
  let ast;
  try {
    ast = postcss.parse(String(css));
  } catch {
    fail("Theme CSS could not be parsed.");
  }
  ast.walkAtRules((rule) => {
    if (
      rule.name !== "media" ||
      !/^\s*\(?[\w\s():.\-]+\)?\s*$/.test(rule.params)
    ) {
      report.push("Removed CSS @" + rule.name);
      rule.remove();
    }
  });
  ast.walkDecls((d) => {
    if (
      !allowed.has(d.prop.toLowerCase()) ||
      (d.prop.toLowerCase() === "position" &&
        !["relative", "absolute", "sticky"].includes(d.value)) ||
      /[{}<>\\]|url\s*\(|expression\s*\(|@|javascript|behavior|var\s*\(/i.test(
        d.value,
      )
    ) {
      report.push("Removed CSS declaration " + d.prop);
      d.remove();
    }
  });
  ast.walkRules((r) => {
    if (!/^[\w\s.#,:>+*()\[\]="^$|~-]+$/.test(r.selector)) {
      r.remove();
      report.push("Removed unsupported CSS selector");
      return;
    }
    r.selector = r.selector
      .split(",")
      .map((s) =>
        s.trim().startsWith(".theme-root")
          ? s.trim()
          : ".theme-root " + s.trim().replace(/^(html|body|:root)\b/, ""),
      )
      .join(",");
  });
  return ast.toString();
}
export function validateThemeManifest(m, files, core = false) {
  validateBlockPatterns(m?.patterns);
  if (
    !m ||
    !/^([a-z][a-z0-9-]*\.)+[a-z][a-z0-9-]*$/.test(m.id || "") ||
    m.id.length > 120
  )
    fail("Use a reverse-domain theme ID.");
  if (!core && (m.isCore || m.id === CORE_THEME_ID))
    fail("An uploaded theme cannot replace the core theme.");
  for (const k of ["name", "description", "author", "license"])
    if (typeof m[k] !== "string" || !m[k].trim() || m[k].length > 500)
      fail("Theme " + k + " is required.");
  if (
    !semver.valid(m.version) ||
    !semver.validRange(m.requires?.colossal) ||
    !semver.satisfies(CMS_VERSION, m.requires.colossal)
  )
    fail("Theme requires an incompatible Colossal version.");
  if (
    !Array.isArray(m.templates) ||
    !m.templates.length ||
    m.templates.length > 30 ||
    m.templates.filter((t) => t.isDefault === true).length !== 1
  )
    fail("A theme must declare exactly one default template.");
  const ids = new Set(),
    typeDefaults = new Set();
  for (const t of m.templates) {
    if (
      !/^[a-z][a-z0-9-]*$/.test(t.id || "") ||
      ids.has(t.id) ||
      typeof t.name !== "string" ||
      !t.name.trim() ||
      !Array.isArray(t.appliesTo) ||
      !t.appliesTo.length ||
      t.appliesTo.some((a) => !TYPES.includes(a))
    )
      fail("Invalid or duplicate template definition.");
    ids.add(t.id);
    if (t.isTypeDefault)
      for (const type of t.appliesTo) {
        if (typeDefaults.has(type))
          fail("Only one type default is allowed for " + type);
        typeDefaults.add(type);
      }
  }
  if (
    m.homeTemplate &&
    !m.templates.some(
      (t) => t.id === m.homeTemplate && t.appliesTo.includes("home"),
    )
  )
    fail("The landing template must support Home.");
  if (m.loading !== undefined && !validThemeLoading(m.loading))
    fail(
      "Theme loading settings must use hex colors and a glare, pulse or none animation.",
    );
  if (
    !m.parts ||
    typeof m.parts !== "object" ||
    Array.isArray(m.parts) ||
    Object.keys(m.parts).some(
      (p) => !["header", "footer", "sidebar", "content"].includes(p),
    )
  )
    fail("Theme parts may be header, footer, sidebar or content.");
  if (
    (semver.lt(m.version, "1.0.0") || semver.gte(m.version, "2.0.5")) &&
    ["header", "footer", "sidebar", "content"].some((name) => !m.parts[name])
  )
    fail("Themes must declare header, footer, sidebar and content parts.");
  if (!Array.isArray(m.blocks) || m.blocks.length > 50)
    fail("Invalid theme blocks.");
  // v2.0.2: every block declares a unique icon, used by the library and canvas.
  const blockIcons = new Map();
  for (const b of m.blocks) {
    if (!/^([a-z][a-z0-9-]*)\/[a-z][a-z0-9-]*$/.test(b.type || ""))
      fail("Invalid theme blocks.");
    if (typeof b.icon !== "string" || !b.icon.trim() || b.icon.length > 80)
      fail("Every theme block must declare an icon.");
    if (blockIcons.has(b.icon))
      fail(
        "Block icons must be unique within a theme: “" +
          b.type +
          "” reuses the icon of “" +
          blockIcons.get(b.icon) +
          "”.",
      );
    blockIcons.set(b.icon, b.type);
  }
  if (
    !m.assets ||
    !Array.isArray(m.assets.styles) ||
    !Array.isArray(m.assets.scripts) ||
    m.assets.styles.length > 30 ||
    m.assets.scripts.length > 30
  )
    fail("Theme assets must declare styles and scripts arrays.");
  const paths = [
    ...m.templates.map((t) => t.file),
    ...Object.values(m.parts),
    ...m.blocks.map((b) => b.file),
    ...(m.assets?.styles || []),
    ...(m.assets?.scripts || []),
  ];
  for (const p of paths)
    if (!safePath(p) || (files && !Object.hasOwn(files, p)))
      fail("Theme file is missing or unsafe: " + p);
  if (
    m.palette &&
    (!Array.isArray(m.palette) ||
      m.palette.length > 12 ||
      m.palette.some((c) => !color(c)))
  )
    fail("Use up to 12 hex colors in the palette.");
  return m;
}
const block = (type, settings = {}, children) => ({
  id: "blk_" + crypto.randomUUID(),
  type,
  settings,
  ...(children ? { children } : {}),
});
const container = (children) =>
  block(
    "core/container",
    { padding: { top: 40, right: 32, bottom: 40, left: 32 }, maxWidth: 1080 },
    children,
  );
const part = (name) => block("theme/part-" + name);
export function defaultTheme() {
  const templates = [
    {
      id: "home",
      name: "Home",
      file: "templates/home.html",
      isTypeDefault: true,
      appliesTo: ["home"],
    },
    {
      id: "default",
      name: "Page",
      file: "templates/default.html",
      isDefault: true,
      appliesTo: ["page", "post"],
    },
    {
      id: "full-width",
      name: "Full Width",
      file: "templates/full-width.html",
      appliesTo: ["page"],
    },
    {
      id: "post-single",
      name: "Single",
      file: "templates/post-single.html",
      isTypeDefault: true,
      appliesTo: ["post"],
    },
    {
      id: "post-archive",
      name: "Posts",
      file: "templates/post-archive.html",
      isTypeDefault: true,
      appliesTo: ["post-index"],
    },
    {
      id: "search",
      name: "Search",
      file: "templates/search.html",
      isTypeDefault: true,
      appliesTo: ["search"],
    },
    {
      id: "not-found",
      name: "404",
      file: "templates/not-found.html",
      isTypeDefault: true,
      appliesTo: ["404"],
    },
  ];
  const article = () => [
    block("core/title", { level: "h1" }),
    block("core/post-meta"),
    block("core/featured-image"),
    part("content"),
  ];
  const roots = {
    home: article(),
    default: article(),
    "full-width": article(),
    "post-single": article(),
    "post-archive": [
      block("core/heading", { text: "{{site.tagline}}", level: "h1" }),
      block(
        "core/post-list",
        { limit: 6, columns: 3 },
        postListChildren(block),
      ),
    ],
    search: [
      block("core/heading", { text: "Search the journal", level: "h1" }),
      block("core/search"),
      block(
        "core/post-list",
        { limit: 6, columns: 2 },
        postListChildren(block),
      ),
    ],
    "not-found": [
      block("core/title", {
        level: "h1",
      }),
      part("content"),
      block("core/rich-text", {
        html: '<p>The page may have moved or is not published. <a href="/">Return home</a>.</p>',
      }),
    ],
  };
  const doc = {
    manifest: {
      id: CORE_THEME_ID,
      name: "Colossal Default",
      version: CMS_VERSION,
      author: "Colossal Core Team",
      description:
        "A considered space for your stories. Clean typography, warm colors, and room to grow.",
      license: "MIT",
      isCore: true,
      requires: { colossal: ">=0.0.1" },
      templates,
      parts: {
        header: "parts/header.html",
        footer: "parts/footer.html",
        sidebar: "parts/sidebar.html",
        content: "parts/content.html",
      },
      blocks: definitions
        .filter((b) => !b.legacy)
        .map((b) => ({
          type: b.type,
          file: "blocks/" + b.type.split("/")[1] + ".html",
          icon: b.icon,
        })),
      assets: { styles: ["assets/theme.css"], scripts: [] },
      palette: ["#214c3a", "#f6f8f1", "#d2debd", "#596f53", "#ffffff"],
      loading: { ...DEFAULT_THEME_LOADING },
    },
    templates: {},
    parts: {
      header: container([block("core/site-brand"), block("core/menu", {}, [])]),
      footer: container([
        block("core/row", { gap: 8 }, [
          block("core/site-brand", {
            display: "name",
            level: "span",
            linkHome: false,
          }),
          block("core/paragraph", { html: "· Powered by Colossal" }),
        ]),
      ]),
      sidebar: container([block("core/search")]),
      content: container([block("core/content")]),
    },
    blocks: [],
    html: {},
    assets: {},
    css: ".theme-root h1{font-family:Georgia,serif;font-size:clamp(32px,5vw,62px);font-weight:400;line-height:1.15;letter-spacing:-1.5px}.theme-root a{color:#246b50}.theme-root{color:#243e2f;background-color:#f7f9f3;font-family:system-ui;line-height:1.8}.theme-root .theme-part-header{border-bottom:1px solid #dce4d3}.theme-root .theme-part-footer{border-top:1px solid #dce4d3;color:#6c7d62}",
  };
  for (const t of templates)
    doc.templates[t.id] = block("core/container", {}, [
      part("header"),
      container(roots[t.id]),
      part("footer"),
    ]);
  doc.templates["full-width"].children[1].settings.maxWidth = 1600;
  return compileDocument(doc);
}
export function resolveTemplateForContent(theme, kind, templateId) {
  const list = theme?.manifest?.templates || [];
  const valid = (t) => !!theme?.templates?.[t.id];
  const override = list.find(
    (t) => t.id === templateId && t.appliesTo.includes(kind) && valid(t),
  );
  const chosen =
    override ||
    list.find(
      (t) => t.isTypeDefault && t.appliesTo.includes(kind) && valid(t),
    ) ||
    list.find((t) => t.isDefault && valid(t));
  return {
    template: chosen || null,
    source: override
      ? "content"
      : chosen?.isTypeDefault
        ? "type"
        : chosen
          ? "theme"
          : "core",
    warning:
      templateId && !override
        ? "The assigned template “" +
          templateId +
          "” is unavailable for this content. Falling back to “" +
          (chosen?.name || "Core fallback") +
          "”."
        : "",
  };
}
/** Validate trees at the persistence boundary, including nesting, part references and bounded settings. */
export function validateDocument(input, core = false) {
  if (!input || typeof input !== "object") fail("Invalid theme document.");
  const d = structuredClone(input);
  validateThemeManifest(d.manifest, null, core);
  if (
    !d.templates ||
    !d.parts ||
    !Array.isArray(d.blocks) ||
    d.blocks.length > 50
  )
    fail("Invalid theme document.");
  const customTypes = new Set();
  for (const b of d.blocks) {
    if (
      !/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(b.type) ||
      b.type.startsWith("core/") ||
      customTypes.has(b.type)
    )
      fail("Invalid custom block type.");
    customTypes.add(b.type);
    if (typeof b.icon !== "string" || !b.icon.trim()) b.icon = "fas fa-block";
    b.template = sanitizeTemplate(b.template || "");
    if (!Array.isArray(b.fields) || b.fields.length > 30)
      fail("Invalid custom block fields.");
    for (const f of b.fields)
      if (
        !/^[a-zA-Z][a-zA-Z0-9]*$/.test(f.key) ||
        ![
          "text",
          "textarea",
          "number",
          "select",
          "checkbox",
          "image",
          "media",
        ].includes(f.type)
      )
        fail("Invalid custom block field.");
  }
  const allowed = new Set([
    ...definitions.map((b) => b.type),
    ...customTypes,
    "core/html",
    ...Object.keys(d.manifest.parts).map((k) => "theme/part-" + k),
  ]);
  let total = 0;
  const walk = (node, depth, partMode, ids, parentType) => {
    if (++total > MAX_THEME_BLOCKS)
      fail(
        `Theme exceeds the total block limit of ${MAX_THEME_BLOCKS.toLocaleString("en-US")}. Remove unused blocks or templates.`,
      );
    if (depth > MAX_BLOCK_DEPTH)
      fail(
        `Theme blocks exceed the maximum nesting depth of ${MAX_BLOCK_DEPTH}. Move this block closer to the template or shared-part root.`,
      );
    if (
      !node ||
      !allowed.has(node.type) ||
      typeof node.id !== "string" ||
      ids.has(node.id)
    )
      fail("Invalid block or duplicate block ID.");
    ids.add(node.id);
    const listError = listPlacementError(parentType, node.type);
    if (listError) fail(listError);
    if (node.editor !== undefined && !validOutlineMetadata(node.editor))
      fail("Outline labels must be plain text and icons must be valid tokens.");
    if (
      !node.settings ||
      typeof node.settings !== "object" ||
      Array.isArray(node.settings) ||
      JSON.stringify(node.settings).length > 100000
    )
      fail("Invalid block settings.");
    if (
      node.type.startsWith("theme/part-") &&
      !d.parts[node.type.replace("theme/part-", "")]
    )
      fail("Unknown shared part.");
    migrateTable(node);
    if (node.type === "core/table") {
      const error = tableStructureError(node);
      if (error) fail(error);
    }
    if (!tablePlacement(parentType, node.type))
      fail("Invalid table block placement. Use sections, rows, and cells.");
    if (node.type === "core/column" && parentType !== "core/columns")
      fail("Column blocks can only be placed inside a Columns block.");
    if (node.type === "core/slide" && parentType !== "core/slider")
      fail("Slide blocks can only be placed inside a Slider.");
    if (
      node.type === "core/overlay" &&
      !["core/slide", "core/gltf"].includes(parentType)
    )
      fail("Overlay blocks can only be placed inside a Slide or 3D model.");
    if (
      node.type === "core/columns" &&
      node.children?.some((c) => c.type !== "core/column")
    )
      fail("Columns accepts Column blocks only.");
    if (
      node.type === "core/slider" &&
      node.children?.some((c) => c.type !== "core/slide")
    )
      fail("Slider accepts Slide blocks only.");
    if (
      node.type === "core/gltf" &&
      node.children?.some((c) => c.type !== "core/overlay")
    )
      fail("3D model accepts Overlay blocks only.");
    if (node.settings.html)
      node.settings.html =
        node.type === "core/paragraph"
          ? sanitizeParagraph(node.settings.html)
          : sanitizeTemplate(node.settings.html);
    const navigationError = navigationSettingsError(node.type, node.settings);
    if (node.type === "core/code") {
      const error = codeSettingsError(node.settings);
      if (error) fail(error);
    }
    if (
      node.type === "core/gallery" &&
      node.children?.some((child) => child.type !== "core/image")
    )
      fail("Gallery blocks may contain Image blocks only.");
    if (navigationError) fail(navigationError);
    if (node.type === "core/project-release") {
      const error = releaseSettingsError(node.settings);
      if (error) fail(error);
    }
    if (
      ["core/menu", "core/menu-item"].includes(node.type) &&
      node.children?.some(
        (child) =>
          ![
            "core/button",
            "core/menu-item",
            "core/custom-link",
            "core/search",
          ].includes(child.type),
      )
    )
      fail(
        "Menus and Menu Items accept Menu Item, Custom Link, Button, and Search blocks only.",
      );
    if (
      node.type === "core/menu-item" &&
      !["core/menu", "core/menu-item"].includes(parentType)
    )
      fail("A Menu Item must be inside a Menu or another Menu Item.");
    if (node.type === "core/icon") {
      if (
        node.settings.iconName !== undefined &&
        node.settings.iconName !== "" &&
        !validIcon(node.settings.iconName)
      )
        fail("Choose an icon from the bundled library.");
      normalizeIconSettings(node.settings);
    }
    if (node.type === "core/gltf") {
      const hasSource =
        node.settings.source === "portrait"
          ? node.settings.portraitImage || node.settings.portraitUrl
          : node.settings.source === "url"
            ? node.settings.url
            : node.settings.mediaId;
      if (hasSource && !String(node.settings.alt || "").trim())
        fail("Add a description for the 3D model.");
      if (node.settings.source === "url" && node.settings.url) {
        if (!modelSourceUrl(node.settings.url))
          fail(
            "Use an HTTPS model URL without credentials or the bundled Brilliant model.",
          );
      }
      if (node.settings.source === "portrait" && node.settings.portraitUrl) {
        const src = String(node.settings.portraitUrl);
        if (!/^\/themes\/colossal-2027\/[a-z0-9-]+\.png$/.test(src)) {
          let url;
          try {
            url = new URL(src);
          } catch {
            fail("Use an HTTPS portrait URL or choose an image.");
          }
          if (url.protocol !== "https:" || url.username || url.password)
            fail("Portrait URLs must use HTTPS without credentials.");
        }
      }
    }
    if (
      ["core/image", "core/media"].includes(node.type) &&
      node.settings.source === "url" &&
      node.settings.url &&
      !(
        node.type === "core/image" &&
        /^\/(?!\/)[^\s\\\u0000-\u001f]*$/.test(node.settings.url)
      )
    ) {
      let url;
      try {
        url = new URL(node.settings.url);
      } catch {
        fail("Enter a valid HTTPS media URL.");
      }
      if (url.protocol !== "https:" || url.username || url.password)
        fail("Media URLs must use HTTPS without credentials.");
    }
    if (node.type === "core/slide" && node.settings.backgroundUrl) {
      let url;
      try {
        url = new URL(node.settings.backgroundUrl);
      } catch {
        fail("Enter a valid HTTPS slide background URL.");
      }
      if (url.protocol !== "https:" || url.username || url.password)
        fail("Slide background URLs must use HTTPS without credentials.");
    }
    if (node.children) {
      if (
        !Array.isArray(node.children) ||
        (![
          "core/table",
          "core/table-header",
          "core/table-body",
          "core/table-footer",
          "core/table-row",
          "core/table-cell",
          "core/container",
          "core/columns",
          "core/column",
          "core/group",
          "core/row",
          "core/slider",
          "core/gallery",
          "core/list",
          "core/list-item",
          "core/slide",
          "core/overlay",
          "core/gltf",
          "core/post-list",
          "core/menu",
          "core/menu-item",
        ].includes(node.type) &&
          !d.blocks.find((b) => b.type === node.type)?.container)
      )
        fail("Only layout blocks can have children.");
      node.children.forEach((n) =>
        walk(n, depth + 1, partMode, ids, node.type),
      );
    }
    return node;
  };
  for (const t of d.manifest.templates) {
    const root = d.templates[t.id];
    if (root?.type !== "core/container")
      fail("Every template needs a root container.");
    walk(root, 0, false, new Set());
    if (!paginationPlacementValid(root))
      fail(
        "Pagination must be inside a Post list or one of its layout blocks.",
      );
  }
  for (const name of Object.keys(d.manifest.parts)) {
    if (d.parts[name]?.type !== "core/container")
      fail("Each theme part needs a root container.");
    walk(d.parts[name], 0, true, new Set());
    if (!paginationPlacementValid(d.parts[name]))
      fail(
        "Pagination must be inside a Post list or one of its layout blocks.",
      );
  }
  const partError = sharedPartsError(d.parts);
  if (partError) fail(partError);
  d.css = sanitizeCss(d.css || "");
  d.html = {};
  d.assets = d.assets || {};
  d.manifest.assets.scripts = [];
  return compileDocument(d);
}
function styleSettings(s) {
  let css = "";
  for (const name of ["margin", "padding"])
    if (s[name])
      css +=
        name +
        ":" +
        ["top", "right", "bottom", "left"]
          .map((k) =>
            s[name][k] === "auto"
              ? name === "margin"
                ? "auto"
                : "0px"
              : cssLength(s[name][k], name === "margin" ? -240 : 0, 240),
          )
          .join(" ") +
        ";";
  if (color(s.color)) css += "color:" + s.color + ";";
  if (
    ["Arial", "Georgia", "system-ui", "Times New Roman", "monospace"].includes(
      s.fontFamily,
    )
  )
    css += "font-family:'" + s.fontFamily + "';";
  if (s.fontSize) css += "font-size:" + cssLength(s.fontSize, 8, 96) + ";";
  if (s.lineHeight)
    css += "line-height:" + cssLength(s.lineHeight, 10, 160) + ";";
  if (
    s.letterSpacing !== undefined &&
    s.letterSpacing !== null &&
    s.letterSpacing !== ""
  )
    css += "letter-spacing:" + cssLength(s.letterSpacing, -10, 20) + ";";
  if (s.textIndent)
    css += "text-indent:" + cssLength(s.textIndent, 0, 120) + ";";
  if (s.bold) css += "font-weight:700;";
  if (s.italic) css += "font-style:italic;";
  if (s.inlineCode) css += "font-family:monospace;";
  if (s.underline || s.strike)
    css +=
      "text-decoration:" +
      [s.underline ? "underline" : "", s.strike ? "line-through" : ""]
        .filter(Boolean)
        .join(" ") +
      ";";
  if (color(s.background)) css += "background-color:" + s.background + ";";
  if (s.glassEnabled === true)
    css += `backdrop-filter:blur(${num(s.glassBlur ?? 24, 0, 48)}px) saturate(${num(s.glassSaturation ?? 130, 50, 200)}%);`;
  const gradient = s.backgroundGradient;
  const stops = Array.isArray(gradient?.stops)
    ? gradient.stops
        .slice(0, 8)
        .filter((stop) => color(stop?.color))
        .map((stop) => ({
          color: stop.color,
          position: num(stop.position, 0, 100),
        }))
        .sort((a, b) => a.position - b.position)
    : [];
  if (stops.length >= 2) {
    const colors = stops
      .map((stop) => `${stop.color} ${stop.position}%`)
      .join(",");
    css +=
      gradient.type === "radial"
        ? `background-image:radial-gradient(circle,${colors});`
        : `background-image:linear-gradient(${num(gradient.angle ?? 90, 0, 360)}deg,${colors});`;
  } else if (gradient && color(gradient.start) && color(gradient.end))
    css +=
      gradient.type === "radial"
        ? `background-image:radial-gradient(circle,${gradient.start},${gradient.end});`
        : `background-image:linear-gradient(${num(gradient.angle ?? 90, 0, 360)}deg,${gradient.start},${gradient.end});`;
  if (["left", "center", "right", "justify"].includes(s.align))
    css += "text-align:" + s.align + ";";
  const borderStyle = ["solid", "dashed", "dotted", "double"].includes(
    s.borderStyle,
  )
    ? s.borderStyle
    : "solid";
  if (s.borderSides || s.borderColors || s.borderStyles) {
    const sides = ["top", "right", "bottom", "left"];
    css +=
      "border-width:" +
      sides
        .map((side) =>
          cssLength(
            s.borderSides?.[side] === "auto"
              ? 0
              : (s.borderSides?.[side] ?? s.borderWidth ?? 0),
            0,
            20,
          ),
        )
        .join(" ") +
      ";border-style:" +
      sides
        .map((side) =>
          ["solid", "dashed", "dotted", "double"].includes(
            s.borderStyles?.[side],
          )
            ? s.borderStyles[side]
            : borderStyle,
        )
        .join(" ") +
      ";border-color:" +
      sides
        .map(
          (side) =>
            color(s.borderColors?.[side]) ||
            color(s.borderColor) ||
            "currentColor",
        )
        .join(" ") +
      ";";
  } else if (color(s.borderColor) && s.borderWidth)
    css +=
      "border:" +
      num(s.borderWidth, 0, 20) +
      "px " +
      borderStyle +
      " " +
      s.borderColor +
      ";";
  if (s.radiusCorners)
    css +=
      "border-radius:" +
      ["topLeft", "topRight", "bottomRight", "bottomLeft"]
        .map((corner) => cssLength(s.radiusCorners[corner], 0, 100))
        .join(" ") +
      ";";
  else if (s.radius) css += "border-radius:" + num(s.radius, 0, 100) + "px;";
  if (s.maxWidth && s.maxWidth !== "auto" && !s.fullBleed)
    css += "max-width:" + cssLength(s.maxWidth, 0, 1920) + ";margin:0 auto;";
  if (["stretch", "flex-start", "center", "flex-end"].includes(s.verticalAlign))
    css +=
      "display:flex;flex-direction:column;justify-content:" +
      (s.verticalAlign === "stretch" ? "flex-start" : s.verticalAlign) +
      ";";
  if (["block", "flex", "grid"].includes(s.display))
    css += "display:" + s.display + ";";
  if (s.display === "grid" && s.gridColumns)
    css += `grid-template-columns:repeat(${num(s.gridColumns, 1, 12)},minmax(0,1fr));`;
  if (["relative", "absolute", "fixed", "sticky"].includes(s.position)) {
    css += "position:" + s.position + ";";
    for (const side of ["top", "right", "bottom", "left"])
      if (s.offsets?.[side] !== undefined && s.offsets[side] !== "auto")
        css += side + ":" + cssLength(s.offsets[side], -500, 500) + ";";
  }
  if (s.zIndex !== null && s.zIndex !== undefined && s.zIndex !== "")
    css += "z-index:" + Math.round(num(s.zIndex, -100, 1000)) + ";";
  if (s.gap !== undefined) css += "gap:" + cssLength(s.gap, 0, 120) + ";";
  const transform = s.transform;
  if (
    transform &&
    typeof transform === "object" &&
    Object.keys(transform).length
  ) {
    css +=
      "transform:translate(" +
      cssLength(transform.translateX ?? 0, -500, 500) +
      "," +
      cssLength(transform.translateY ?? 0, -500, 500) +
      ") rotate(" +
      num(transform.rotate ?? 0, -360, 360) +
      "deg) scale(" +
      num(transform.scaleX ?? 1, 0, 10) +
      "," +
      num(transform.scaleY ?? 1, 0, 10) +
      ");";
  }
  if (
    typeof s.flex === "string" &&
    /^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+(?:auto|\d+px|\d+%)$/.test(s.flex.trim())
  )
    css += "flex:" + s.flex.trim() + ";";
  if (["nowrap", "wrap", "wrap-reverse"].includes(s.flexWrap))
    css += "flex-wrap:" + s.flexWrap + ";";
  if (s.flexShrink !== undefined)
    css += "flex-shrink:" + num(s.flexShrink, 0, 10) + ";";
  return css;
}
/**
 * v2.0.2: Container min-height compiles to breakpoint-aware CSS rules keyed by
 * the block's stable id, keeps padding inside the box (`border-box`), and can
 * vertically centre content when enabled.
 */
export function minHeightCss(id, s, slider = false) {
  if (!s?.minHeightEnabled) return "";
  const unit = ["px", "vh", "rem", "em", "%", "vw"].includes(s.minHeightUnit)
    ? s.minHeightUnit
    : "px";
  const val = (n) => {
    if (n === "auto" || n === null || n === undefined || n === "") return "";
    if (
      typeof n === "string" &&
      /^\d{1,4}(?:\.\d{1,2})?(px|vh|rem|em|%|vw)$/.test(n)
    )
      return cssLength(n, 0, 4000);
    const v = Number(n);
    return Number.isFinite(v) && v > 0 ? Math.min(4000, v) + unit : "";
  };
  const selector = '[data-block-id="' + String(id).replace(/["\\]/g, "") + '"]';
  const target = slider ? selector + " > .cl-swiper" : selector;
  const align = ["flex-start", "center", "flex-end"].includes(s.verticalAlign)
    ? s.verticalAlign
    : "flex-start";
  let css = slider
    ? val(s.minHeight)
      ? target + "{min-height:" + val(s.minHeight) + ";}"
      : ""
    : selector +
      "{display:flex;flex-direction:column;justify-content:" +
      align +
      ";" +
      (val(s.minHeight) ? "min-height:" + val(s.minHeight) + ";" : "") +
      "}";
  const byBreakpoint = s.minHeightByBreakpoint || {};
  for (const [media, value] of [
    ["(min-width:1025px)", byBreakpoint.desktop],
    ["(min-width:641px) and (max-width:1024px)", byBreakpoint.tablet],
    ["(max-width:640px)", byBreakpoint.mobile],
  ]) {
    if (value === undefined) continue;
    const rule =
      value === null
        ? "min-height:auto;"
        : val(value)
          ? "min-height:" + val(value) + ";"
          : "";
    if (rule) css += "@media " + media + "{" + target + "{" + rule + "}}";
  }
  return css;
}
const token = (type, settings, children) =>
  "{{block:" +
  btoa(
    unescape(
      encodeURIComponent(
        JSON.stringify({ type, settings, ...(children ? { children } : {}) }),
      ),
    ),
  ) +
  "}}";
function instanceBlockTree(node, suffix) {
  return {
    ...node,
    id: suffix ? node.id + "--" + suffix : node.id,
    _sourceId: node._sourceId || node.id,
    settings: {
      ...node.settings,
      ...(suffix && node.settings.anchor
        ? { anchor: node.settings.anchor + "--" + suffix }
        : {}),
    },
    ...(node.children
      ? {
          children: node.children.map((child) =>
            instanceBlockTree(child, suffix),
          ),
        }
      : {}),
  };
}
export function compileBlock(
  b,
  d,
  depth = 0,
  asBody = false,
  budget = { count: 0 },
) {
  if (++budget.count > MAX_RENDER_BLOCKS || depth > MAX_RENDER_DEPTH) return "";
  const s = b.settings || {},
    children = (
      ["core/post-list", "core/table"].includes(b.type) ? [] : b.children || []
    )
      .map((n) => compileBlock(n, d, depth + 1, false, budget))
      .join("");
  let html = "";
  const type = b.type;
  if (type.startsWith("theme/part-")) {
    const tree = d.parts?.[type.slice(11)];
    html = tree
      ? compileBlock(instanceBlockTree(tree, b.id), d, depth + 1, false, budget)
      : "";
  } else if (
    ["core/container", "core/group", "core/column", "core/overlay"].includes(
      type,
    )
  )
    html = children;
  else if (type === "core/slide")
    html = token("core/slide-background", { ...s, blockId: b.id }) + children;
  else if (type === "core/slider") {
    const height = num(s.height ?? 420, 120, 1600);
    const perView = num(s.slidesPerView ?? 1, 1, 6);
    const gap = num(s.spaceBetween ?? 0, 0, 120);
    const speed = num(s.speed ?? 400, 0, 3000);
    const delay = num(s.autoplayDelay ?? 5000, 500, 60000);
    const effect = s.effect === "fade" ? "fade" : "slide";
    html =
      `<div class="swiper cl-swiper" role="region" aria-roledescription="carousel" aria-label="${esc(s.ariaLabel || "Slider")}" data-swiper-per-view="${perView}" data-swiper-gap="${gap}" data-swiper-speed="${speed}" data-swiper-effect="${effect}" data-swiper-loop="${s.loop === true}" data-swiper-autoplay="${s.autoplay === true}" data-swiper-delay="${delay}" style="height:${height}px">` +
      `<div class="swiper-wrapper">${children}</div>` +
      (s.navigation === false
        ? ""
        : '<button class="swiper-button-prev" type="button" aria-label="Previous slide"></button><button class="swiper-button-next" type="button" aria-label="Next slide"></button>') +
      (s.pagination === false ? "" : '<div class="swiper-pagination"></div>') +
      "</div>";
  } else if (type === "core/row" || type === "core/columns") {
    const selector = '[data-block-id="' + esc(b.id) + '"] > .theme-layout';
    const align = ["stretch", "flex-start", "center", "flex-end"].includes(
      s.verticalAlign || s.alignItems,
    )
      ? s.verticalAlign || s.alignItems
      : "stretch";
    const widths = (b.children || [])
      .map((c) =>
        /^\d+(\.\d+)?fr$/.test(c.settings.width || "")
          ? c.settings.width
          : "1fr",
      )
      .join(" ");
    const display = ["block", "flex", "grid"].includes(s.display)
      ? s.display
      : type === "core/row"
        ? "flex"
        : "grid";
    let css = `${selector}{display:${display};gap:${cssLength(s.gap ?? 24, 0, 120)};align-items:${align};`;
    if (display === "grid" && s.gridColumns)
      css += `grid-template-columns:repeat(${num(s.gridColumns, 1, 12)},minmax(0,1fr));`;
    else if (type === "core/columns" && display === "grid")
      css += `grid-template-columns:${widths || "1fr"};`;
    if (display === "flex")
      css += `flex-wrap:${["nowrap", "wrap", "wrap-reverse"].includes(s.flexWrap) ? s.flexWrap : s.wrap === false ? "nowrap" : "wrap"};justify-content:${["flex-start", "center", "flex-end", "space-between"].includes(s.justify) ? s.justify : "flex-start"};`;
    css += "}";
    if (type === "core/columns" && s.stackOnMobile !== false)
      css += `@media(max-width:640px){${selector}{display:flex;flex-direction:${s.reverseOnMobile ? "column-reverse" : "column"};}}`;
    d._gen?.push(css);
    html =
      '<div class="theme-layout">' +
      (children || (type === "core/columns" ? "<p>Add a Column.</p>" : "")) +
      "</div>";
  } else if (type === "core/spacer")
    html =
      '<div style="height:' +
      num(s.height || 48, 0, 400) +
      (["px", "vh", "rem"].includes(s.unit) ? s.unit : "px") +
      '"></div>';
  else if (type === "core/divider") {
    const lineStyle = ["solid", "dashed", "dotted", "double"].includes(
      s.lineStyle,
    )
      ? s.lineStyle
      : "solid";
    const spacing = num(s.spacing ?? 16, 0, 96);
    const left =
      s.align === "right" || s.align === "center" || !s.align ? "auto" : "0px";
    const right =
      s.align === "left" || s.align === "center" || !s.align ? "auto" : "0px";
    d._gen?.push(
      '[data-block-id="' +
        esc(b.id) +
        '"] > .theme-divider{width:' +
        num(s.dividerWidth ?? 100, 10, 100) +
        "%;border:0;border-top:" +
        num(s.thickness ?? 1, 1, 12) +
        "px " +
        lineStyle +
        " " +
        (color(s.lineColor) || "#74846a") +
        ";margin:" +
        spacing +
        "px " +
        right +
        " " +
        spacing +
        "px " +
        left +
        ";}",
    );
    html = '<hr class="theme-divider">';
  } else if (type === "core/heading") {
    const level = /^h[1-6]$/.test(s.level) ? s.level : "h2";
    html =
      "<" +
      level +
      typographyAttributes(s) +
      ">" +
      (s.html ? sanitizeTemplate(s.html) : esc(s.text)) +
      "</" +
      level +
      ">";
  } else if (type === "core/table") {
    const rendered = renderTableBlock(
      s,
      b.id,
      esc,
      typographyAttributes,
      b,
      (child) => compileBlock(child, d, depth + 4, false, budget),
      styleSettings,
    );
    html = rendered.html;
    d._gen?.push(rendered.css);
  } else if (type === "core/paragraph")
    html = "<p>" + sanitizeParagraph(s.html ?? esc(s.text)) + "</p>";
  else if (type === "core/rich-text" || type === "core/html")
    html = sanitizeTemplate(s.html || "");
  else if (type === "core/button") html = renderButton(s);
  else if (type === "core/code") html = renderCodeBlock(s);
  else if (type === "core/list") html = renderList(s, children);
  else if (type === "core/list-item") html = children;
  else if (
    [
      "core/gallery",
      "core/menu",
      "core/menu-item",
      "core/custom-link",
    ].includes(type)
  )
    html = token(type, { ...s, childMarkup: children });
  else if (type === "core/icon") html = renderIcon(s);
  else if (type === "core/gltf") html = token(type, s) + children;
  else if (type === "core/post-list")
    html = token(type, { ...s, listBlockId: b.id }, b.children);
  else if (definitions.some((x) => x.type === type)) html = token(type, s);
  else {
    const def = d.blocks.find((x) => x.type === type);
    html = (def?.template || "")
      .replace(/{{setting\.([\w]+)}}/g, (_, k) => esc(s[k]))
      .replaceAll("{{children}}", children);
  }
  const classes = String(s.classes || "")
    .split(/\s+/)
    .filter((c) => /^[a-zA-Z][\w-]*$/.test(c))
    .join(" ");
  const hidden = ["desktop", "tablet", "mobile"]
    .filter((k) => s.visibility?.[k] === false)
    .map((k) => "theme-hide-" + k)
    .join(" ");
  const structural = type.startsWith("theme/part-")
    ? "theme-part-" + type.slice(11)
    : type === "core/slide"
      ? "swiper-slide"
      : type === "core/overlay"
        ? "cl-overlay-block"
        : type === "core/gltf"
          ? "cl-gltf-block"
          : type === "core/list-item"
            ? "cl-list-item"
            : "";
  if (d._gen && s.minHeightEnabled)
    d._gen.push(minHeightCss(b.id, s, type === "core/slider"));
  if (d._gen && /^[\w-]+$/.test(b.id)) {
    const selector = `[data-block-id="${b.id}"]`;
    const linkStates = {
      Link: "",
      Active: ":active",
      Visited: ":visited",
      Hover: ":hover",
    };
    for (const [state, suffix] of Object.entries(linkStates))
      if (color(s.linkColors?.[state]))
        d._gen.push(`${selector} a${suffix}{color:${s.linkColors[state]};}`);
    if (["none", "underline"].includes(s.linkDecoration))
      d._gen.push(`${selector} a{text-decoration:${s.linkDecoration};}`);
    const events = { load: "", hover: ":hover", focus: ":focus-within" };
    for (const phase of ["In", "Working", "Out"]) {
      const animation = s.animations?.[phase];
      if (!animation || !["fade", "slide", "scale"].includes(animation.preset))
        continue;
      const event = events[animation.event || "load"];
      if (event === undefined) continue;
      const ease = [
        "ease",
        "linear",
        "ease-in",
        "ease-out",
        "cubic-bezier(.17,.67,.83,.67)",
      ].includes(animation.ease)
        ? animation.ease
        : "ease";
      const duration = timingMs(animation.duration, 500);
      const delay = timingMs(animation.delay, 0);
      if (type !== "core/slider")
        d._gen.push(
          `${selector}${event}{animation:cl-picker-${animation.preset} ${duration}ms ${ease} ${delay}ms ${animation.loop === true ? "infinite alternate" : "1 both"};}`,
        );
    }
  }
  if (asBody) return html;
  // Button appearance belongs to the clickable element, including its hit area.
  if (type === "core/button")
    return html.replace(
      'class="theme-button"',
      `data-block-id="${esc(b.id)}"${b._sourceId ? ` data-source-block-id="${esc(b._sourceId)}"` : ""} class="theme-block theme-button ${classes} ${hidden}" style="${styleSettings(s)}"${/^[a-zA-Z][\w-]*$/.test(s.anchor || "") ? ` id="${esc(s.anchor)}"` : ""}`,
    );
  const tag = type === "core/list-item" ? "li" : "div";
  return (
    "<" +
    tag +
    ' data-block-id="' +
    esc(b.id) +
    '"' +
    (b._sourceId ? ' data-source-block-id="' + esc(b._sourceId) + '"' : "") +
    ' class="theme-block ' +
    classes +
    " " +
    hidden +
    " " +
    structural +
    '"' +
    (/^[a-zA-Z][\w-]*$/.test(s.anchor || "")
      ? ' id="' + esc(s.anchor) + '"'
      : "") +
    ' style="' +
    styleSettings(s) +
    '">' +
    html +
    `</${tag}>`
  );
}
export function compileDocument(d) {
  d.compiled = {};
  const generated = [];
  d._gen = generated;
  for (const t of d.manifest.templates)
    d.compiled[t.id] = compileBlock(d.templates[t.id], d, 0, true);
  delete d._gen;
  d.generatedCss = generated.join("");
  return d;
}
export function themeMediaIds(d) {
  const ids = new Set();
  const visit = (b) => {
    if (b?.settings?.mediaId) ids.add(b.settings.mediaId);
    if (b?.settings?.backgroundMediaId) ids.add(b.settings.backgroundMediaId);
    if (b?.settings?.poster) ids.add(b.settings.poster);
    if (b?.settings?.portraitImage) ids.add(b.settings.portraitImage);
    b?.children?.forEach(visit);
  };
  Object.values(d?.templates || {}).forEach(visit);
  Object.values(d?.parts || {}).forEach(visit);
  return [...ids];
}
export function htmlToTree(html) {
  const dom = parseDocument(html);
  const convert = (n) => {
    if (n.type === "text")
      return n.data.trim()
        ? block("core/rich-text", { html: "<p>" + esc(n.data) + "</p>" })
        : null;
    if (!n.name) return null;
    const children = (n.children || []).map(convert).filter(Boolean);
    if (
      [
        "div",
        "section",
        "main",
        "article",
        "header",
        "footer",
        "aside",
      ].includes(n.name)
    )
      return block(
        "core/container",
        { classes: n.attribs?.class || "" },
        children,
      );
    if (/^h[1-6]$/.test(n.name))
      return block("core/heading", { text: textContent(n), level: n.name });
    // Sanitized hand-authored markup uses the shared Formatted HTML canvas editor.
    const serialize = (node) => {
      if (node.type === "text") return esc(node.data);
      if (!node.name) return "";
      const attrs = Object.entries(node.attribs || {})
        .map(([k, v]) => " " + k + '="' + esc(v) + '"')
        .join("");
      return (
        "<" +
        node.name +
        attrs +
        ">" +
        (node.children || []).map(serialize).join("") +
        "</" +
        node.name +
        ">"
      );
    };
    return block("core/rich-text", { html: serialize(n) });
  };
  return block("core/container", {}, dom.children.map(convert).filter(Boolean));
}
export function contentPath(c) {
  const d = new Date(c.publishAt || c.publish_at);
  return c.kind === "page"
    ? "/" + c.slug
    : "/" +
        d.getUTCFullYear() +
        "/" +
        String(d.getUTCMonth() + 1).padStart(2, "0") +
        "/" +
        c.slug;
}
function rich(node, ctx) {
  if (!node) return "";
  if (node.type === "text") {
    let out = esc(node.text);
    for (const m of node.marks || []) {
      const tag = {
        bold: "strong",
        italic: "em",
        underline: "u",
        strike: "s",
        code: "code",
      }[m.type];
      if (tag) out = "<" + tag + ">" + out + "</" + tag + ">";
      else if (m.type === "link")
        out = '<a href="' + esc(m.attrs?.href) + '">' + out + "</a>";
    }
    return out;
  }
  if (node.type === "media")
    return mediaHtml(
      ctx.media.find((m) => m.id === node.attrs?.mediaId),
      ctx,
    );
  const inner = (node.content || []).map((n) => rich(n, ctx)).join("");
  const tag = {
    paragraph: "p",
    bulletList: "ul",
    orderedList: "ol",
    listItem: "li",
    blockquote: "blockquote",
    codeBlock: "pre",
    heading: "h" + num(node.attrs?.level || 2, 1, 6),
  }[node.type];
  return node.type === "hardBreak"
    ? "<br>"
    : node.type === "horizontalRule"
      ? "<hr>"
      : tag
        ? "<" + tag + ">" + inner + "</" + tag + ">"
        : inner;
}
function mediaHtml(m, ctx) {
  if (!m) return "";
  const url =
    m.url +
    (ctx.previewToken
      ? "?themePreview=" + encodeURIComponent(ctx.previewToken)
      : "");
  return (
    "<figure>" +
    (m.type === "image"
      ? '<img src="' +
        esc(url) +
        '" alt="' +
        esc(m.altText) +
        '" loading="lazy" decoding="async"' +
        imageDimensions(m) +
        responsiveAttributes(m, ctx) +
        ">"
      : "<" +
        m.type +
        ' src="' +
        esc(url) +
        '" controls preload="metadata"></' +
        m.type +
        ">") +
    (m.caption ? "<figcaption>" + esc(m.caption) + "</figcaption>" : "") +
    "</figure>"
  );
}
function responsiveAttributes(media, ctx, size = 0) {
  const srcset = responsiveSourceSet(media, ctx.previewToken || "");
  if (!srcset) return "";
  const sizes = size
    ? `(max-width: ${size}px) 100vw, ${size}px`
    : ctx.imageSizes || "(max-width: 640px) 100vw, 1280px";
  return ` srcset="${esc(srcset)}" sizes="${esc(sizes)}"`;
}
function imageDimensions(media) {
  const width = media?.metadata?.webp?.width || media?.metadata?.width;
  const height = media?.metadata?.webp?.height || media?.metadata?.height;
  return Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0
    ? ` width="${width}" height="${height}"`
    : "";
}
function dynamic(type, s, ctx, children) {
  if (type === "core/gallery")
    return renderGallery(s, renderDynamicMarkup(s.childMarkup || "", ctx), ctx);
  if (type === "core/project-release") return renderProjectRelease(s, ctx);
  if (type === "core/protected-file") return renderProtectedFile(s, ctx, esc);
  const extension = pluginBlocks.renderBlock(type, s, ctx, { esc });
  if (extension !== undefined) return extension;
  if (type === "core/slide-background") {
    const kind = ["image", "video", "model"].includes(s.backgroundType)
      ? s.backgroundType
      : "";
    if (!kind) return "";
    const media = ctx.media.find(
      (item) => item.id === s.backgroundMediaId && item.type === kind,
    );
    let url = media?.url || "";
    if (!url && typeof s.backgroundUrl === "string") {
      try {
        const external = new URL(s.backgroundUrl);
        if (
          external.protocol === "https:" &&
          !external.username &&
          !external.password
        )
          url = external.href;
      } catch {
        // Invalid external URLs leave the slide background empty.
      }
    }
    if (!url || /[<>\x00-\x1f]/.test(url)) return "";
    const x = ["left", "center", "right"].includes(s.backgroundPositionX)
      ? s.backgroundPositionX
      : "center";
    const y = ["top", "center", "bottom"].includes(s.backgroundPositionY)
      ? s.backgroundPositionY
      : "center";
    const size = ["cover", "contain", "auto"].includes(s.backgroundSize)
      ? s.backgroundSize
      : "cover";
    const repeat = ["repeat", "repeat-x", "repeat-y", "no-repeat"].includes(
      s.backgroundRepeat,
    )
      ? s.backgroundRepeat
      : "no-repeat";
    const id = /^[\w-]+$/.test(s.blockId || "") ? s.blockId : "";
    if (kind === "image") {
      if (!id) return "";
      ctx.contentCss.push(
        `[data-block-id="${id}"]>.cl-slide-background{background-image:url(${JSON.stringify(url)});background-position:${x} ${y};background-size:${size};background-repeat:${repeat};}`,
      );
      return '<div class="cl-slide-background" aria-hidden="true"></div>';
    }
    if (kind === "video") {
      if (id)
        ctx.contentCss.push(
          `[data-block-id="${id}"]>.cl-slide-background>video{object-fit:${size === "auto" ? "none" : size};object-position:${x} ${y};}`,
        );
      return `<div class="cl-slide-background" aria-hidden="true"><video src="${esc(url)}" autoplay muted playsinline ${s.backgroundLoop === false ? "" : "loop"} preload="metadata"></video></div>`;
    }
    if (id) {
      const dx = x === "left" ? -15 : x === "right" ? 15 : 0;
      const dy = y === "top" ? -15 : y === "bottom" ? 15 : 0;
      ctx.contentCss.push(
        `[data-block-id="${id}"]>.cl-slide-background>.gltf-viewer{transform:translate(${dx}%,${dy}%)${dx || dy ? " scale(1.3)" : ""};}`,
      );
    }
    return `<div class="cl-slide-background" aria-hidden="true"><div class="gltf-viewer" data-model-url="${esc(url)}" data-controls="false" data-auto-rotate="${s.backgroundAutoRotate === true}" data-rotate-speed="2" data-lazy-load="true" aria-label="Slide background model"></div></div>`;
  }
  if (type === "core/gltf") {
    if (s.source === "portrait") {
      const image = ctx.media.find(
        (m) => m.id === s.portraitImage && m.type === "image",
      );
      const url = image?.url || s.portraitUrl || "";
      const safe =
        image ||
        /^\/themes\/colossal-2027\/[a-z0-9-]+\.png$/.test(url) ||
        /^https:\/\//.test(url);
      if (!url || !safe) return "";
      const world = s.scenePreset === "ice-world";
      const veilColor = /^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i.test(
        String(s.sceneVeilColor || ""),
      )
        ? String(s.sceneVeilColor)
        : "#17191bc9";
      const worldData = world
        ? ` data-full-viewport="${s.fullViewport === true}" data-moon-enabled="${s.moonEnabled !== false}" data-moon-placement="${s.moonPlacement === "center" ? "center" : "top-left"}" data-moon-size="${num(s.moonSize ?? 4.5, 1, 7)}" data-moon-elevation="${num(s.moonElevation ?? 0, -4, 5)}" data-moon-tint="${color(s.moonTint) || "#b9dcef"}" data-terrain-enabled="${s.terrainEnabled !== false}" data-snow-enabled="${s.snowEnabled !== false}" data-snow-density="${Math.round(num(s.snowDensity ?? 160, 0, 1800))}" data-snow-size="${num(s.snowSize ?? 1.2, 0.3, 2)}" data-snow-speed="${num(s.snowSpeed ?? 1.4, 0.25, 3)}" data-snow-flutter="${num(s.snowFlutter ?? 1.3, 0, 3)}" data-wind-enabled="${s.windEnabled !== false}" data-wind-strength="${num(s.windStrength ?? 1, 0, 3)}" data-scene-speed="${num(s.sceneSpeed ?? 1.35, 0.25, 3)}" data-background-zoom="${num(s.backgroundZoom ?? 0.1, 0, 0.25)}" data-scene-veil-enabled="${s.sceneVeilEnabled !== false}" data-scene-veil-mobile-gradient="${s.sceneVeilMobileGradient === true}" data-scene-veil-opacity="${num(s.sceneVeilOpacity ?? 0.75, 0, 1)}" data-scene-veil-color="${veilColor}" data-scene-rain-enabled="${s.sceneRainEnabled !== false}" data-scene-rain-cross-enabled="${s.sceneRainCrossEnabled === true}" data-scene-rain-density="${Math.round(num(s.sceneRainDensity ?? 36, 0, 96))}" data-scene-rain-speed="${num(s.sceneRainSpeed ?? 1, 0.25, 3)}" data-scene-rain-width="${num(s.sceneRainWidth ?? 2, 0.3, 4)}" data-scene-rain-opacity="${num(s.sceneRainOpacity ?? 0.35, 0, 1)}" data-scene-pixels-enabled="${s.scenePixelsEnabled !== false}" data-scene-pixel-size="${num(s.scenePixelSize ?? 3, 1, 8)}"`
        : "";
      return `<div class="gltf-viewer cl-portrait-scene${world ? " cl-ice-world" : ""}" tabindex="0" aria-label="${esc(s.ariaLabel || s.alt || "Interactive crystal portrait")}" ${url && safe ? `data-portrait-url="${esc(url)}"` : ""} data-scene-preset="${world ? "ice-world" : "portrait"}"${worldData} data-fragment-count="${num(s.fragmentCount ?? 18, 0, 40)}" data-pointer-interactive="${s.pointerInteractive !== false}" data-motion-strength="${num(s.motionStrength ?? 0.6, 0, 2)}" data-ice-tint="${color(s.iceTint) || "#c5e5ff"}" data-light-intensity="${num(s.lightIntensity ?? 2, 0, 5)}" data-scroll-interactive="${s.scrollInteractive !== false}" data-scroll-strength="${num(s.scrollStrength ?? 1, 0, 4)}" data-camera-zoom="${num(s.cameraZoom ?? 1, 0.5, 3)}" data-lazy-load="${s.lazyLoad !== false}" style="${world && s.fullViewport === true ? "position:fixed;top:0px;right:0px;bottom:0px;left:0px;width:auto!important;height:auto!important;min-height:0px;max-height:none;max-width:none;margin:0px 0px 0px 0px!important;padding:0px 0px 0px 0px;border-radius:0px;z-index:0;pointer-events:none" : `height:${num(s.height || 680, 100, 1600)}px${world ? "!important" : ""}`}">${url && safe ? `<img src="${esc(url)}" alt="${esc(s.alt)}" class="cl-portrait-fallback">` : "<p>Choose a transparent portrait in the Inspector.</p>"}</div>`;
    }
    const media = ctx.media.find(
      (m) => m.id === s.mediaId && m.type === "model",
    );
    const url = s.source === "url" ? modelSourceUrl(s.url) : media?.url;
    if (!url) return "";
    const poster = ctx.media.find(
      (m) => m.id === s.poster && m.type === "image",
    );
    const posterUrl =
      poster?.url || (url === BRILLIANT_MODEL_URL ? BRILLIANT_POSTER_URL : "");
    return `<div class="gltf-viewer" tabindex="0" aria-label="${esc(s.ariaLabel || s.alt || "3D model")}" ${url ? `data-model-url="${esc(url)}"` : ""} data-controls="${s.controls !== false}" data-auto-rotate="${!!s.autoRotate}" data-rotate-speed="${num(s.autoRotateSpeed ?? 2, 0, 60)}" data-scroll-interactive="${s.scrollInteractive === true}" data-scroll-strength="${num(s.scrollStrength ?? 1, 0, 4)}" data-camera-zoom="${num(s.cameraZoom ?? 1, 0.5, 3)}" data-lazy-load="${s.lazyLoad !== false}" style="height:${num(s.height || 360, 100, 1600)}px">${posterUrl ? `<img src="${esc(posterUrl)}" alt="${esc(s.alt)}">` : `<p>${esc(s.alt || "Choose a model in the Inspector.")}</p>`}</div>`;
  }
  const c = ctx.content,
    settings = ctx.settings;
  if (type === "core/site-brand") {
    const display = s.display || "auto";
    const logo = settings.siteLogoId
      ? "/api/media/" + encodeURIComponent(settings.siteLogoId) + "/file"
      : "";
    const showLogo =
      !!logo && ["auto", "logo", "logo-and-name"].includes(display);
    const showName =
      display === "name" ||
      display === "logo-and-name" ||
      (display === "auto" && !showLogo);
    const level = /^(?:h[1-6]|p|span)$/.test(s.level) ? s.level : "h2";
    const content =
      (showLogo
        ? `<img class="theme-site-logo" src="${esc(logo)}" alt="${esc(settings.title)}" height="${num(s.logoHeight ?? 52, 8, 512)}" style="height:${num(s.logoHeight ?? 52, 8, 512)}px;width:auto;object-fit:contain">`
        : "") +
      (showName
        ? `<${level} class="theme-site-name"${typographyAttributes(s)}>${esc(settings.title)}</${level}>`
        : "");
    if (!content) return "";
    const tag = s.linkHome === false ? "div" : "a";
    return `<${tag} class="theme-site-brand"${tag === "a" ? ' href="/"' : ""} style="display:inline-flex;align-items:center;flex-direction:${s.orientation === "vertical" ? "column" : "row"};gap:${num(s.gap ?? 12, 0, 120)}px">${content}</${tag}>`;
  }
  if (type === "core/project-details") return renderProjectDetails(s, c);
  if (type === "core/table-of-contents") return renderTableOfContents(s);
  if (type === "core/title") {
    const text = c?.title || (ctx.kind === "404" ? "Page not found" : "");
    if (!text) return "";
    const level = /^h[1-6]$/.test(s.level) ? s.level : "h2";
    const title =
      s.linkToContent && c?.slug
        ? `<a href="${esc(contentPath(c))}"${typographyAttributes(s)}>${esc(text)}</a>`
        : esc(text);
    return `<${level} class="theme-content-title"${typographyAttributes(s)}>${title}</${level}>`;
  }
  if (type === "core/tagline") {
    if (!settings.tagline) return "";
    return `<p class="theme-site-tagline"${typographyAttributes(s)}>${esc(settings.tagline)}</p>`;
  }
  if (type === "core/excerpt") return renderListExcerpt(c?.excerpt, s);
  if (type === "core/post-content" || type === "core/content") {
    const contentHtml =
      Array.isArray(c?.details?.contentBlocks) && !ctx.renderingContentBlocks
        ? c.details.contentBlocks
            .map((block) =>
              compileBlock(block, {
                ...ctx.themeDocument,
                _gen: ctx.contentCss,
              }),
            )
            .join("")
        : c?.details?.richText
          ? rich(c.details.richText, ctx)
          : esc(c?.body || "")
              .split(/\n\s*\n/)
              .map((p) => "<p>" + p + "</p>")
              .join("");
    const resolvedContent = renderDynamicMarkup(contentHtml, {
      ...ctx,
      renderingContentBlocks: true,
    });
    if (ctx.renderingContentBlocks || ctx.renderingContentCanvas)
      return resolvedContent;
    const mainSettings = c?.details?.contentMain || {};
    const mainId =
      "blk_content-main-" +
      String(c?.id || "entry")
        .replace(/[^\w-]/g, "")
        .slice(0, 60);
    if (mainSettings.minHeightEnabled)
      ctx.contentCss.push(minHeightCss(mainId, mainSettings));
    return `<main class="theme-block content-main" data-block-id="${mainId}" style="${styleSettings(mainSettings)}">${resolvedContent}</main>`;
  }
  if (type === "core/post-meta")
    return c?.kind === "post"
      ? '<p class="theme-post-meta">' +
          (s.showDate !== false
            ? esc(
                new Date(c.publishAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  timeZone: "UTC",
                }),
              )
            : "") +
          (s.showAuthor
            ? esc(
                (s.showDate !== false ? s.separator || " · " : "") +
                  (c.author || ""),
              )
            : "") +
          (s.showCategories
            ? esc(
                (s.separator || " · ") +
                  (c.details?.categories || []).join(", "),
              )
            : "") +
          (s.showTags
            ? esc((s.separator || " · ") + (c.details?.tags || []).join(", "))
            : "") +
          (s.showReadingTime !== false &&
          ctx.plugins?.some((p) => p.id === "com.colossal.reading-time")
            ? esc(s.separator || " · ") +
              Math.max(1, Math.ceil((c.body || "").split(/\s+/).length / 200)) +
              " min read"
            : "") +
          "</p>"
      : "";
  if (type === "core/featured-image") {
    if (s.showImage === false) return "";
    const image = ctx.media.find(
      (m) => m.id === c?.details?.featuredImageId && m.type === "image",
    );
    let html = image ? mediaHtml(image, ctx) : projectImage(c);
    if (!html) return "";
    html = html.replace(
      /<img\b/,
      `<img style="width:100%;${imageAspectStyle(s)}${imageAlignmentStyle(s)}"`,
    );
    return s.linkToContent && c?.slug
      ? `<a class="theme-featured-image-link" href="${esc(contentPath(c))}">${html}</a>`
      : html;
  }
  if (type === "core/image") {
    const m = ctx.media.find((m) => m.id === s.mediaId && m.type === "image");
    const src =
      s.source === "url"
        ? /^(https:\/\/|\/(?!\/))/.test(s.url || "")
          ? s.url
          : ""
        : m?.url;
    if (!src) return "";
    const custom = customImageDimensions(s);
    const size =
      custom.width || { small: 320, medium: 640, large: 960 }[s.size] || 0;
    const dimensions =
      custom.width && custom.height
        ? ` width="${custom.width}" height="${custom.height}"`
        : s.source === "url"
          ? ""
          : imageDimensions(m);
    const sizing =
      s.size === "custom"
        ? `width:${custom.width ? custom.width + "px" : "auto"};height:${custom.height ? custom.height + "px" : "auto"};`
        : `width:100%;height:auto;${size ? "max-width:" + size + "px;" : ""}`;
    const img = `<img src="${esc(src)}" alt="${esc(s.alt || m?.altText || "")}" loading="lazy" decoding="async"${dimensions}${s.source === "url" ? "" : responsiveAttributes(m, ctx, size)} style="${sizing}${imageAspectStyle(s)}${imageAlignmentStyle(s)}border-radius:${num(s.radius, 0, 100)}px">`;
    const linked =
      /^https:\/\//.test(s.link || "") || /^\/(?!\/)/.test(s.link || "")
        ? `<a href="${esc(s.link)}">${img}</a>`
        : img;
    return `<figure>${linked}${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`;
  }
  if (type === "core/media") {
    const m = ctx.media.find(
      (m) => m.id === s.mediaId && ["audio", "video"].includes(m.type),
    );
    const src =
      s.source === "url"
        ? /^https:\/\//.test(s.url || "")
          ? s.url
          : ""
        : m?.url;
    if (!src) return "";
    const kind =
      m?.type || (/\.(mp3|wav|ogg)(\?|$)/i.test(src) ? "audio" : "video");
    const poster = ctx.media.find(
      (m) => m.id === s.poster && m.type === "image",
    );
    return `<${kind} src="${esc(src)}" ${s.controls !== false ? "controls" : ""} ${s.autoplay ? "autoplay muted" : ""} ${s.loop ? "loop" : ""} ${poster && kind === "video" ? `poster="${esc(poster.url)}"` : ""} preload="metadata"></${kind}>`;
  }
  if (type === "core/custom-link")
    return renderMenuItem(
      { ...s, pageId: undefined },
      ctx,
      "",
      typographyAttributes(s),
    );
  if (type === "core/menu-item")
    return renderMenuItem(
      s,
      ctx,
      renderDynamicMarkup(s.childMarkup || "", ctx),
      typographyAttributes(s),
    );
  if (type === "core/menu") {
    const page = ctx.allContent.find((c) => c.id === settings.postsPageId),
      index =
        settings.routingVersion === 2
          ? settings.homePageId
            ? page && "/" + page.slug
            : "/"
          : settings.postRouting === "page" && page
            ? "/" + page.slug
            : "/";
    const fallback =
      (index !== "/" ? '<a href="/">Home</a>' : "") +
      (index
        ? '<a href="' + index + '">' + esc(page?.title || "Journal") + "</a>"
        : "") +
      ctx.allContent
        .filter(
          (p) =>
            p.kind === "page" &&
            (p.status === undefined || p.status === "published") &&
            p.id !== settings.postsPageId &&
            p.id !== settings.homePageId &&
            p.id !== settings.notFoundPageId,
        )
        .map((p) => '<a href="/' + esc(p.slug) + '">' + esc(p.title) + "</a>")
        .join("") +
      '<a href="/search">Search</a>';
    return renderMenu(
      s,
      ctx,
      fallback,
      renderDynamicMarkup(s.childMarkup || "", ctx),
    );
  }
  if (type === "core/search") {
    const mode = s.presentation === "inline" ? "inline" : "expand";
    const searchStyle = ["dark", "light-outline"].includes(s.searchStyle)
      ? s.searchStyle
      : "glass";
    const icon =
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"/><path d="m16 16 5 5"/></svg>';
    return (
      '<form class="theme-search theme-search-' +
      searchStyle +
      '" data-search-mode="' +
      mode +
      '" action="/search" method="get" role="search"><button class="theme-search-toggle" type="button" aria-label="' +
      esc(s.buttonLabel || "Open search") +
      '" aria-expanded="' +
      (mode === "inline") +
      '">' +
      icon +
      '</button><input type="search" name="q" value="' +
      esc(ctx.query || "") +
      '" placeholder="' +
      esc(s.placeholder || "Search…") +
      '" aria-label="Search content"><button class="theme-search-clear" type="button" aria-label="Clear search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></form>'
    );
  }
  if (type === "core/post-list") {
    const limit = num(s.limit || 6, 1, 50),
      page = num(ctx.page || 1, 1, 10000),
      unfiltered =
        ctx.kind === "search"
          ? ctx.allContent.filter((c) =>
              (c.title + " " + c.body)
                .toLowerCase()
                .includes((ctx.query || "").toLowerCase()),
            )
          : ctx.allContent.filter((c) => c.kind === "post");
    const list = unfiltered
      .filter(
        (c) => !s.portfolio || c.details?.panelData?.portfolioProject === true,
      )
      .filter((c) => !s.category || c.details?.categories?.includes(s.category))
      .sort((a, b) => {
        const av = s.orderBy === "title" ? a.title : a.publishAt;
        const bv = s.orderBy === "title" ? b.title : b.publishAt;
        return (
          (s.order === "ascending" ? 1 : -1) *
          String(av).localeCompare(String(bv))
        );
      });
    const listContext = {
      ...ctx,
      listPagination: {
        page,
        pages: Math.max(1, Math.ceil(list.length / limit)),
      },
    };
    const make = (type, settings = {}) => ({
      id: "blk_" + crypto.randomUUID(),
      type,
      settings,
    });
    const layout = Array.isArray(children)
      ? children
      : postListChildren(make, s, false);
    const entryLayout = listLayoutBranch(layout, false);
    const paginationLayout = listLayoutBranch(layout, true);
    const rows = entryLayout.length
      ? list
          .slice((page - 1) * limit, page * limit)
          .map((entry, index) => {
            const rendered = renderListLayout(
              entryLayout,
              {
                ...listContext,
                content: entry,
                imageSizes: `(max-width: 640px) 100vw, (max-width: 1024px) 50vw, ${Math.ceil(1280 / num(s.layout === "list" ? 1 : s.columns || 3, 1, 6))}px`,
              },
              index === 0
                ? ""
                : "item-" + String(entry.id || index).replace(/[^\w-]/g, ""),
            );
            const category =
              s.portfolio && entry.details?.panelData?.projectCategory
                ? '<span class="theme-project-category">' +
                  esc(entry.details.panelData.projectCategory) +
                  "</span>"
                : "";
            return `<article data-content-id="${esc(entry.id)}">${category}${rendered}</article>`;
          })
          .join("")
      : "";
    const empty = entryLayout.length
      ? "<p>No matching stories yet.</p>"
      : ctx.adsPreview || ctx.renderingContentCanvas
        ? "<p>Add blocks to design each result.</p>"
        : "";
    return (
      `<div class="theme-post-grid ${s.layout === "list" ? "theme-list" : ""}" style="display:grid;grid-template-columns:repeat(${num(s.layout === "list" ? 1 : s.columns || 3, 1, 6)}, minmax(0, 1fr));gap:24px">${rows || empty}</div>` +
      renderListLayout(paginationLayout, listContext, "pagination")
    );
  }
  if (type === "core/pagination") {
    if (!ctx.listPagination) return "";
    const { page, pages } = ctx.listPagination;
    const href = (p) =>
      esc(
        (ctx.path || "/") +
          "?" +
          new URLSearchParams({
            ...(ctx.kind === "search" ? { q: ctx.query || "" } : {}),
            page: String(p),
            ...(ctx.previewToken ? { themePreview: ctx.previewToken } : {}),
          }),
      );
    return pages > 1
      ? '<nav class="theme-pagination" style="justify-content:' +
          ({ left: "flex-start", right: "flex-end" }[s.align] || "center") +
          '">' +
          (s.style === "load-more"
            ? page < pages
              ? '<a href="' + href(page + 1) + '">Load more</a>'
              : ""
            : (page > 1
                ? '<a href="' + href(page - 1) + '">Previous</a>'
                : "") +
              (s.style === "numbers" || !s.style
                ? "<span>Page " + page + " of " + pages + "</span>"
                : "") +
              (page < pages
                ? '<a href="' + href(page + 1) + '">Next</a>'
                : "")) +
          "</nav>"
      : "";
  }
  return "";
}
/** Keep pagination branches outside the repeating result, preserving their layout ancestors. */
function listLayoutBranch(nodes, pagination) {
  return nodes
    .map((node) => {
      if (node.type === "core/pagination") return pagination ? node : null;
      if (node.type === "core/post-list") return pagination ? null : node;
      if (!node.children) return pagination ? null : node;
      const children = listLayoutBranch(node.children, pagination);
      if (!children.length && (pagination || node.children.length)) return null;
      return { ...node, children };
    })
    .filter(Boolean);
}
function renderListLayout(nodes, ctx, suffix) {
  const document = { ...ctx.themeDocument, _gen: ctx.contentCss };
  return renderDynamicMarkup(
    nodes
      .map((node) => compileBlock(instanceBlockTree(node, suffix), document))
      .join(""),
    ctx,
  );
}
function renderDynamicMarkup(html, ctx) {
  if ((ctx.dynamicDepth || 0) >= 24) return "";
  return html.replace(/{{block:([A-Za-z0-9+/=]+)}}/g, (_, payload) => {
    try {
      if (ctx.renderBudget && ctx.renderBudget.remaining-- <= 0) return "";
      const block = JSON.parse(decodeURIComponent(escape(atob(payload))));
      return dynamic(
        block.type,
        block.settings || {},
        { ...ctx, dynamicDepth: (ctx.dynamicDepth || 0) + 1 },
        block.children,
      );
    } catch {
      return "";
    }
  });
}
function typographyAttributes(settings) {
  let css = styleSettings(
    Object.fromEntries(
      [
        "color",
        "fontFamily",
        "fontSize",
        "lineHeight",
        "letterSpacing",
        "textIndent",
        "bold",
        "italic",
        "inlineCode",
        "underline",
        "strike",
        "align",
      ].map((key) => [key, settings[key]]),
    ),
  );
  // Explicitly disabled formatting must also override the theme's heading rules.
  if (settings.bold === false) css += "font-weight:400;";
  if (settings.italic === false) css += "font-style:normal;";
  if (
    (settings.underline === false && !settings.strike) ||
    (settings.strike === false && !settings.underline)
  )
    css += "text-decoration:none;";
  return css ? ' style="' + esc(css) + '"' : "";
}
function renderListExcerpt(excerpt, settings) {
  if (settings.showExcerpt === false || !String(excerpt || "").trim())
    return "";
  const words = String(excerpt).trim().split(/\s+/);
  const limit = Math.floor(num(settings.excerptLength ?? 0, 0, 100));
  const text =
    limit > 0 && words.length > limit
      ? words.slice(0, limit).join(" ") + "…"
      : words.join(" ");
  return (
    '<p class="theme-post-excerpt"' +
    typographyAttributes(settings) +
    ">" +
    esc(text) +
    "</p>"
  );
}
export const BASE_THEME_CSS =
  TABLE_BLOCK_CSS +
  MENU_CSS +
  SIDEBAR_BLOCK_CSS +
  PROTECTED_FILE_CSS +
  PROJECT_RELEASE_CSS +
  GALLERY_CSS +
  CODE_BLOCK_CSS +
  LIST_BLOCK_CSS +
  pluginBlocks.styles +
  ".theme-root{min-height:100vh}.theme-root *{box-sizing:border-box}.theme-root img,.theme-root video{max-width:100%;height:auto}.theme-root audio{width:100%}.theme-root figure{margin:20px 0}.theme-root figcaption{font-size:13px;color:#74846a}.theme-menu{display:flex;gap:24px;flex-wrap:wrap}.theme-post-grid article{background:#ffffff;padding:24px;border:1px solid #e0e6da;border-radius:12px}.theme-post-grid a{text-decoration:none}.theme-post-grid h2{line-height:1.4}.theme-root pre{white-space:pre-wrap;background:#eaf0e1;padding:20px}.theme-root input,.theme-root button{font:inherit;padding:10px;border:1px solid #becdb4;border-radius:6px}.theme-pagination{display:flex;gap:24px;justify-content:center;padding:24px}@media(min-width:1025px){.theme-hide-desktop{display:none!important}}@media(min-width:641px) and (max-width:1024px){.theme-hide-tablet{display:none!important}.theme-post-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media(max-width:640px){.theme-hide-mobile{display:none!important}.theme-columns,.theme-post-grid{grid-template-columns:1fr!important}}";
export const PICKER_THEME_CSS =
  "@keyframes cl-picker-fade{from{opacity:0}to{opacity:1}}@keyframes cl-picker-slide{from{transform:translateY(24px)}to{transform:translateY(0)}}@keyframes cl-picker-scale{from{transform:scale(.85)}to{transform:scale(1)}}@media(prefers-reduced-motion:reduce){.theme-root [data-block-id]{animation:none!important}}";
export const ADS_THEME_CSS =
  ".theme-root .cl-ad-preview{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:100px;border:1px dashed #8994a5;border-radius:8px;background:#8994a514;text-align:center;padding:16px}.theme-root .cl-ad-preview strong{font-size:13px}.theme-root .cl-ad-preview p{font-size:12px;margin:0}.theme-root .cl-ad-label{display:block;font:11px system-ui;text-align:center;color:#8994a5;padding:6px}.theme-root .cl-google-ad{width:100%;min-width:0}.theme-root .cl-google-ad ins{max-width:100%;margin:auto}";
export const SLIDER_THEME_CSS =
  ".theme-root .cl-swiper{position:relative;width:100%;overflow:hidden}.theme-root .cl-swiper .swiper-wrapper{display:flex;width:100%;height:100%;transition-property:transform}.theme-root .cl-swiper .swiper-slide{position:relative;flex-shrink:0;width:100%;height:100%;overflow:hidden}.theme-root .swiper-slide>.cl-slide-background{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}.theme-root .swiper-slide>.cl-slide-background>video,.theme-root .swiper-slide>.cl-slide-background>.gltf-viewer{display:block;width:100%;height:100%;max-width:none}.theme-root .swiper-slide>:not(.cl-slide-background){position:relative;z-index:1}.theme-root .cl-gltf-block{position:relative}.theme-root [data-block-id].cl-overlay-block{position:absolute!important;inset:0;z-index:40;pointer-events:none}.theme-root .cl-overlay-block>*{pointer-events:auto}.theme-root .cl-swiper .swiper-button-prev,.theme-root .cl-swiper .swiper-button-next{position:absolute;top:50%;z-index:50;transform:translateY(-50%);border:0;border-radius:50%;width:42px;height:42px;padding:0;background:#fff;color:#243e2f;box-shadow:0 2px 12px #0003;cursor:pointer}.theme-root .cl-swiper .swiper-button-prev{left:12px}.theme-root .cl-swiper .swiper-button-next{right:12px}.theme-root .cl-swiper .swiper-button-prev::after{content:'‹';font-size:32px;line-height:1}.theme-root .cl-swiper .swiper-button-next::after{content:'›';font-size:32px;line-height:1}.theme-root .cl-swiper .swiper-pagination{position:absolute;bottom:12px;left:0;right:0;z-index:50;display:flex;justify-content:center;gap:7px}.theme-root .cl-swiper .swiper-pagination-bullet{display:block;width:9px;height:9px;border:0;border-radius:50%;padding:0;background:#fff9;cursor:pointer}.theme-root .cl-swiper .swiper-pagination-bullet-active{background:#fff}";
export function renderTheme(d, ctx, override, options = {}) {
  const renderCtx = {
    ...ctx,
    themeDocument: d,
    contentCss: [],
    renderBudget: { remaining: 10000 },
  };
  const resolution = resolveTemplateForContent(
    d,
    ctx.kind,
    override ?? ctx.content?.templateId,
  );
  const root = resolution.template && d.templates[resolution.template.id];
  const part = options.part && d.parts[options.part];
  let html = part
    ? compileBlock(part, d)
    : root
      ? (d.compiled?.[resolution.template.id] ?? compileBlock(root, d, 0, true))
      : "<main>" +
        token("core/title", { level: "h1" }) +
        token(
          ctx.kind === "post-index" || ctx.kind === "search"
            ? "core/post-list"
            : "core/post-content",
          {},
          ctx.kind === "post-index" || ctx.kind === "search"
            ? postListChildren((type, settings = {}) => ({
                id: "blk_" + crypto.randomUUID(),
                type,
                settings,
              }))
            : undefined,
        ) +
        "</main>";
  const tokens = {
    year: String(new Date().getUTCFullYear()),
    "content.title": ctx.content?.title || "",
    "content.excerpt": ctx.content?.excerpt || "",
    "site.title": ctx.settings.title,
    "site.tagline": ctx.settings.tagline,
  };
  tokens["content.title"] =
    ctx.content?.title ||
    (ctx.kind === "404"
      ? "Page not found"
      : ctx.kind === "search"
        ? "Search"
        : ctx.settings.tagline);
  html = renderDynamicMarkup(html, renderCtx);
  html = html.replace(/{{([\w.]+)}}/g, (_, key) => esc(tokens[key] ?? ""));
  if (ctx.previewToken) {
    // Keep review navigation inside the same signed revision; never attach tokens to external destinations.
    html = html.replace(/href="(\/(?!\/)[^"]*)"/g, (full, raw) => {
      const path = raw.replaceAll("&amp;", "&");
      if (path.startsWith("/api/") || path.startsWith("/admin")) return full;
      const url = new URL(path, "https://preview.invalid");
      url.searchParams.set("themePreview", ctx.previewToken);
      return 'href="' + esc(url.pathname + url.search + url.hash) + '"';
    });
    html = html.replace(
      /<form\b[^>]*>/g,
      (form) =>
        form +
        '<input type="hidden" name="themePreview" value="' +
        esc(ctx.previewToken) +
        '">',
    );
  }
  // Resolve archive-owned assets at render time, so cloned/exported themes retain independent ownership.
  html = html.replace(/(src|poster)="([^"]+)"/g, (full, attr, url) => {
    const path = url
      .replace(/^\/api\/themes\/[^/]+\/assets\//, "")
      .split("?")[0];
    return d.assets?.[path]
      ? attr +
          '="/api/themes/' +
          esc(d.manifest.id) +
          "/assets/" +
          esc(path) +
          (ctx.previewToken
            ? "?themePreview=" + encodeURIComponent(ctx.previewToken)
            : "") +
          '"'
      : full;
  });
  const bodySettings = part ? {} : root?.settings || {};
  return {
    html: sanitizeTemplate(html, [], "render", true),
    loading: resolveThemeLoading(d.manifest.loading, bodySettings),
    body: {
      blockId: part ? "" : root?.id || "",
      className: String(bodySettings.classes || "")
        .split(/\s+/)
        .filter((name) => /^[a-zA-Z][\w-]*$/.test(name))
        .join(" "),
      style: styleSettings(bodySettings),
      themeId: d.manifest.id,
      templateId: resolution.template?.id || "core-fallback",
    },
    css:
      BASE_THEME_CSS +
      SEARCH_THEME_CSS +
      ADS_THEME_CSS +
      PICKER_THEME_CSS +
      SLIDER_THEME_CSS +
      (d.generatedCss || "") +
      renderCtx.contentCss.join("") +
      d.css,
    templateId: resolution.template?.id || "core-fallback",
    warning: resolution.warning,
  };
}

/** Editor canvas for one entry. It deliberately omits template and shared-part blocks. */
export function renderContentCanvas(d, ctx, rootId) {
  const entryId = ctx.content?.id;
  const kind =
    ctx.kind === "page" && entryId
      ? entryId === ctx.settings?.postsPageId
        ? "post-index"
        : entryId === ctx.settings?.notFoundPageId
          ? "404"
          : entryId === ctx.settings?.homePageId
            ? "home"
            : ctx.kind
      : ctx.kind;
  const resolution = resolveTemplateForContent(
    d,
    kind,
    ctx.content?.templateId,
  );
  const bodySettings = d.templates[resolution.template?.id]?.settings || {};
  const contentCss = [];
  const renderCtx = {
    ...ctx,
    themeDocument: d,
    contentCss,
    renderingContentCanvas: true,
    renderBudget: { remaining: 10000 },
  };
  const id = /^blk_[\w-]{8,80}$/.test(rootId || "")
    ? rootId
    : "blk_content-main";
  const settings = ctx.content?.details?.contentMain || {};
  if (settings.minHeightEnabled) contentCss.push(minHeightCss(id, settings));
  const content = dynamic("core/post-content", {}, renderCtx);
  return {
    html: sanitizeTemplate(
      `<main class="theme-block content-main" data-block-id="${esc(id)}" style="${styleSettings(settings)}">${content}</main>`,
      [],
      "render",
      true,
    ),
    body: {
      blockId: "",
      className: String(bodySettings.classes || "")
        .split(/\s+/)
        .filter((name) => /^[a-zA-Z][\w-]*$/.test(name))
        .join(" "),
      style: styleSettings({
        background: bodySettings.background,
        backgroundGradient: bodySettings.backgroundGradient,
      }),
      themeId: d.manifest.id,
      templateId: resolution.template?.id || "content-canvas",
    },
    css:
      BASE_THEME_CSS +
      SEARCH_THEME_CSS +
      ADS_THEME_CSS +
      ".content-main{min-height:120px}" +
      PICKER_THEME_CSS +
      SLIDER_THEME_CSS +
      (d.generatedCss || "") +
      contentCss.join("") +
      d.css,
  };
}

const SEARCH_THEME_CSS = `
.theme-root .theme-search{display:flex;align-items:center;gap:0;width:44px;max-width:100%;min-height:44px;margin:0;border:1px solid #ffffff30;border-radius:999px;background:linear-gradient(135deg,#ffffff14,#ffffff05);backdrop-filter:blur(24px) saturate(130%);box-shadow:inset 0 1px 0 #ffffff14,0 8px 24px #0002;color:inherit;overflow:hidden;transition:width .28s cubic-bezier(.2,.8,.2,1),background .2s}
.theme-root .theme-search button{display:flex;align-items:center;justify-content:center;width:42px;height:42px;min-width:42px;padding:0;border:0;border-radius:999px;background:transparent;color:inherit;cursor:pointer}
.theme-root .theme-search button:hover{background:#ffffff14}
.theme-root .theme-search input{width:0;min-width:0;flex:0;opacity:0;padding:0;border:0;outline:none;background:transparent;color:inherit;font:inherit;font-size:14px;transition:opacity .18s}
.theme-root .theme-search input::placeholder{color:inherit;opacity:.65}
.theme-root .theme-search input::-webkit-search-cancel-button{-webkit-appearance:none;display:none}
.theme-root .theme-search .theme-search-clear{width:28px;min-width:28px;height:28px;order:2;visibility:hidden;pointer-events:none}
.theme-root .theme-search:has(input:not(:placeholder-shown)) .theme-search-clear{visibility:visible;pointer-events:auto}
.theme-root .theme-search[data-search-open],.theme-root .theme-search:has(input:focus){width:240px}
.theme-root .theme-search[data-search-mode=inline],.theme-root .theme-search[data-search-mode=inline]:has(input:focus),.theme-root .theme-search[data-search-mode=inline][data-search-open]{width:100%}
.theme-root .theme-search[data-search-open] input,.theme-root .theme-search:has(input:focus) input,.theme-root .theme-search[data-search-mode=inline] input{width:100%;flex:1;opacity:1;padding:0 8px}
@media(max-width:768px){.theme-root .theme-menu-items .theme-search{width:100%}.theme-root .theme-menu-items .theme-search input{width:100%;flex:1;opacity:1;padding:0 8px}}
@media(max-width:1024px){.theme-root .theme-menu-breakpoint-1024 .theme-search input{flex:1}}
.theme-root .theme-search-dark{background:#4b4b4b;color:#fff;border-color:#4b4b4b;backdrop-filter:none;box-shadow:none}
.theme-root .theme-search-light-outline{background:#fff;color:#4b4b4b;border:2px solid #4b4b4b;backdrop-filter:none;box-shadow:none}
.theme-root .theme-search-dark .theme-search-toggle,.theme-root .theme-search-light-outline .theme-search-toggle{order:3}
.theme-root .theme-search-dark input,.theme-root .theme-search-light-outline input{order:1}
.theme-root .theme-search-dark[data-search-mode=inline],.theme-root .theme-search-light-outline[data-search-mode=inline]{min-height:52px;padding-left:16px;padding-right:6px}
.theme-root .theme-search-dark input::placeholder,.theme-root .theme-search-light-outline input::placeholder{opacity:1}
@media(prefers-reduced-motion:reduce){.theme-root .theme-search,.theme-root .theme-search input{transition:none}}
`;

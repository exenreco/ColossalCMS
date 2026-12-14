// @ts-ignore Shared with Node's native TypeScript loader.
import { renderIcon } from "./icon-catalog.ts";

export const RELEASE_PLATFORMS = [
  { id: "android", field: "androidUrl", label: "Android", icon: "android" },
  { id: "ios", field: "iosUrl", label: "iOS", icon: "ios" },
  { id: "windows", field: "windowsUrl", label: "Windows", icon: "windows" },
  { id: "linux", field: "linuxUrl", label: "Linux", icon: "linux" },
  {
    id: "macos-apple-silicon",
    field: "macAppleSiliconUrl",
    label: "macOS · Apple Silicon",
    icon: "ios",
  },
  {
    id: "macos-intel",
    field: "macIntelUrl",
    label: "macOS · Intel",
    icon: "ios",
  },
  {
    id: "macos-universal",
    field: "macUniversalUrl",
    label: "macOS · Universal",
    icon: "ios",
  },
] as const;
export interface ReleaseOption {
  id: string;
  label: string;
  icon: string;
  href: string;
}
export interface ReleaseSystem {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  architecture?: string;
}
const validColor = (value: unknown): value is string =>
  typeof value === "string" &&
  /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value);

export function releaseHref(value: unknown): string {
  if (typeof value !== "string") return "";
  const href = value.trim();
  if (!href || href.length > 2048 || /[\s\\\u0000-\u001f\u007f]/.test(href))
    return "";
  if (/^\/(?!\/)/.test(href)) return href;
  try {
    const url = new URL(href);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? href
      : "";
  } catch {
    return "";
  }
}
export function releaseOptions(
  settings: Record<string, unknown>,
): ReleaseOption[] {
  return RELEASE_PLATFORMS.flatMap((platform) => {
    const href = releaseHref(settings[platform.field]);
    return href ? [{ ...platform, href }] : [];
  });
}
export function releaseSettingsError(
  settings: Record<string, unknown>,
): string {
  for (const platform of RELEASE_PLATFORMS)
    if (settings[platform.field] && !releaseHref(settings[platform.field]))
      return `Enter a valid ${platform.label} download link (HTTP, HTTPS or a site-relative path).`;
  for (const field of ["appName", "releaseVersion", "buttonLabel"])
    if (
      settings[field] !== undefined &&
      (typeof settings[field] !== "string" ||
        String(settings[field]).length > 160)
    )
      return "Release labels must be text of at most 160 characters.";
  if (
    settings.autoDetect !== undefined &&
    typeof settings.autoDetect !== "boolean"
  )
    return "Automatic system detection must be on or off.";
  if (settings.newTab !== undefined && typeof settings.newTab !== "boolean")
    return "Open links in new tab must be on or off.";
  if (settings.buttonBackground && !validColor(settings.buttonBackground))
    return "Choose a valid button background color.";
  return "";
}
/** UA strings identify the OS, never reliably the physical Mac processor. */
export function detectReleasePlatform(info: ReleaseSystem): string {
  const ua = info.userAgent || "",
    platform = info.platform || "";
  if (/android/i.test(ua + platform)) return "android";
  if (
    /iphone|ipad|ipod/i.test(ua + platform) ||
    (/mac/i.test(platform) && (info.maxTouchPoints || 0) > 1)
  )
    return "ios";
  if (/windows|win32|win64/i.test(ua + platform)) return "windows";
  if (/mac/i.test(ua + platform)) {
    if (/^(arm|arm64|aarch64)$/i.test(info.architecture || ""))
      return "macos-apple-silicon";
    if (/^(x86|x86_64|x64)$/i.test(info.architecture || ""))
      return "macos-intel";
    return "macos";
  }
  if (/cros/i.test(ua + platform)) return "unknown";
  if (/linux/i.test(ua + platform)) return "linux";
  return "unknown";
}
export function chooseRelease(
  system: string,
  options: ReleaseOption[],
): string {
  if (options.some((option) => option.id === system)) return system;
  return system.startsWith("macos") &&
    options.some((option) => option.id === "macos-universal")
    ? "macos-universal"
    : "";
}
const escape = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function renderProjectRelease(
  settings: Record<string, unknown>,
  context: Record<string, unknown>,
): string {
  const options = releaseOptions(settings);
  const preview = !!(
    context.renderingContentCanvas ||
    context.previewToken ||
    context.adsPreview
  );
  const label = String(settings.buttonLabel || "Download").slice(0, 160);
  const background = validColor(settings.buttonBackground)
    ? settings.buttonBackground
    : "#56df95";
  const buttonStyle = `background-color:${background};border-color:${background};${validColor(settings.color) ? `color:${settings.color};` : ""}`;
  const linkAttributes = `target="${settings.newTab === true ? "_blank" : "_self"}" rel="noopener noreferrer"`;
  const icon = (name: string) => renderIcon({ iconName: name, iconSize: 20 });
  return `<div class="cl-project-release" data-release-auto="${settings.autoDetect !== false}" data-release-preview="${preview}" data-release-label="${escape(label)}">
    ${settings.appName ? `<strong class="cl-release-name">${escape(settings.appName)}</strong>` : ""}
    ${settings.releaseVersion ? `<span class="cl-release-version">Version ${escape(settings.releaseVersion)}</span>` : ""}
    <div class="cl-release-actions"><a class="cl-release-download" role="button" aria-disabled="true" style="${buttonStyle}" ${linkAttributes}>${icon("download")}<span>${escape(label)} · Choose a version</span></a>
    ${options.length ? `<details class="cl-release-picker"><summary>Choose version ${icon("chevron-down")}</summary><div class="cl-release-versions">${options.map((option) => `<a href="${preview ? "#" : escape(option.href)}" ${linkAttributes} data-release-href="${escape(option.href)}" data-release-platform="${option.id}">${icon(option.icon)}<span>${option.label}</span></a>`).join("")}</div></details>` : ""}</div>
    <span class="cl-release-status" role="status" aria-live="polite">${options.length ? "Choose a version for your system." : preview ? "Add platform download links in the Inspector." : "Downloads are not available yet."}</span>
  </div>`;
}
export const PROJECT_RELEASE_CSS = `
.theme-root .cl-project-release{display:flex;flex-direction:column;gap:8px;max-width:100%;color:inherit}
.theme-root .cl-release-name{font-size:1.15em}.theme-root .cl-release-version,.theme-root .cl-release-status{font-size:.85em;opacity:.75;line-height:1.5}
.theme-root .cl-release-actions{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}
.theme-root .cl-release-download,.theme-root .cl-release-picker summary{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:10px 16px;border:1px solid #8899aa60;border-radius:10px;background:#8899aa18;color:inherit;font:inherit;text-decoration:none;cursor:pointer;box-sizing:border-box}
.theme-root .cl-release-download{background:#56df95;color:#07150d;border-color:#56df95;font-weight:600}
.theme-root .cl-release-download[aria-disabled=true]{opacity:.6;cursor:default}
.theme-root .cl-project-release svg{flex-shrink:0;vertical-align:middle}
.theme-root .cl-release-picker{position:relative;max-width:100%}.theme-root .cl-release-picker summary{list-style:none;user-select:none}.theme-root .cl-release-picker summary::-webkit-details-marker{display:none}
.theme-root .cl-release-versions{position:absolute;top:calc(100% + 6px);right:0;min-width:250px;max-width:calc(100vw - 32px);z-index:50;display:grid;padding:6px;border:1px solid #8899aa60;border-radius:12px;background:#17191bf5;color:#f1f2f4;box-shadow:0 12px 32px #0004;backdrop-filter:blur(18px)}
.theme-root .cl-release-versions a{display:flex;align-items:center;gap:10px;padding:10px 12px;color:inherit;text-decoration:none;border-radius:7px;font-size:14px;cursor:pointer}
.theme-root .cl-release-versions a:hover,.theme-root .cl-release-versions a[aria-current=true]{background:#8899aa30}
.theme-root .cl-release-download:focus-visible,.theme-root .cl-release-picker summary:focus-visible,.theme-root .cl-release-versions a:focus-visible{outline:2px solid #56df95;outline-offset:3px}
@media(max-width:480px){.theme-root .cl-release-download{width:100%}.theme-root .cl-release-picker{width:100%}.theme-root .cl-release-versions{left:0;right:auto;min-width:100%;box-sizing:border-box}}
`;

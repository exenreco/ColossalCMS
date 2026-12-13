import {
  chooseRelease,
  detectReleasePlatform,
  releaseHref,
  RELEASE_PLATFORMS,
} from "./project-release";
import type { ReleaseOption, ReleaseSystem } from "./project-release";

interface ReleaseNavigator extends ReleaseSystem {
  userAgentData?: {
    platform?: string;
    getHighEntropyValues?: (
      hints: string[],
    ) => Promise<{ architecture?: string; platform?: string }>;
  };
}
interface ReleaseState {
  signature: string;
  manual: string;
  system: string;
}
const states = new WeakMap<HTMLElement, ReleaseState>();
const listening = new WeakSet<Document>();
const systems = new WeakMap<Document, Promise<string>>();

function optionsFor(host: HTMLElement): ReleaseOption[] {
  return Array.from(
    host.querySelectorAll<HTMLAnchorElement>("[data-release-platform]"),
  ).flatMap((anchor) => {
    const platform = RELEASE_PLATFORMS.find(
      (item) => item.id === anchor.dataset["releasePlatform"],
    );
    const href = releaseHref(anchor.dataset["releaseHref"]);
    return platform && href ? [{ ...platform, href }] : [];
  });
}
function showSelection(host: HTMLElement, state: ReleaseState) {
  const options = optionsFor(host);
  const id =
    state.manual ||
    (host.dataset["releaseAuto"] !== "false"
      ? chooseRelease(state.system, options)
      : "");
  const selected = options.find((option) => option.id === id);
  const button = host.querySelector<HTMLAnchorElement>(".cl-release-download");
  const status = host.querySelector<HTMLElement>(".cl-release-status");
  if (!button || !status) return;
  const label = host.dataset["releaseLabel"] || "Download";
  button.querySelector("span")!.textContent =
    `${label} · ${selected?.label || "Choose a version"}`;
  // Copy only a known bundled icon from the chosen option; URLs and markup never become HTML.
  const optionElement = Array.from(
    host.querySelectorAll<HTMLElement>("[data-release-platform]"),
  ).find((element) => element.dataset["releasePlatform"] === selected?.id);
  const svg = optionElement?.querySelector("svg");
  if (svg) button.querySelector("svg")?.replaceWith(svg.cloneNode(true));
  const enabled = !!selected && host.dataset["releasePreview"] !== "true";
  button.setAttribute("aria-disabled", String(!enabled));
  if (enabled) button.setAttribute("href", selected.href);
  else button.removeAttribute("href");
  for (const option of Array.from(
    host.querySelectorAll<HTMLElement>("[data-release-platform]"),
  )) {
    if (option.dataset["releasePlatform"] === selected?.id)
      option.setAttribute("aria-current", "true");
    else option.removeAttribute("aria-current");
  }
  status.textContent = !options.length
    ? host.dataset["releasePreview"] === "true"
      ? "Add platform download links in the Inspector."
      : "Downloads are not available yet."
    : selected
      ? `${selected.label}${state.manual ? " selected" : " detected"}. You can choose another version.`
      : state.system === "macos"
        ? "Choose Apple Silicon or Intel, or a universal Mac build."
        : state.system !== "unknown" && host.dataset["releaseAuto"] !== "false"
          ? "No download for the detected system. Choose another version."
          : "Choose a version for your system.";
}
function detectedSystem(doc: Document): Promise<string> {
  const cached = systems.get(doc);
  if (cached) return cached;
  const navigator = doc.defaultView?.navigator as ReleaseNavigator | undefined;
  const info: ReleaseSystem = {
    userAgent: navigator?.userAgent,
    platform: navigator?.userAgentData?.platform || navigator?.platform,
    maxTouchPoints: navigator?.maxTouchPoints,
  };
  const basic = detectReleasePlatform(info);
  const result =
    basic === "macos" && navigator?.userAgentData?.getHighEntropyValues
      ? Promise.race([
          Promise.resolve()
            .then(() =>
              navigator.userAgentData!.getHighEntropyValues!(["architecture"]),
            )
            .then((hints) =>
              detectReleasePlatform({
                ...info,
                architecture: hints.architecture,
              }),
            )
            .catch(() => basic),
          new Promise<string>((resolve) =>
            setTimeout(() => resolve(basic), 1000),
          ),
        ])
      : Promise.resolve(basic);
  systems.set(doc, result);
  return result;
}
/** Host-side hydration also works in script-free editor canvases. No tracking or network request. */
export function hydrateProjectReleases(doc: Document) {
  if (!listening.has(doc)) {
    listening.add(doc);
    doc.addEventListener(
      "click",
      (event) => {
        const target = event.target as Element | null;
        const host = target?.closest<HTMLElement>(".cl-project-release");
        if (!host) return;
        const option = target?.closest<HTMLElement>("[data-release-platform]");
        const state = states.get(host);
        if (option && state) {
          event.preventDefault();
          state.manual = option.dataset["releasePlatform"] || "";
          showSelection(host, state);
          host
            .querySelector<HTMLDetailsElement>("details")
            ?.removeAttribute("open");
          host.querySelector<HTMLElement>("summary")?.focus();
        }
        if (target?.closest('[aria-disabled="true"]')) event.preventDefault();
      },
      true,
    );
    doc.addEventListener("keydown", (event) => {
      const target = event.target as Element | null;
      if (event.key !== "Escape" || !target?.closest(".cl-project-release"))
        return;
      const details = target
        .closest(".cl-project-release")
        ?.querySelector<HTMLDetailsElement>("details");
      if (details?.open) {
        event.preventDefault();
        event.stopPropagation();
        details.open = false;
        details.querySelector("summary")?.focus();
      }
    });
  }
  for (const host of Array.from(
    doc.querySelectorAll<HTMLElement>(".cl-project-release"),
  )) {
    const signature = JSON.stringify([
      optionsFor(host),
      host.dataset["releaseAuto"],
      host.dataset["releasePreview"],
      host.dataset["releaseLabel"],
    ]);
    const previous = states.get(host);
    const state = previous || { signature: "", manual: "", system: "unknown" };
    if (previous?.signature === signature) continue;
    state.signature = signature;
    if (!optionsFor(host).some((option) => option.id === state.manual))
      state.manual = "";
    states.set(host, state);
    showSelection(host, state);
    if (host.dataset["releaseAuto"] !== "false")
      void detectedSystem(doc).then((system) => {
        if (states.get(host) !== state || state.signature !== signature) return;
        state.system = system;
        showSelection(host, state);
      });
  }
}

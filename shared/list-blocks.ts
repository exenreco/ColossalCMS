import type { BlockNode } from "./theme-models";

export function listPlacementError(parent: string | undefined, child: string) {
  if (parent === "core/list" && child !== "core/list-item")
    return "List blocks accept List Item blocks only.";
  if (child === "core/list-item" && parent !== "core/list")
    return "A List Item must be inside a List block.";
  return "";
}
export function listDefaultChildren(
  type: string,
  make: (type: string) => BlockNode,
): BlockNode[] | undefined {
  if (type === "core/list") return [make("core/list-item")];
  if (type === "core/list-item") return [make("core/paragraph")];
  return undefined;
}
export function listFieldVisible(
  type: string | undefined,
  settings: Record<string, any>,
  key: string,
) {
  if (type !== "core/list") return true;
  const ordered = settings["listType"] === "ordered";
  if (["start", "reversed", "orderedStyle"].includes(key)) return ordered;
  if (key === "unorderedStyle") return !ordered;
  return true;
}
export function renderList(settings: Record<string, any>, children: string) {
  const ordered = settings["listType"] === "ordered",
    tag = ordered ? "ol" : "ul";
  const choices = ordered
    ? [
        "decimal",
        "lower-alpha",
        "upper-alpha",
        "lower-roman",
        "upper-roman",
        "none",
      ]
    : ["disc", "circle", "square", "none"];
  const selected = settings[ordered ? "orderedStyle" : "unorderedStyle"];
  const style = choices.includes(selected) ? selected : choices[0];
  const start = Number.isFinite(Number(settings["start"]))
    ? Math.round(Math.min(1000000, Math.max(0, Number(settings["start"]))))
    : 0;
  return `<${tag} class="cl-native-list"${ordered && start ? ` start="${start}"` : ""}${ordered && settings["reversed"] === true ? " reversed" : ""} style="list-style-type:${style}">${children}</${tag}>`;
}
export const LIST_BLOCK_CSS = `
.theme-root .cl-native-list{margin:0;padding:0 0 0 1.6em;list-style-position:outside}
.theme-root .cl-native-list>.cl-list-item{display:list-item;min-width:0}
.theme-root .cl-native-list>.cl-list-item+.cl-list-item{margin-top:10px}
.theme-root .cl-list-item>.theme-block>p{margin:0}
.theme-root .cl-list-item>.theme-block+.theme-block{margin-top:8px}
`;

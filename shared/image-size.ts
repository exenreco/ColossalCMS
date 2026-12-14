/** Image and Featured Image share the same aspect-ratio and fit rules. */
export function imageAspectStyle(settings: Record<string, any>) {
  const ratio = ["16/9", "4/3", "1/1", "3/4"].includes(settings["aspectRatio"])
    ? settings["aspectRatio"]
    : "";
  const fit = settings["objectFit"] === "contain" ? "contain" : "cover";
  return `${ratio ? `aspect-ratio:${ratio};` : ""}object-fit:${fit};`;
}
/** Align the image itself, including when a gallery makes images block elements. */
export function imageAlignmentStyle(settings: Record<string, any>) {
  const left = settings["align"] === "left" ? "0px" : "auto";
  const right = settings["align"] === "right" ? "0px" : "auto";
  return `display:block;margin:0px ${right} 0px ${left};`;
}
/** Custom image dimensions are pixels; zero keeps that axis automatic. */
export function customImageDimensions(settings: Record<string, any>) {
  const dimension = (value: unknown) => {
    const number = Number(value);
    return Number.isFinite(number)
      ? Math.round(Math.max(0, Math.min(4096, number)))
      : 0;
  };
  return settings["size"] === "custom"
    ? {
        width: dimension(settings["customWidth"]),
        height: dimension(settings["customHeight"]),
      }
    : { width: 0, height: 0 };
}
export function imageSizeFieldVisible(
  type: string | undefined,
  settings: Record<string, any>,
  key: string,
) {
  return (
    type !== "core/image" ||
    !["customWidth", "customHeight"].includes(key) ||
    settings["size"] === "custom"
  );
}

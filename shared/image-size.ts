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

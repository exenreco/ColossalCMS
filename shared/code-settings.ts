export const CODE_LANGUAGES = [
  "plaintext",
  "javascript",
  "typescript",
  "html",
  "css",
  "json",
  "python",
  "bash",
  "sql",
  "yaml",
  "markdown",
  "java",
  "csharp",
  "php",
  "go",
  "rust",
];
export const MAX_CODE_LENGTH = 20000;
export function codeSettingsError(settings: Record<string, unknown>): string {
  if (
    settings.code !== undefined &&
    (typeof settings.code !== "string" ||
      settings.code.length > MAX_CODE_LENGTH)
  )
    return "Code must be text with no more than 20,000 characters.";
  if (
    settings.language !== undefined &&
    !CODE_LANGUAGES.includes(String(settings.language))
  )
    return "Choose a supported code language.";
  if (
    settings.filename !== undefined &&
    (typeof settings.filename !== "string" || settings.filename.length > 160)
  )
    return "File label must be text of at most 160 characters.";
  for (const key of ["showCopy", "wrapCode"])
    if (settings[key] !== undefined && typeof settings[key] !== "boolean")
      return "Code display options must be on or off.";
  return "";
}

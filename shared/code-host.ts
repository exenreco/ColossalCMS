const hydrated = new WeakSet<Document>();
const timers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>();

async function copyText(doc: Document, value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* Try the local selection fallback when Clipboard API access is denied. */
  }
  const input = doc.createElement("textarea");
  input.value = value;
  input.readOnly = true;
  input.setAttribute("data-code-clipboard", "true");
  input.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
  doc.body.append(input);
  try {
    input.focus();
    input.select();
    input.setSelectionRange(0, value.length);
    return doc.execCommand?.("copy") === true;
  } catch {
    return false;
  } finally {
    input.remove();
  }
}
/** Copy the rendered code's text only; syntax markup and UI labels never enter the clipboard. */
export function hydrateCodeBlocks(doc: Document) {
  if (hydrated.has(doc)) return;
  hydrated.add(doc);
  doc.addEventListener(
    "click",
    async (event) => {
      const button = (
        event.target as Element | null
      )?.closest<HTMLButtonElement>("button[data-code-copy]");
      const host = button?.closest(".cl-code-block");
      const code = host?.querySelector("code.cl-code-source");
      if (!button || !code || button.disabled) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const previous = doc.activeElement as HTMLElement | null;
      const timer = timers.get(button);
      if (timer) clearTimeout(timer);
      button.disabled = true;
      const success = await copyText(doc, code.textContent || "");
      button.disabled = false;
      const label = button.querySelector("span");
      if (label) label.textContent = success ? "Copied!" : "Copy failed";
      button.title = success
        ? "Copied to clipboard"
        : "Select the code and copy it manually.";
      const status = host?.querySelector(".cl-code-status");
      if (status)
        status.textContent = success
          ? "Code copied to clipboard."
          : "Could not copy. Select the code and copy it manually.";
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      timers.set(
        button,
        setTimeout(() => {
          if (!button.isConnected) return;
          if (label) label.textContent = "Copy";
          button.title = "Copy code";
        }, 2500),
      );
    },
    true,
  );
}

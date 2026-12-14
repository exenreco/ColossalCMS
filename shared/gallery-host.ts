import { iconDrawing } from "./icon-catalog";

const hydrated = new WeakSet<Document>();
const openDialogs = new WeakMap<Document, HTMLDialogElement>();

function openGallery(
  doc: Document,
  gallery: HTMLElement,
  trigger: HTMLImageElement,
) {
  const images = Array.from(
    gallery.querySelectorAll<HTMLImageElement>("img[src]"),
  ).filter((image) => image.closest(".cl-gallery") === gallery);
  let index = images.indexOf(trigger);
  if (index < 0) return;
  openDialogs.get(doc)?.close();
  const dialog = doc.createElement("dialog");
  dialog.className = "cl-gallery-dialog";
  dialog.setAttribute("aria-label", "Image gallery");
  const viewer = doc.createElement("div");
  viewer.className = "cl-gallery-viewer";
  const figure = doc.createElement("figure");
  figure.className = "cl-gallery-figure";
  const image = doc.createElement("img");
  image.className = "cl-gallery-full-image";
  image.decoding = "async";
  const caption = doc.createElement("figcaption");
  caption.className = "cl-gallery-description";
  caption.setAttribute("aria-live", "polite");
  caption.setAttribute("role", "status");
  const button = (label: string, icon: string) => {
    const result = doc.createElement("button");
    result.type = "button";
    result.setAttribute("aria-label", label);
    result.title = label;
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const drawing of iconDrawing(icon)) {
      const path = doc.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", drawing);
      svg.append(path);
    }
    result.append(svg);
    return result;
  };
  const previous = button("Previous image", "arrow-left"),
    next = button("Next image", "arrow-right"),
    close = button("Close image viewer", "close");
  close.className = "cl-gallery-close";
  close.autofocus = true;
  previous.disabled = next.disabled = images.length < 2;
  const show = (offset: number) => {
    index = (index + offset + images.length) % images.length;
    const selected = images[index];
    image.alt = selected.alt;
    image.src = selected.src;
    const text =
      selected
        .closest("figure")
        ?.querySelector("figcaption")
        ?.textContent?.trim() || selected.alt;
    caption.textContent = `${index + 1} / ${images.length}${text ? " · " + text : ""}`;
  };
  image.addEventListener("error", () => {
    caption.textContent = `${index + 1} / ${images.length} · Image could not be loaded. You can choose another image.`;
  });
  previous.addEventListener("click", () => show(-1));
  next.addEventListener("click", () => show(1));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  const overflow = doc.body.style.getPropertyValue("overflow"),
    priority = doc.body.style.getPropertyPriority("overflow");
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      openDialogs.delete(doc);
      if (overflow) doc.body.style.setProperty("overflow", overflow, priority);
      else doc.body.style.removeProperty("overflow");
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  figure.append(image, caption);
  viewer.append(previous, figure, next);
  dialog.append(close, viewer);
  doc.body.append(dialog);
  show(0);
  dialog.showModal();
  openDialogs.set(doc, dialog);
  doc.body.style.overflow = "hidden";
}

/** Progressive enhancement: native Image blocks remain editable in script-free canvases. */
export function hydrateGalleries(doc: Document) {
  for (const gallery of Array.from(
    doc.querySelectorAll<HTMLElement>(".cl-gallery"),
  )) {
    const enabled =
      gallery.dataset["galleryLightbox"] !== "false" &&
      gallery.dataset["galleryPreview"] !== "true";
    for (const image of Array.from(
      gallery.querySelectorAll<HTMLImageElement>("img[src]"),
    )) {
      if (enabled) {
        image.setAttribute("data-gallery-trigger", "true");
        image.tabIndex = 0;
        image.setAttribute("role", "button");
        image.setAttribute(
          "aria-label",
          `Enlarge image${image.alt ? ": " + image.alt : ""}`,
        );
        image.setAttribute("aria-haspopup", "dialog");
      } else if (image.hasAttribute("data-gallery-trigger")) {
        for (const attribute of [
          "data-gallery-trigger",
          "tabindex",
          "role",
          "aria-label",
          "aria-haspopup",
        ])
          image.removeAttribute(attribute);
      }
    }
  }
  if (hydrated.has(doc)) return;
  hydrated.add(doc);
  const activate = (event: MouseEvent | KeyboardEvent) => {
    if (
      event.type === "keydown" &&
      !["Enter", " "].includes((event as KeyboardEvent).key)
    )
      return;
    const image = (event.target as Element | null)?.closest<HTMLImageElement>(
      "img[data-gallery-trigger]",
    );
    const gallery = image?.closest<HTMLElement>(".cl-gallery");
    if (
      !image ||
      !gallery ||
      gallery.dataset["galleryPreview"] === "true" ||
      gallery.dataset["galleryLightbox"] === "false"
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    openGallery(doc, gallery, image);
  };
  doc.addEventListener("click", activate, true);
  doc.addEventListener("keydown", activate, true);
}

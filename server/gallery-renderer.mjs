export function renderGallery(settings, children, context) {
  const number = (value, fallback, min, max) =>
    Number.isFinite(Number(value))
      ? Math.min(max, Math.max(min, Number(value)))
      : fallback;
  const columns = Math.round(number(settings.columns ?? 3, 3, 1, 6));
  const gap = number(settings.galleryGap ?? 16, 16, 0, 64);
  const ratio = ["square", "landscape", "wide"].includes(
    settings.thumbnailRatio,
  )
    ? settings.thumbnailRatio
    : "original";
  const preview = !!(
    context.renderingContentCanvas ||
    context.previewToken ||
    context.adsPreview
  );
  return `<div class="cl-gallery cl-gallery-${ratio}" data-gallery-columns="${columns}" data-gallery-lightbox="${settings.lightbox !== false}" data-gallery-captions="${settings.showCaptions !== false}" data-gallery-preview="${preview}" style="display:grid;grid-template-columns:repeat(${columns}, minmax(0, 1fr));gap:${gap}px">${children}</div>`;
}
export const GALLERY_CSS = `
.theme-root .cl-gallery{min-width:0;align-items:start}.theme-root .cl-gallery>.theme-block{min-width:0}
.theme-root .cl-gallery figure{margin:0}.theme-root .cl-gallery img{display:block;width:100%;height:auto;object-fit:cover}
.theme-root .cl-gallery-square img{aspect-ratio:1/1}.theme-root .cl-gallery-landscape img{aspect-ratio:4/3}.theme-root .cl-gallery-wide img{aspect-ratio:16/9}
.theme-root .cl-gallery[data-gallery-captions=false] figcaption{display:none}
.theme-root .cl-gallery[data-gallery-lightbox=true]:not([data-gallery-preview=true]) img{cursor:zoom-in}
.theme-root .cl-gallery img:focus-visible{outline:2px solid currentColor;outline-offset:4px}
@media(max-width:1024px) and (min-width:641px){.theme-root .cl-gallery:not([data-gallery-columns="1"]){grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:640px){.theme-root .cl-gallery{grid-template-columns:1fr!important}}
.cl-gallery-dialog{position:fixed;inset:0;box-sizing:border-box;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:24px;background:#090b10f5;color:#fff;font:14px/1.5 system-ui,sans-serif;overflow:hidden}
.cl-gallery-dialog::backdrop{background:#000b;backdrop-filter:blur(12px)}
.cl-gallery-dialog[open]{display:flex;align-items:center;justify-content:center}
.cl-gallery-viewer{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;align-items:center;gap:16px;width:min(1200px,100%);max-height:100%;margin:0}
.cl-gallery-dialog .cl-gallery-figure{margin:0;min-width:0;text-align:center}.cl-gallery-dialog .cl-gallery-full-image{display:block;margin:auto;width:auto;height:auto;max-width:100%;max-height:calc(100dvh - 170px);object-fit:contain}
.cl-gallery-dialog .cl-gallery-description{margin:16px 0 0;color:#e0e5ea;font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere;max-height:70px;overflow:auto}
.theme-root .cl-gallery-dialog button{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:10px;border:1px solid #ffffff30;border-radius:50%;background:#ffffff12;color:#fff;cursor:pointer}
.theme-root .cl-gallery-dialog button:hover{background:#ffffff25}.theme-root .cl-gallery-dialog button:focus-visible{outline:2px solid #56df95;outline-offset:4px}.theme-root .cl-gallery-dialog button:disabled{opacity:.3;cursor:default}
.cl-gallery-close{position:absolute;right:20px;top:20px}
@media(max-width:600px){.cl-gallery-dialog{padding:64px 10px 20px}.cl-gallery-viewer{gap:6px;grid-template-columns:34px minmax(0,1fr) 34px}.theme-root .cl-gallery-dialog button{width:34px;height:34px;padding:7px}.cl-gallery-dialog .cl-gallery-full-image{max-height:calc(100dvh - 190px)}}
`;

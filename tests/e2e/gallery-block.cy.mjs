describe("Gallery block", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const external = "https://images.example.test/gallery.svg";
  let media;
  const visitGallery = (path) => {
    cy.visit(path);
    cy.get("body").should("have.attr", "data-cms-enhanced", "true");
  };
  const item = (id, settings) => ({
    id: `blk_${id}`,
    type: "core/image",
    settings,
  });
  const gallery = (children, lightbox = true) => ({
    id: "blk_gallery_test",
    type: "core/gallery",
    settings: {
      columns: 3,
      galleryGap: 16,
      lightbox,
      thumbnailRatio: "square",
    },
    children,
  });
  before(() => {
    cy.request({
      method: "POST",
      url: "/api/admin/setup",
      headers,
      body: {},
      failOnStatusCode: false,
    });
    cy.request({
      method: "PUT",
      url: "/api/admin/editor/preferences",
      headers,
      body: { walkthroughVersion: 1 },
    });
    cy.visit("/admin/media");
    cy.contains("button", "Upload media").first().click();
    cy.get("input[type=file]").selectFile("tests/fixtures/media-sample.svg");
    cy.contains("label", "Image alt text")
      .find("input")
      .type("Library gallery image");
    cy.contains("button", "Upload file").click();
    cy.contains("strong", "media-sample.svg").should("be.visible");
    cy.request("/api/admin/state").then(({ body }) => {
      media = body.media.find(
        (item) => item.altText === "Library gallery image",
      );
      const images = [
        item("gallery_external", {
          source: "url",
          url: external,
          alt: "External gallery image",
          caption: "External caption",
        }),
        item("gallery_library", {
          mediaId: media.id,
          alt: "Library gallery image",
          caption: "Library caption",
        }),
      ];
      for (const [slug, blocks] of [
        ["gallery-test", [gallery(images)]],
        ["gallery-off", [gallery(images, false)]],
        ["gallery-single", [gallery([images[0]])]],
      ])
        cy.request({
          method: "POST",
          url: "/api/admin/content",
          headers,
          body: {
            kind: "page",
            title: "Gallery example",
            slug,
            body: "",
            excerpt: "",
            status: "published",
            details: { contentBlocks: blocks },
          },
        });
    });
  });
  beforeEach(() => {
    cy.intercept(external, {
      fixture: "media-sample.svg",
      headers: { "content-type": "image/svg+xml" },
    });
  });
  it("enlarges library and external images, navigates and restores focus and scrolling", () => {
    visitGallery("/gallery-test");
    cy.get(".cl-gallery img")
      .should("have.length", 2)
      .first()
      .should("have.attr", "role", "button")
      .click();
    cy.get(".cl-gallery-dialog[open]").should("be.visible");
    cy.get(".cl-gallery-full-image").should("have.attr", "src", external);
    cy.get(".cl-gallery-description")
      .should("contain", "1 / 2")
      .and("contain", "External caption");
    cy.get("body").should("have.css", "overflow", "hidden");
    cy.get('[aria-label="Next image"]').click();
    cy.get(".cl-gallery-full-image")
      .should("have.attr", "src")
      .and("include", `/api/media/${media.id}/file`);
    cy.get(".cl-gallery-description")
      .should("contain", "2 / 2")
      .and("contain", "Library caption");
    cy.get(".cl-gallery-dialog").trigger("keydown", { key: "ArrowLeft" });
    cy.get(".cl-gallery-full-image").should("have.attr", "src", external);
    cy.get(".cl-gallery-dialog").trigger("keydown", { key: "Escape" });
    cy.get(".cl-gallery-dialog").should("not.exist");
    cy.focused().should("have.attr", "alt", "External gallery image");
    cy.get("body").should("not.have.css", "overflow", "hidden");
    cy.focused().trigger("keydown", { key: "Enter" });
    cy.get(".cl-gallery-dialog[open]").should("exist");
    cy.get('[aria-label="Close image viewer"]').click();
  });
  it("supports a single image and respects the lightbox off option", () => {
    visitGallery("/gallery-single");
    cy.get(".cl-gallery img").click();
    cy.get('[aria-label="Next image"], [aria-label="Previous image"]').should(
      "be.disabled",
    );
    cy.get('[aria-label="Close image viewer"]').click();
    visitGallery("/gallery-off");
    cy.get(".cl-gallery img").first().should("not.have.attr", "role");
    cy.get(".cl-gallery img").first().click();
    cy.get(".cl-gallery-dialog").should("not.exist");
  });
  it("keeps the enlarged image and navigation inside the mobile viewport", () => {
    cy.viewport(375, 812);
    visitGallery("/gallery-test");
    cy.get(".cl-gallery")
      .should("have.css", "grid-template-columns")
      .and("not.contain", " ");
    cy.get(".cl-gallery img").first().click();
    cy.get(".cl-gallery-dialog[open]").should("be.visible");
    cy.get(".cl-gallery-full-image")
      .should("be.visible")
      .then(($image) => {
        const rect = $image[0].getBoundingClientRect();
        expect(rect.left).gte(0);
        expect(rect.right).lte(375);
        expect(rect.bottom).lte(812);
      });
    cy.screenshot("gallery-mobile-lightbox", { capture: "viewport" });
  });
  for (const kind of ["theme", "page", "post"])
    it(`inserts Image children and leaves them editable in the ${kind} canvas`, () => {
      cy.visit(
        kind === "theme"
          ? "/admin/themes/edit/com.colossal.theme.default"
          : `/admin/${kind}s/new`,
      );
      cy.get('[aria-label="Blocks"]').filter(":visible").click();
      cy.get('[data-library-block="core/gallery"]').click();
      cy.get('[data-library-block="core/image"]').click();
      cy.get('[aria-label="Toggle Inspector"]').then((button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      });
      cy.contains(".block-setting-label", /^Source$/)
        .closest("label")
        .find("select")
        .select("url");
      cy.contains(".block-setting-label", /^Image URL$/)
        .closest("label")
        .find("input")
        .type("/favicon.svg");
      cy.get("iframe.theme-live-preview, iframe.content-live-preview").should(
        ($frames) => {
          const doc = $frames[0].contentDocument;
          const image = doc.querySelector(
            '.cl-gallery img[src="/favicon.svg"]',
          );
          expect(image).not.eq(null);
          expect(image.hasAttribute("data-gallery-trigger")).eq(false);
          expect(doc.querySelector(".cl-gallery-dialog")).eq(null);
        },
      );
      if (kind === "theme") {
        cy.get('[aria-label="List view"]').filter(":visible").click();
        cy.get(
          '[data-block-type="core/gallery"] > .theme-tree-row .theme-node-label',
        ).click();
        cy.get("iframe.theme-live-preview")
          .its("0.contentDocument.body")
          .find(".cl-gallery")
          .then(($gallery) => $gallery[0].scrollIntoView({ block: "center" }));
        cy.contains("button", "Add image").click();
        cy.get('[aria-label="Save draft"]').click();
        cy.contains("Draft saved").should("exist");
        cy.request("/api/themes/com.colossal.theme.default").then(
          ({ body }) => {
            const find = (node) =>
              node.type === "core/gallery"
                ? node
                : node.children?.map(find).find(Boolean);
            expect(find(body.draft.templates.home).children[0].type).eq(
              "core/image",
            );
            expect(find(body.draft.templates.home).children.length).eq(2);
          },
        );
      }
    });
});

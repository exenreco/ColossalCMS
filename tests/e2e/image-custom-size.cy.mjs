describe("Custom image size", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const field = (label) =>
    cy.contains(".block-setting-label", label).closest("label");
  beforeEach(() => {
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
  });
  for (const kind of ["theme", "page", "post"])
    it(`shows dimensions only for Custom and updates the ${kind} canvas`, () => {
      cy.visit(
        kind === "theme"
          ? "/admin/themes/edit/com.colossal.theme.default"
          : `/admin/${kind}s/new`,
      );
      cy.get('[aria-label="Blocks"]').filter(":visible").click();
      cy.get('[data-library-block="core/image"]').click();
      cy.get('[aria-label="Toggle Inspector"]').then((button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      });
      cy.contains(".block-setting-label", "Width (px)").should("not.exist");
      field(/^Source$/)
        .find("select")
        .select("url");
      field(/^Image URL$/)
        .find("input")
        .type("/favicon.svg");
      field(/^Size$/)
        .find("select")
        .select("custom");
      field("Width (px)")
        .find("input")
        .should("be.visible")
        .clear()
        .type("320");
      field("Height (px)")
        .find("input")
        .should("be.visible")
        .clear()
        .type("180");
      cy.get("iframe.theme-live-preview, iframe.content-live-preview").should(
        ($frames) => {
          const image = Array.from(
            $frames[0].contentDocument.querySelectorAll(
              'img[src="/favicon.svg"]',
            ),
          ).find((image) => image.style.width === "320px");
          expect(image?.style.width).eq("320px");
          expect(image?.style.height).eq("180px");
        },
      );
      field(/^Size$/)
        .find("select")
        .select("medium");
      cy.contains(".block-setting-label", "Width (px)").should("not.exist");
      cy.contains(".block-setting-label", "Height (px)").should("not.exist");
      field(/^Size$/)
        .find("select")
        .select("custom");
      field("Width (px)").find("input").should("have.value", "320");
      field("Height (px)").find("input").should("have.value", "180");
      if (kind === "theme") {
        cy.get('[aria-label="Save draft"]').click();
        cy.contains("Draft saved").should("exist");
        cy.request("/api/themes/com.colossal.theme.default").then(
          ({ body }) => {
            const find = (node) =>
              node.type === "core/image" && node.settings.size === "custom"
                ? node
                : node.children?.map(find).find(Boolean);
            const image = find(body.draft.templates.home);
            expect(Number(image.settings.customWidth)).eq(320);
            expect(Number(image.settings.customHeight)).eq(180);
          },
        );
      }
    });
});

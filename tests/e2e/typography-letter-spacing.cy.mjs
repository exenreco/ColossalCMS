describe("Typography letter spacing", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const picker = "cl-typography-picker .cl-picker-popover:popover-open";
  const slider = `${picker} [aria-label="Letter spacing slider"]`;
  const amount = `${picker} [aria-label="Letter spacing"]`;
  const openTypography = () => {
    cy.get('[aria-label="Toggle Inspector"]').then((button) => {
      if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
    });
    cy.get("cl-typography-picker .cl-picker-trigger").click();
  };
  const canvasSpacing = (value) => {
    cy.get("iframe.theme-live-preview, iframe.content-live-preview", {
      timeout: 15000,
    }).should(($frames) => {
      const doc = $frames[0].contentDocument;
      const elements = [doc.body, ...doc.querySelectorAll("[style]")];
      expect(
        elements.some(
          (el) =>
            el.style.letterSpacing === value &&
            // Chromium serializes a computed zero letter spacing as "normal".
            [value, ...(value === "0px" ? ["normal"] : [])].includes(
              doc.defaultView.getComputedStyle(el).letterSpacing,
            ),
        ),
      ).eq(true);
    });
  };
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
  for (const kind of ["theme", "page", "post"]) {
    it(`updates ${kind} canvas from the slider, numeric field and units`, () => {
      if (kind === "theme") {
        cy.request("/api/themes/com.colossal.theme.default")
          .then(({ body }) =>
            cy.request({
              method: "POST",
              url: "/api/themes/com.colossal.theme.default/clone",
              headers,
              body: { revision: body.revision, name: "Letter spacing test" },
            }),
          )
          .then(({ body }) => {
            cy.wrap(body.id).as("themeId");
            cy.visit(`/admin/themes/edit/${body.id}`);
            cy.get(".theme-tree-row .theme-node-label")
              .contains("Title")
              .click();
          });
      } else cy.visit(`/admin/${kind}s/new`);
      openTypography();
      cy.get(slider).should("be.visible").invoke("val", 2.5).trigger("input");
      cy.get(amount).should("have.value", "2.5");
      canvasSpacing("2.5px");
      cy.get(amount).clear().type("-1.5");
      cy.get(slider).should("have.value", "-1.5");
      canvasSpacing("-1.5px");
      cy.get(slider).invoke("val", 0).trigger("input");
      canvasSpacing("0px");
      cy.get(`${picker} [aria-label="Letter spacing unit"]`).select("em");
      cy.get(amount).clear().type("0.05");
      cy.get(slider).should("have.value", "0.05");
      cy.get(`${picker} .cl-picker-popover-heading button`).click();
      if (kind === "theme") {
        cy.get('[aria-label="Save draft"]').click();
        cy.contains("Draft saved").should("exist");
        cy.get("@themeId").then((id) =>
          cy.request(`/api/themes/${id}`).then(({ body }) => {
            expect(JSON.stringify(body.draft.templates.home)).contains(
              '"letterSpacing":"0.05em"',
            );
          }),
        );
        cy.reload();
        cy.get(".theme-tree-row .theme-node-label").contains("Title").click();
        openTypography();
        cy.get(amount).should("have.value", "0.05");
        cy.get(`${picker} [aria-label="Letter spacing unit"]`).should(
          "have.value",
          "em",
        );
      }
    });
  }
});

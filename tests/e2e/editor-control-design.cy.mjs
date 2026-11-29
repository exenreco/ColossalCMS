describe("Consistent editor control design", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const toggleInspector = () =>
    cy.get('[aria-label="Toggle Inspector"]').then((button) => {
      if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
    });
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
    for (const mode of ["dark", "light"]) {
      it(`${kind} controls remain legible and usable in ${mode} mode`, () => {
        cy.request({
          method: "POST",
          url: "/api/admin/settings",
          headers,
          body: { adminColorMode: mode },
        });
        cy.visit(
          kind === "theme"
            ? "/admin/themes/edit/com.colossal.theme.default"
            : `/admin/${kind}s/new`,
        );
        toggleInspector();
        if (kind === "theme")
          cy.get(".theme-tree-row .theme-node-label").contains("Title").click();
        const panel = ".shared-editor .cl-appearance-panel";
        if (kind !== "theme")
          cy.get(".editor-option-content select")
            .first()
            .should(
              "have.css",
              "background-color",
              mode === "dark" ? "rgb(23, 24, 26)" : "rgb(255, 255, 255)",
            );
        for (const picker of [
          "cl-typography-picker",
          "cl-color-picker",
          "cl-gradient-picker",
          "cl-glass-picker",
          "cl-dimensions-picker",
          "cl-padding-picker",
          "cl-margin-picker",
          "cl-border-picker",
          "cl-animation-picker",
        ]) {
          cy.get(`${panel} ${picker} .cl-picker-trigger`).first().click();
          cy.get(`${panel} ${picker} .cl-picker-popover:popover-open`)
            .first()
            .should("be.visible")
            .then((popovers) => {
              const rect = popovers[0].getBoundingClientRect();
              expect(rect.left).gte(0);
              expect(rect.right).lte(
                popovers[0].ownerDocument.defaultView.innerWidth,
              );
            });
          cy.get(
            `${panel} ${picker} .cl-picker-popover:popover-open .cl-picker-popover-heading button`,
          ).click();
        }
        cy.get(`${panel} cl-animation-picker .cl-picker-trigger`).click();
        cy.get(`${panel} cl-animation-picker [role="tab"]`)
          .first()
          .focus()
          .trigger("keydown", { key: "ArrowRight" });
        cy.get(`${panel} cl-animation-picker [role="tab"]`)
          .eq(1)
          .should("have.attr", "aria-selected", "true")
          .and("have.attr", "tabindex", "0");
        cy.get(
          `${panel} cl-animation-picker .cl-picker-popover-heading button`,
        ).click();
        cy.get(`${panel} cl-typography-picker .cl-picker-trigger`).click();
        cy.get(`${panel} cl-typography-picker [aria-label="Bold"]`).click();
        cy.get(`${panel} cl-typography-picker [aria-label="Bold"]`)
          .should("have.attr", "aria-pressed", "true")
          .should((buttons) => {
            const style = getComputedStyle(buttons[0]);
            expect(style.backgroundColor).eq(
              mode === "dark" ? "rgb(51, 53, 56)" : "rgb(225, 229, 233)",
            );
            expect(style.color).not.eq(style.backgroundColor);
          });
        cy.get(
          `${panel} cl-typography-picker [aria-label="Font size unit"]`,
        ).select("rem");
        cy.get(`${panel} cl-typography-picker [aria-label="Font size"]`)
          .clear()
          .type("2");
        cy.get(
          `${panel} cl-typography-picker [aria-label="Font size unit"]`,
        ).should("have.value", "rem");
        cy.get(`${panel} cl-color-picker .cl-picker-trigger`).first().click();
        cy.get(`${panel} cl-color-picker .cl-hue-range`)
          .first()
          .should((element) =>
            expect(getComputedStyle(element[0]).backgroundImage).contains(
              "linear-gradient",
            ),
          );
        cy.get(`${panel} cl-color-picker .cl-alpha-range`)
          .first()
          .should((element) =>
            expect(getComputedStyle(element[0]).backgroundImage).contains(
              "conic-gradient",
            ),
          );
        cy.get(`${panel} cl-dimensions-picker .cl-picker-trigger`).click();
        cy.get(
          `${panel} cl-dimensions-picker [aria-label="Max width unit"]`,
        ).select("px");
        cy.get(`${panel} cl-dimensions-picker [aria-label="Max width"]`)
          .clear()
          .type("0")
          .should("have.value", "0");
        cy.get(
          `${panel} cl-dimensions-picker [aria-label="Max width unit"]`,
        ).should("have.value", "px");
        cy.get(
          `${panel} cl-dimensions-picker [aria-label="Max width"]`,
        ).clear();
        cy.get(
          `${panel} cl-dimensions-picker [aria-label="Max width unit"]`,
        ).should("have.value", "auto");
        cy.get(
          `${panel} cl-dimensions-picker .cl-picker-popover-heading button`,
        ).click();
        cy.get('[aria-label="Undo"]').should("not.be.disabled").click();
        cy.get('[aria-label="Redo"]').should("not.be.disabled");
      });
    }
  for (const kind of ["page", "post"])
    it(`${kind} toolbar adds a link without selecting text`, () => {
      cy.visit(`/admin/${kind}s/new`);
      cy.get(".content-live-preview", { timeout: 15000 })
        .its("0.contentDocument.body")
        .find("[data-paragraph-editor]")
        .should("be.visible")
        .type("Linked paragraph");
      cy.get('.contextual-block-toolbar [aria-label="Link"]').click();
      cy.get(".editor-confirmation[open] input").type("https://example.com");
      cy.get(".editor-confirmation[open]").contains("button", "Save").click();
      cy.get(".content-live-preview")
        .its("0.contentDocument.body")
        .find("[data-paragraph-editor] a")
        .should("have.attr", "href", "https://example.com");
    });
});

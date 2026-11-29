describe("Color picker precision", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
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
    cy.visit("/admin/pages/new");
    cy.get('[aria-label="Toggle Inspector"]', { timeout: 15000 }).then(
      (button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      },
    );
  });
  it("adds stops on the bar and edits or deletes them through their own rows", () => {
    cy.get("cl-gradient-picker .cl-picker-trigger").click();
    const picker = "cl-gradient-picker .cl-picker-popover:popover-open";
    cy.get(picker).contains("button", "Add stop").should("not.exist");
    cy.get(picker).contains("button", "Remove stop").should("not.exist");
    cy.get(`${picker} .cl-gradient-rail`).click("center");
    cy.get(`${picker} .cl-gradient-stop`).should("have.length", 3);
    cy.get(`${picker} [aria-label="Gradient stop 3 color"]`)
      .clear()
      .type("#123456");
    cy.get(`${picker} [aria-label="Gradient stop 3 position"]`)
      .clear()
      .type("70");
    cy.get(`${picker} .cl-gradient-stop`)
      .eq(2)
      .should("have.attr", "aria-label", "Gradient stop 3 at 70 percent");
    cy.get(`${picker} .cl-gradient-stop`)
      .eq(2)
      .focus()
      .trigger("keydown", { key: "Delete" });
    cy.get(`${picker} .cl-gradient-stop`).should("have.length", 2);
    cy.get(`${picker} .cl-gradient-stop-delete`).should("be.disabled");
    cy.get(".content-live-preview").should("exist");
    cy.get(`${picker} .cl-gradient-stop`).first().focus().type("{esc}");
    cy.get(picker).should("not.exist");
    cy.get('[aria-label="Undo"]').click();
    cy.get("cl-gradient-picker .cl-picker-trigger").click();
    cy.get(`${picker} .cl-gradient-stop`).should("have.length", 3);
    cy.get(`${picker} [aria-label="Delete gradient stop 3"]`).click();
    cy.get(`${picker} .cl-gradient-stop`).should("have.length", 2);
  });
  it("keeps the wheel, active color and hue endpoint synchronized", () => {
    cy.get(
      'cl-color-picker .cl-picker-trigger[aria-label="Text color"]',
    ).click();
    const picker = "cl-color-picker .cl-picker-popover:popover-open";
    cy.get(`${picker} input[placeholder="Inherit"]`).clear().type("#00800080");
    cy.get(`${picker} .cl-color-wheel`).should(
      "have.attr",
      "aria-valuetext",
      "#008000",
    );
    cy.get(`${picker} .cl-color-wheel-marker`).should(
      "have.css",
      "background-color",
      "rgb(0, 128, 0)",
    );
    cy.get(`${picker} .cl-color-wheel-shade`).should((element) =>
      expect(Number(element[0].style.opacity)).closeTo(0.5, 0.01),
    );
    cy.get(`${picker} .cl-brightness-range`).invoke("val", 0).trigger("input");
    cy.get(`${picker} input[placeholder="Inherit"]`).should(
      "have.value",
      "#00000080",
    );
    cy.get(`${picker} .cl-brightness-range`)
      .invoke("val", 100)
      .trigger("input");
    cy.get(`${picker} input[placeholder="Inherit"]`).should(
      "have.value",
      "#00ff0080",
    );
    cy.get(`${picker} .cl-hue-range`).invoke("val", 360).trigger("input");
    cy.get(`${picker} .cl-hue-range`).should("have.value", "360");
    cy.get(`${picker} input[placeholder="Inherit"]`).should(
      "have.value",
      "#ff000080",
    );
    cy.get(`${picker} .cl-color-wheel-marker`).should((element) => {
      expect(parseFloat(element[0].style.left)).eq(50);
      expect(parseFloat(element[0].style.top)).eq(6);
    });
  });
  it("keeps stop positions on a horizontal ramp for radial gradients", () => {
    cy.get("cl-gradient-picker .cl-picker-trigger").click();
    const picker = "cl-gradient-picker .cl-picker-popover:popover-open";
    cy.get(picker).contains("button", "Radial").click();
    cy.get(`${picker} .cl-gradient-preview`).should((element) =>
      expect(getComputedStyle(element[0]).backgroundImage).contains(
        "radial-gradient",
      ),
    );
    cy.get(`${picker} .cl-gradient-rail`).should((element) =>
      expect(getComputedStyle(element[0]).backgroundImage).contains("to right"),
    );
    cy.get(`${picker} .cl-gradient-rail`).then((elements) => {
      const rail = elements[0],
        rect = rail.getBoundingClientRect();
      const x = (position) =>
        rect.left + rail.clientLeft + rail.clientWidth * position;
      cy.get(`${picker} .cl-gradient-stop`)
        .first()
        .trigger("pointerdown", {
          pointerId: 7,
          button: 0,
          clientX: x(0),
          clientY: rect.top + 9,
        });
      cy.wrap(rail)
        .trigger("pointermove", {
          pointerId: 7,
          clientX: x(0.5),
          clientY: rect.top + 9,
        })
        .trigger("pointerup", {
          pointerId: 7,
          clientX: x(0.5),
          clientY: rect.top + 9,
        });
    });
    cy.get(`${picker} .cl-gradient-stop`)
      .first()
      .should("have.attr", "aria-label", "Gradient stop 1 at 50 percent");
  });
});

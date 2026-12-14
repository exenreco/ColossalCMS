describe("List and List Item blocks", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const node = (id, type, settings = {}, children) => ({
    id: "blk_" + id,
    type,
    settings,
    ...(children ? { children } : {}),
  });
  const paragraph = (id, text) => node(id, "core/paragraph", { html: text });
  const item = (id, children) => node(id, "core/list-item", {}, children);
  const list = (listType) =>
    node(
      "browser_list",
      "core/list",
      {
        listType,
        start: 4,
        reversed: true,
        orderedStyle: "upper-roman",
        unorderedStyle: "circle",
      },
      [
        item("browser_item_one", [
          paragraph("browser_text_one", "First list item"),
          node("browser_heading", "core/heading", {
            text: "Heading inside an item",
            level: "h3",
          }),
          node("browser_button", "core/button", {
            text: "Item action",
            href: "/",
          }),
        ]),
        item("browser_item_two", [
          paragraph("browser_text_two", "Second list item"),
          node("browser_nested_list", "core/list", { listType: "unordered" }, [
            item("browser_nested_item", [
              paragraph("browser_nested_text", "Nested item"),
            ]),
          ]),
        ]),
      ],
    );
  const field = (name) =>
    cy.contains(".block-setting-label", name).closest("label");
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
    for (const listType of ["ordered", "unordered"])
      cy.request({
        method: "POST",
        url: "/api/admin/content",
        headers,
        body: {
          kind: "page",
          title: "List example",
          slug: `list-${listType}`,
          body: "",
          excerpt: "",
          status: "published",
          details: { contentBlocks: [list(listType)] },
        },
      });
  });
  for (const [type, tag, marker] of [
    ["ordered", "ol", "upper-roman"],
    ["unordered", "ul", "circle"],
  ])
    it(`renders a semantic ${type} list with mixed content and a nested list`, () => {
      cy.visit(`/list-${type}`);
      cy.get(`${tag}.cl-native-list`)
        .first()
        .children("li.cl-list-item")
        .should("have.length", 2);
      cy.get(`${tag}.cl-native-list`)
        .first()
        .should("have.css", "list-style-type", marker);
      if (type === "ordered")
        cy.get("ol.cl-native-list")
          .first()
          .should("have.attr", "start", "4")
          .and("have.attr", "reversed");
      cy.contains(".cl-list-item h3", "Heading inside an item").should(
        "be.visible",
      );
      cy.contains(".cl-list-item a", "Item action").should("be.visible");
      cy.get(".cl-list-item .cl-native-list li").should(
        "contain",
        "Nested item",
      );
      cy.screenshot(`native-${type}-list`, { capture: "viewport" });
    });
  it("rejects unrelated List children and orphan List Items through the API", () => {
    const invalid = [
      node("invalid_list", "core/list", {}, [
        paragraph("invalid_child", "Not an item"),
      ]),
      item("orphan_item", [paragraph("orphan_text", "Orphan")]),
    ];
    for (const block of invalid)
      cy.request({
        method: "POST",
        url: "/api/admin/content",
        headers,
        failOnStatusCode: false,
        body: {
          kind: "page",
          title: "Invalid list",
          slug: `invalid-${block.id}`,
          body: "",
          status: "draft",
          details: { contentBlocks: [block] },
        },
      })
        .its("status")
        .should("eq", 400);
  });
  for (const kind of ["theme", "page", "post"])
    it(`switches list style and adds arbitrary blocks to items in the ${kind} editor`, () => {
      cy.visit(
        kind === "theme"
          ? "/admin/themes/edit/com.colossal.theme.default"
          : `/admin/${kind}s/new`,
      );
      cy.get('[aria-label="Blocks"]', { timeout: 15000 })
        .filter(":visible")
        .click();
      cy.get('[data-library-block="core/list"]').click();
      cy.get('[aria-label="Toggle Inspector"]').then((button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      });
      field(/^List type$/)
        .find("select")
        .select("ordered");
      field(/^Start at$/)
        .find("input")
        .clear()
        .type("4");
      field(/^Number style$/)
        .find("select")
        .select("upper-roman");
      field(/^Reverse numbering$/)
        .find("input")
        .check();
      field(/^List type$/)
        .find("select")
        .select("unordered");
      cy.contains(".block-setting-label", "Start at").should("not.exist");
      field(/^Bullet style$/)
        .find("select")
        .select("circle");
      cy.get("iframe.theme-live-preview, iframe.content-live-preview").should(
        ($frames) =>
          expect(
            $frames[0].contentDocument.querySelector("ul.cl-native-list"),
          ).not.eq(null),
      );
      field(/^List type$/)
        .find("select")
        .select("ordered");
      field(/^Start at$/)
        .find("input")
        .should("have.value", "4");
      const frame =
        kind === "theme"
          ? "iframe.theme-live-preview"
          : "iframe.content-live-preview";
      cy.get(frame)
        .its("0.contentDocument.body")
        .find(".cl-native-list [data-paragraph-editor]")
        .first()
        .type("First editable item");
      cy.get('[aria-label="List view"]').filter(":visible").click();
      cy.get(
        '[data-block-type="core/list"] > .theme-tree-row .theme-node-label',
      )
        .first()
        .click();
      cy.get(frame)
        .its("0.contentDocument.body")
        .find(".cl-native-list")
        .first()
        .then(($list) => $list[0].scrollIntoView({ block: "center" }));
      cy.contains("button", "Add item").click();
      cy.get(frame).should(($frames) =>
        expect(
          $frames[0].contentDocument.querySelector("ol.cl-native-list").children
            .length,
        ).eq(2),
      );
      cy.get('[aria-label="Blocks"]').filter(":visible").click();
      cy.get('[data-library-block="core/button"]').click();
      field(/^Button text$/)
        .find("input")
        .clear()
        .type("Child block action");
      cy.get(frame).should(($frames) =>
        expect(
          $frames[0].contentDocument.querySelector(
            "ol.cl-native-list>li:nth-child(2) a.theme-button",
          )?.textContent,
        ).contains("Child block action"),
      );
      if (kind === "theme") {
        cy.get('[aria-label="Save draft"]').click();
        cy.contains("Draft saved").should("exist");
        cy.request("/api/themes/com.colossal.theme.default").then(
          ({ body }) => {
            const find = (node) =>
              node.type === "core/list"
                ? node
                : node.children?.map(find).find(Boolean);
            const saved = find(body.draft.templates.home);
            expect(saved.children).have.length(2);
            expect(
              saved.children[1].children.some(
                (child) => child.type === "core/button",
              ),
            ).eq(true);
          },
        );
      }
    });
});

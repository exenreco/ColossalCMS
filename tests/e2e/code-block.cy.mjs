describe("Code block", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const source =
    'const greeting = "Hello & goodbye";\n\tconsole.log(greeting, 42);';
  const htmlSource =
    "<script>window.__codeExecuted = true;</script>\n{{site.title}}";
  const visit = (slug, onBeforeLoad) => {
    cy.visit(slug, { onBeforeLoad });
    cy.get("body").should("have.attr", "data-cms-enhanced", "true");
  };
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
    for (const [slug, settings] of [
      [
        "code-example",
        { code: source, language: "javascript", filename: "example.js" },
      ],
      ["code-html", { code: htmlSource, language: "html" }],
      [
        "code-wrapped",
        {
          code: "A long line ".repeat(80),
          language: "plaintext",
          showCopy: false,
          wrapCode: true,
        },
      ],
    ])
      cy.request({
        method: "POST",
        url: "/api/admin/content",
        headers,
        body: {
          kind: "page",
          title: "Code example",
          slug,
          body: "",
          excerpt: "",
          status: "published",
          details: {
            contentBlocks: [
              { id: "blk_code_browser", type: "core/code", settings },
            ],
          },
        },
      });
  });
  it("highlights code and copies its exact text with success feedback", () => {
    const write = Cypress.sinon.stub().resolves();
    visit("/code-example", (win) =>
      Object.defineProperty(win.navigator, "clipboard", {
        configurable: true,
        value: { writeText: write },
      }),
    );
    cy.get(".cl-code-source")
      .should("have.text", source)
      .find(".hljs-keyword")
      .should("exist");
    cy.get(".cl-code-filename").should("have.text", "example.js");
    cy.get('[aria-label="Copy code"]').click();
    cy.wrap(write).should("have.been.calledOnceWithExactly", source);
    cy.get(".cl-code-copy").should("contain", "Copied!");
    cy.get(".cl-code-status").should("contain", "Code copied");
    cy.screenshot("syntax-highlighted-code", { capture: "viewport" });
  });
  it("falls back to selection-based copying when Clipboard API is unavailable", () => {
    let copied;
    const exec = Cypress.sinon.stub();
    visit("/code-example", (win) => {
      Object.defineProperty(win.navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
      exec.callsFake(() => {
        copied = win.document.querySelector("[data-code-clipboard]")?.value;
        return true;
      });
      win.document.execCommand = exec;
    });
    cy.get('[aria-label="Copy code"]').click();
    cy.get(".cl-code-copy")
      .should("contain", "Copied!")
      .then(() => expect(copied).eq(source));
    cy.wrap(exec).should("have.been.calledWith", "copy");
    cy.get("[data-code-clipboard]").should("not.exist");
  });
  it("reports failure if neither copying method succeeds", () => {
    visit("/code-example", (win) => {
      Object.defineProperty(win.navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("Denied")) },
      });
      win.document.execCommand = () => false;
    });
    cy.get('[aria-label="Copy code"]').click();
    cy.get(".cl-code-copy").should("contain", "Copy failed");
    cy.get(".cl-code-status").should("contain", "copy it manually");
  });
  it("shows HTML and CMS tokens as literal source without executing them", () => {
    visit("/code-html");
    cy.get(".cl-code-source")
      .should("have.text", htmlSource)
      .find("script")
      .should("not.exist");
    cy.window().its("__codeExecuted").should("not.exist");
  });
  it("supports wrapped plaintext and hiding Copy on mobile", () => {
    cy.viewport(375, 812);
    visit("/code-wrapped");
    cy.get(".cl-code-source").should("have.css", "white-space", "pre-wrap");
    cy.get(".cl-code-copy").should("not.exist");
    cy.get(".cl-code-block").then(($block) =>
      expect($block[0].getBoundingClientRect().right).lte(375),
    );
  });
  for (const kind of ["theme", "page", "post"])
    it(`edits highlighted source in the ${kind} Inspector`, () => {
      cy.visit(
        kind === "theme"
          ? "/admin/themes/edit/com.colossal.theme.default"
          : `/admin/${kind}s/new`,
      );
      cy.get('[aria-label="Blocks"]').filter(":visible").click();
      cy.get('[data-library-block="core/code"]').click();
      cy.get('[aria-label="Toggle Inspector"]').then((button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      });
      const json = '{ "count": 42, "tag": "<b>safe</b>" }';
      cy.contains(".block-setting-label", /^Language$/)
        .closest("label")
        .find("select")
        .select("json");
      cy.contains(".block-setting-label", /^Source code$/)
        .closest("label")
        .find("textarea")
        .should("be.visible")
        .clear()
        .type(json, { parseSpecialCharSequences: false });
      cy.get("iframe.theme-live-preview, iframe.content-live-preview").should(
        ($frames) => {
          const code =
            $frames[0].contentDocument.querySelector(".cl-code-source");
          expect(code?.textContent).eq(json);
          expect(code?.querySelector(".hljs-attr")).not.eq(null);
          expect(code?.querySelector("b")).eq(null);
        },
      );
      if (kind === "theme") {
        cy.get('[aria-label="Save draft"]').click();
        cy.contains("Draft saved").should("exist");
        cy.request("/api/themes/com.colossal.theme.default").then(
          ({ body }) => {
            const find = (node) =>
              node.type === "core/code"
                ? node
                : node.children?.map(find).find(Boolean);
            expect(find(body.draft.templates.home).settings.code).eq(json);
          },
        );
      }
    });
});

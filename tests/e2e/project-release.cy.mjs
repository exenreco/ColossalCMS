describe("Project downloads", () => {
  const headers = { Origin: "http://127.0.0.1:4201" };
  const settings = {
    appName: "Sample application",
    releaseVersion: "1.0.0",
    buttonLabel: "Get app",
    autoDetect: true,
    androidUrl: "https://example.com/app.apk",
    iosUrl: "https://example.com/ios",
    windowsUrl: "https://example.com/app.exe",
    linuxUrl: "https://example.com/app.AppImage",
    macIntelUrl: "https://example.com/intel.dmg",
    macAppleSiliconUrl: "https://example.com/silicon.dmg",
  };
  const system = (info, hints) => (win) => {
    win.__releaseErrors = [];
    const originalError = win.console.error.bind(win.console);
    win.console.error = (...args) => {
      win.__releaseErrors.push(args.map(String).join(" "));
      originalError(...args);
    };
    for (const key of ["userAgent", "platform", "maxTouchPoints"])
      Object.defineProperty(win.navigator, key, {
        configurable: true,
        value: info[key] || (key === "maxTouchPoints" ? 0 : ""),
      });
    Object.defineProperty(win.navigator, "userAgentData", {
      configurable: true,
      value: hints
        ? {
            platform: "macOS",
            getHighEntropyValues: () => Promise.resolve(hints),
          }
        : undefined,
    });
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
    for (const [slug, overrides] of [
      ["release-app", {}],
      ["release-manual", { autoDetect: false }],
      ["release-new-tab", { newTab: true }],
      [
        "release-universal",
        { macUniversalUrl: "https://example.com/universal.dmg" },
      ],
    ])
      cy.request({
        method: "POST",
        url: "/api/admin/content",
        headers,
        body: {
          kind: "page",
          title: "Application release",
          slug,
          body: "",
          excerpt: "",
          status: "published",
          details: {
            contentBlocks: [
              {
                id: `blk_${slug.replaceAll("-", "_")}`,
                type: "core/project-release",
                settings: { ...settings, ...overrides },
              },
            ],
          },
        },
      });
  });
  for (const [info, label, url] of [
    [{ platform: "Win32" }, "Windows", settings.windowsUrl],
    [{ userAgent: "Android 14 Linux" }, "Android", settings.androidUrl],
    [{ userAgent: "iPhone OS 18 like Mac OS X" }, "iOS", settings.iosUrl],
    [{ platform: "MacIntel", maxTouchPoints: 5 }, "iOS", settings.iosUrl],
    [{ platform: "Linux x86_64" }, "Linux", settings.linuxUrl],
  ])
    it(`detects ${label} and lets the visitor override it`, () => {
      cy.visit("/release-app", { onBeforeLoad: system(info) });
      cy.get("body").should(($body) => {
        expect(
          $body.attr("data-cms-enhanced"),
          JSON.stringify($body[0].ownerDocument.defaultView.__releaseErrors),
        ).eq("true");
      });
      cy.get(".cl-release-download")
        .should("contain", label)
        .and("have.attr", "href", url)
        .find("svg")
        .should("exist");
      cy.get(".cl-release-picker summary").click();
      cy.get('[data-release-platform="macos-intel"]').click();
      cy.get(".cl-release-download")
        .should("contain", "macOS · Intel")
        .and("have.attr", "href", settings.macIntelUrl);
      cy.get(".cl-release-picker").should("not.have.attr", "open");
    });
  it("asks ambiguous Macs to choose their processor, with a universal fallback when configured", () => {
    cy.visit("/release-app", {
      onBeforeLoad: system({ platform: "MacIntel" }),
    });
    cy.get(".cl-release-status").should(
      "contain",
      "Choose Apple Silicon or Intel",
    );
    cy.get(".cl-release-download").should("not.have.attr", "href");
    cy.get(".cl-release-picker summary").click();
    cy.get('[data-release-platform="macos-apple-silicon"]').click();
    cy.get(".cl-release-download").should(
      "have.attr",
      "href",
      settings.macAppleSiliconUrl,
    );
    cy.visit("/release-universal", {
      onBeforeLoad: system({ platform: "MacIntel" }),
    });
    cy.get(".cl-release-download")
      .should("contain", "Universal")
      .and("have.attr", "href", "https://example.com/universal.dmg");
  });
  it("keeps the new-tab setting after detection and manual version changes", () => {
    cy.visit("/release-new-tab", {
      onBeforeLoad: system({ platform: "Win32" }),
    });
    cy.get(".cl-release-download")
      .should("have.attr", "href", settings.windowsUrl)
      .and("have.attr", "target", "_blank")
      .and("have.attr", "rel", "noopener noreferrer");
    cy.get(".cl-release-picker summary").click();
    cy.get('[data-release-platform="android"]')
      .should("have.attr", "target", "_blank")
      .click();
    cy.get(".cl-release-download")
      .should("have.attr", "href", settings.androidUrl)
      .and("have.attr", "target", "_blank");
    cy.visit("/release-app", { onBeforeLoad: system({ platform: "Win32" }) });
    cy.get(".cl-release-download")
      .should("have.attr", "href", settings.windowsUrl)
      .and("have.attr", "target", "_self");
  });
  for (const [architecture, url] of [
    ["arm", settings.macAppleSiliconUrl],
    ["x86", settings.macIntelUrl],
  ])
    it(`uses available ${architecture} Mac client hints`, () => {
      cy.visit("/release-app", {
        onBeforeLoad: system({ platform: "MacIntel" }, { architecture }),
      });
      cy.get(".cl-release-download").should("have.attr", "href", url);
    });
  it("keeps manual detection off and the mobile version menu within the viewport", () => {
    cy.viewport(375, 812);
    cy.visit("/release-manual", {
      onBeforeLoad: system({ platform: "Win32" }),
    });
    cy.get(".cl-release-download").should("not.have.attr", "href");
    cy.get(".cl-release-picker summary").click();
    cy.get(".cl-release-versions")
      .should("be.visible")
      .then(($menu) => {
        const rect = $menu[0].getBoundingClientRect();
        expect(rect.left).gte(0);
        expect(rect.right).lte(375);
      });
    cy.get('[data-release-platform="android"]').click();
    cy.get(".cl-release-download").should(
      "have.attr",
      "href",
      settings.androidUrl,
    );
    cy.screenshot("project-download-mobile");
  });
  it("inserts and configures the block in the theme editor with downloads disabled in preview", () => {
    cy.visit("/admin/themes/edit/com.colossal.theme.default");
    cy.get('[aria-label="Blocks"]').filter(":visible").click();
    cy.get('[data-library-block="core/project-release"]').click();
    cy.get('[aria-label="Toggle Inspector"]').then((button) => {
      if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
    });
    cy.get(".theme-inspector")
      .contains("label", "Application name")
      .find("input")
      .type("Editor release");
    cy.get(".theme-inspector")
      .contains("label", "Windows download URL")
      .find("input")
      .type(settings.windowsUrl);
    cy.get(".theme-inspector")
      .contains("label", "Open links in new tab")
      .find("input[type=checkbox]")
      .check();
    const background =
      'cl-color-picker .cl-picker-trigger[aria-label="Button background"]';
    const popover = "cl-color-picker .cl-picker-popover:popover-open";
    cy.get(background).click();
    cy.get(`${popover} input[placeholder="Inherit"]`).clear().type("#123456");
    cy.get("iframe.theme-live-preview").should(($frames) => {
      const button = $frames[0].contentDocument.querySelector(
        ".cl-release-download",
      );
      expect(button?.style.backgroundColor).eq("rgb(18, 52, 86)");
    });
    cy.get(`${popover} .cl-picker-reset`).click();
    cy.get("iframe.theme-live-preview").should(($frames) => {
      const button = $frames[0].contentDocument.querySelector(
        ".cl-release-download",
      );
      expect(button?.style.backgroundColor).eq("rgb(86, 223, 149)");
    });
    cy.get(`${popover} input[placeholder="Inherit"]`).clear().type("#123456");
    cy.get(`${popover} .cl-picker-popover-heading button`).click();
    cy.get("iframe.theme-live-preview").should(($frames) => {
      const release = $frames[0].contentDocument.querySelector(
        ".cl-project-release",
      );
      expect(release?.textContent).contains("Editor release");
      expect(
        release?.querySelector(".cl-release-download")?.getAttribute("href"),
      ).eq(null);
    });
    cy.get('[aria-label="Save draft"]').click();
    cy.contains("Draft saved").should("exist");
    cy.request("/api/themes/com.colossal.theme.default").then(({ body }) => {
      expect(JSON.stringify(body.draft)).contains(
        '"windowsUrl":"https://example.com/app.exe"',
      );
      expect(JSON.stringify(body.draft)).contains('"newTab":true');
      expect(JSON.stringify(body.draft)).contains(
        '"buttonBackground":"#123456"',
      );
    });
  });
  for (const kind of ["page", "post"])
    it(`offers the button background picker in the ${kind} editor`, () => {
      cy.visit(`/admin/${kind}s/new`);
      cy.get('[aria-label="Blocks"]').filter(":visible").click();
      cy.get('[data-library-block="core/project-release"]').click();
      cy.get('[aria-label="Toggle Inspector"]').then((button) => {
        if (button.attr("aria-pressed") !== "true") cy.wrap(button).click();
      });
      cy.get(
        'cl-color-picker .cl-picker-trigger[aria-label="Button background"]',
      ).click();
      cy.get(
        'cl-color-picker .cl-picker-popover:popover-open input[placeholder="Inherit"]',
      )
        .clear()
        .type("#123456");
      cy.get("iframe.content-live-preview").should(($frames) => {
        expect(
          $frames[0].contentDocument.querySelector(".cl-release-download")
            ?.style.backgroundColor,
        ).eq("rgb(18, 52, 86)");
      });
    });
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  detectReleasePlatform,
  chooseRelease,
  releaseOptions,
  releaseSettingsError,
} from "../shared/project-release.ts";
import {
  defaultTheme,
  renderTheme,
  validateDocument,
  renderContentCanvas,
} from "../server/theme-engine.mjs";
import { validateDetails } from "../server/v2-utils.mjs";

test("release detection distinguishes mobile, desktop and ambiguous Macs", () => {
  for (const [info, expected] of [
    [{ userAgent: "Mozilla Android 14 Linux" }, "android"],
    [{ userAgent: "Mozilla iPhone OS 18 like Mac OS X" }, "ios"],
    [{ platform: "MacIntel", maxTouchPoints: 5 }, "ios"],
    [{ platform: "Win32" }, "windows"],
    [{ userAgent: "X11; Linux x86_64" }, "linux"],
    [{ platform: "MacIntel" }, "macos"],
    [{ platform: "macOS", architecture: "arm" }, "macos-apple-silicon"],
    [{ platform: "macOS", architecture: "x86" }, "macos-intel"],
    [{ userAgent: "CrOS x86_64 Linux" }, "unknown"],
    [{}, "unknown"],
  ])
    assert.equal(detectReleasePlatform(info), expected);
  const options = releaseOptions({
    macIntelUrl: "/intel.dmg",
    macAppleSiliconUrl: "/arm.dmg",
  });
  assert.equal(chooseRelease("macos", options), "");
  assert.equal(
    chooseRelease("macos-apple-silicon", options),
    "macos-apple-silicon",
  );
  assert.equal(chooseRelease("windows", options), "");
  options.push(...releaseOptions({ macUniversalUrl: "/universal.dmg" }));
  assert.equal(chooseRelease("macos", options), "macos-universal");
});

test("release URLs reject executable schemes, credentials and malformed links", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "//evil.test/app",
    "https://u:p@host.test/app",
    "https://host.test/a b",
    "/\\evil.test/app",
  ])
    assert.ok(releaseSettingsError({ windowsUrl: url }), url);
  for (const url of [
    "/media/app.exe",
    "https://example.com/app.exe",
    "http://localhost/app.exe",
  ])
    assert.equal(releaseSettingsError({ windowsUrl: url }), "");
  assert.equal(releaseOptions({ windowsUrl: "javascript:alert(1)" }).length, 0);
});

test("release blocks persist in themes, posts and pages with icons and safe fallback links", async () => {
  const block = {
    id: "blk_release_test",
    type: "core/project-release",
    settings: {
      appName: "My project",
      releaseVersion: "1.2.0",
      buttonLabel: "Get app",
      windowsUrl: "https://example.com/app.exe",
      macIntelUrl: "/intel.dmg",
      macAppleSiliconUrl: "/arm.dmg",
    },
  };
  const theme = defaultTheme();
  theme.templates.home.children = [block];
  const output = renderTheme(validateDocument(theme, true), {
    kind: "home",
    settings: {},
    allContent: [],
    media: [],
  }).html;
  assert.match(output, /cl-project-release/);
  assert.match(output, /data-release-platform="windows"/);
  assert.match(output, /href="https:\/\/example.com\/app.exe"/);
  assert.match(output, /macOS · Apple Silicon/);
  assert.match(output, /<svg/);
  assert.match(output, /Choose version/);
  assert.match(
    output,
    /class="cl-release-status" role="status" aria-live="polite"/,
  );
  assert.doesNotMatch(output, /<script/);
  const details = await validateDetails(
    { prepare: () => ({ first: async () => null }) },
    { contentBlocks: [block] },
  );
  for (const kind of ["page", "post"]) {
    const rendered = renderContentCanvas(
      defaultTheme(),
      {
        kind,
        settings: {},
        content: { title: "Release", details },
        allContent: [],
        media: [],
      },
      "main",
    );
    assert.match(rendered.html, /data-release-preview="true"/);
    assert.match(rendered.html, /My project/);
  }
  assert.throws(
    () =>
      validateDocument(
        {
          ...theme,
          templates: {
            ...theme.templates,
            home: {
              ...theme.templates.home,
              children: [
                { ...block, settings: { windowsUrl: "javascript:bad()" } },
              ],
            },
          },
        },
        true,
      ),
    /download link/i,
  );
  await assert.rejects(
    () =>
      validateDetails(
        { prepare: () => ({ first: async () => null }) },
        {
          contentBlocks: [
            { ...block, settings: { iosUrl: "javascript:bad()" } },
          ],
        },
      ),
    /download link/i,
  );
});

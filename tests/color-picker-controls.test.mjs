import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import {
  hexToHsv,
  hsvToHex,
  normalizeHex,
} from "../shared/pickers/color-math.ts";

class EventEmitter {
  values = [];
  emit(value) {
    this.values.push(value);
  }
}
class PickerBase {
  settings = {};
  changes = [];
  set(key, value) {
    this.settings[key] = value;
    this.changes.push({ key, value });
  }
  number(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
}
function component(file, name) {
  const source = readFileSync(
    new URL(`../shared/pickers/${file}.component.ts`, import.meta.url),
    "utf8",
  );
  const body = source
    .slice(source.indexOf(`export class ${name}`))
    .replace(/@(Input|Output|ViewChild)\([^)]*\)\s*/g, "");
  const output = ts.transpileModule(body, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const exports = {};
  new Function(
    "exports",
    "EventEmitter",
    "PickerBase",
    "hexToHsv",
    "hsvToHex",
    "normalizeHex",
    output,
  )(exports, EventEmitter, PickerBase, hexToHsv, hsvToHex, normalizeHex);
  return new exports[name]();
}

test("gradient stops add on the rail, edit independently and delete without removing the last two", () => {
  const gradient = component("gradient-picker", "GradientPickerComponent");
  gradient.settings.backgroundGradient = {
    stops: [
      { color: "#ff000000", position: 0 },
      { color: "#0000ff", position: 100 },
    ],
  };
  gradient.rail = {
    nativeElement: {
      clientLeft: 1,
      clientWidth: 100,
      getBoundingClientRect: () => ({ left: 10 }),
      setPointerCapture() {},
      hasPointerCapture: () => false,
    },
  };
  const pointer = {
    button: 0,
    pointerId: 1,
    clientX: 61,
    target: { closest: () => null },
    preventDefault() {},
  };
  gradient.startStopDrag(pointer);
  gradient.endStopDrag({ ...pointer, type: "pointerup" });
  assert.equal(gradient.stops.length, 3);
  assert.equal(gradient.selected, 2);
  assert.deepEqual(gradient.active, { color: "#0000ff80", position: 50 });
  gradient.editStop(1, "color", "#abc");
  assert.equal(gradient.active.color, "#abc");
  gradient.editStop(1, "position", 70);
  assert.equal(gradient.active.position, 70);
  gradient.editStop(1, "position", null);
  assert.equal(gradient.active.position, 70);
  let prevented = false,
    stopped = false;
  gradient.moveStopWithKey(
    {
      key: "Delete",
      preventDefault() {
        prevented = true;
      },
      stopPropagation() {
        stopped = true;
      },
    },
    2,
  );
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.equal(gradient.stops.length, 2);
  gradient.removeStop(0);
  assert.equal(gradient.stops.length, 2);
});
test("wheel coordinates and selected brightness follow the actual HSV color and survive black", () => {
  const wheel = component("color-wheel", "ColorWheelComponent");
  wheel.value = "#ff0000";
  assert.equal(wheel.markerX, 50);
  assert.equal(wheel.markerY, 6);
  wheel.value = "#00ff00";
  assert.ok(wheel.markerX > 88);
  assert.equal(wheel.markerY, 72);
  wheel.value = "#0000ff";
  assert.ok(wheel.markerX < 12);
  assert.ok(Math.abs(wheel.markerY - 72) < 1e-9);
  wheel.value = "#008000";
  assert.equal(wheel.brightness, 50);
  wheel.setBrightness(0);
  wheel.value = wheel.valueChange.values.at(-1);
  assert.equal(wheel.value, "#000000");
  wheel.setBrightness(50);
  assert.equal(wheel.valueChange.values.at(-1), "#008000");
});
test("color hue thumb stays at 360 rather than jumping to zero and RGB inputs emit whole bytes", () => {
  const color = component("color-picker", "ColorPickerComponent");
  color.value = "#00ff0080";
  color.setHue(360);
  color.value = color.valueChange.values.at(-1);
  assert.equal(color.value, "#ff000080");
  assert.equal(color.hue, 360);
  assert.equal(color.alpha, 50);
  color.setAlpha(25);
  color.value = color.valueChange.values.at(-1);
  assert.equal(color.hue, 360);
  color.value = "#0000ff";
  assert.equal(color.hue, 240);
  color.setChannel(0, 12.5);
  assert.equal(color.valueChange.values.at(-1), "#0d00ff");
});
test("gradient rail is left-to-right independent of preview angle or radial type", () => {
  const gradient = component("gradient-picker", "GradientPickerComponent");
  gradient.settings.backgroundGradient = {
    type: "linear",
    angle: 180,
    stops: [
      { color: "#ff0000", position: 0 },
      { color: "#00ff0080", position: 50 },
      { color: "#0000ff", position: 100 },
    ],
  };
  const rail = gradient.railPreview;
  assert.match(
    rail,
    /^linear-gradient\(to right, #ff0000 0%, #00ff0080 50%, #0000ff 100%\)/,
  );
  assert.match(rail, /repeating-conic-gradient/);
  gradient.settings.backgroundGradient.type = "radial";
  assert.match(gradient.preview, /^radial-gradient/);
  assert.equal(gradient.railPreview, rail);
  gradient.selected = 1;
  gradient.setHue(360);
  assert.equal(gradient.hue, 360);
  assert.equal(gradient.active.color, "#ff000080");
  gradient.setOpacity(25);
  assert.equal(gradient.hue, 360);
  gradient.selected = 2;
  assert.equal(gradient.hue, 240);
  gradient.rail = {
    nativeElement: {
      getBoundingClientRect: () => ({ left: 10, width: 102 }),
      clientLeft: 1,
      clientWidth: 100,
    },
  };
  assert.equal(gradient.positionAt(11), 0);
  assert.equal(gradient.positionAt(61), 50);
  assert.equal(gradient.positionAt(111), 100);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Exercise the controlled-input logic without starting Angular or a DOM.
function unitInput() {
  const source = readFileSync(
    new URL("../shared/pickers/unit-input.component.ts", import.meta.url),
    "utf8",
  );
  const body = source
    .slice(source.indexOf("export class UnitInputComponent"))
    .replace(/@(Input|Output)\(\)\s*/g, "");
  const output = ts.transpileModule(body, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const exports = {};
  class EventEmitter {
    values = [];
    emit(value) {
      this.values.push(value);
    }
  }
  new Function("exports", "EventEmitter", output)(exports, EventEmitter);
  return new exports.UnitInputComponent();
}
test("unit controls preserve zero, numeric strings, fractional units and Auto clearing", () => {
  const input = unitInput();
  input.fallback = 16;
  for (const [value, amount, unit] of [
    [0, 0, "px"],
    ["0", 0, "px"],
    ["24", 24, "px"],
    [".5rem", 0.5, "rem"],
    ["-1.5em", -1.5, "em"],
  ]) {
    input.value = value;
    assert.equal(input.amount, amount);
    assert.equal(input.unit, unit);
  }
  input.allowAuto = true;
  input.value = "auto";
  input.changeAmount(0);
  assert.deepEqual(input.valueChange.values, [0]);
  input.changeAmount(null);
  assert.equal(input.valueChange.values.at(-1), "auto");
  input.allowAuto = false;
  const count = input.valueChange.values.length;
  input.changeAmount(null);
  input.changeAmount("");
  input.changeAmount(NaN);
  assert.equal(input.valueChange.values.length, count);
});
test("animation timing units convert seconds and milliseconds without changing duration", () => {
  const input = unitInput();
  input.kind = "time";
  input.max = 3000;
  input.value = 500;
  input.changeUnit("s");
  assert.equal(input.valueChange.values.at(-1), "0.5s");
  input.value = "0.5s";
  input.changeUnit("ms");
  assert.equal(input.valueChange.values.at(-1), 500);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AGENTS, argv, command, message, parseModels, parseYamlMaps, validModel } from "./core.js";

test("builds each agent's command", () => {
  assert.deepEqual(argv({ agent: "claude", model: "opus", effort: "high" }), ["claude", "--model", "opus", "--effort", "high"]);
  assert.deepEqual(argv({ agent: "hermes", model: "x/y", effort: "low" }), ["hermes", "chat", "--model", "x/y", "--reasoning", "low"]);
  assert.deepEqual(argv({ agent: "opencode", model: "a/b", effort: "" }), ["opencode", "mini", "--model", "a/b"]);
  assert.deepEqual(argv({ agent: "claude", model: "", effort: "" }), ["claude"]);
});

test("leaves out an effort the agent does not support", () => {
  assert.deepEqual(argv({ agent: "cursor", model: "auto", effort: "high" }), ["cursor-agent", "--model", "auto"]);
});

test("rejects unknown agents and quotes shell characters", () => {
  assert.throws(() => argv({ agent: "nope" }));
  assert.equal(command({ agent: "claude", model: "opus[1m];ls" }), "claude --model 'opus[1m];ls'");
  assert.equal(command({ agent: "claude", model: "a'b" }), "claude --model 'a'\\''b'");
});

test("accepts one-word models only", () => {
  for (const ok of ["", "opus", "opencode-go/glm-5.4"]) assert.ok(validModel(ok), ok);
  for (const bad of ["--yolo", "opus --yolo", " "]) assert.ok(!validModel(bad), bad);
});

test("reads model lists", () => {
  const cursor = "\x1b[2K\x1b[GLoading models…\n\x1b[2K\x1b[1A\x1b[2K\x1b[GAvailable models\n\nauto - Auto  (current, default)\ngpt-5.2 - GPT-5.2\n";
  assert.deepEqual(parseModels("cursor", cursor), ["auto", "gpt-5.2"]);
  assert.deepEqual(parseModels("opencode", "opencode/big-pickle\nsome notice here\n"), ["opencode/big-pickle"]);
});

test("reads the real projects.yaml, with usable defaults", () => {
  const y = parseYamlMaps(readFileSync(new URL("../../projects.yaml", import.meta.url), "utf8"));
  assert.ok(Object.keys(y.projects).length > 0);
  for (const p of Object.values(y.projects)) assert.ok(p.path);
  for (const role of ["coordinator", "developer", "reviewer"]) {
    const d = y.defaults[role];
    assert.ok(AGENTS[d.agent], role);
    assert.ok(!d.effort || AGENTS[d.agent].efforts.includes(d.effort), role);
  }
  assert.throws(() => parseYamlMaps("a:\n  - b"));
});

test("writes the coordinator's first message", () => {
  const c = { agent: "claude", model: "sonnet", effort: "medium" };
  assert.equal(
    message({ task: " Fix it\nnow ", project: "togok", developer: c, reviewer: { ...c, model: "opus" }, workers: 2 }),
    "Project: togok\nDeveloper command: claude --model sonnet --effort medium\nReviewer command: claude --model opus --effort medium\nMax parallel workers: 2\n\nTask:\nFix it\nnow",
  );
});

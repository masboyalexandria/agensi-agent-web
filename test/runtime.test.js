import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateNetwork, catalogSearch, runDemoTurn } from "../runtime.js";

const network = JSON.parse(readFileSync(new URL("../agensi_skill_finder.json", import.meta.url)));
const catalog = JSON.parse(readFileSync(new URL("../skills.json", import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL("../agent-manifest.json", import.meta.url)));

test("published network validates and manifest points at it", () => {
  assert.deepEqual(validateNetwork(network), []);
  assert.equal(manifest.networks[0].front_agent, network.metadata.front_agent);
});

test("validator rejects a broken network (unknown front agent)", () => {
  const broken = structuredClone(network);
  broken.metadata.front_agent = "ghost";
  assert.ok(validateNetwork(broken).some((e) => e.includes("ghost")));
});

test("catalog search finds the right skill and invents nothing", () => {
  assert.equal(catalogSearch(catalog, "review my code for bugs")[0].id, "code-review-lite");
  assert.equal(catalogSearch(catalog, "refund after price drop")[0].id, "refund-evidence-builder-lite");
  assert.deepEqual(catalogSearch(catalog, "underwater basket weaving"), []);
});

test("demo turn delegates concierge -> scout -> explainer and recommends one skill", () => {
  const out = runDemoTurn(network, catalog, "write tests for my module");
  assert.equal(out.ok, true);
  assert.match(out.reply, /Test Generator Pro/);
  assert.deepEqual(out.trace.map((t) => t.agent), ["skill_concierge", "skill_scout", "skill_explainer", "skill_concierge"]);
});

test("no-match turn stays honest and lists categories", () => {
  const out = runDemoTurn(network, catalog, "underwater basket weaving");
  assert.match(out.reply, /No catalog skill matches/);
});

// Agensi Agent Web — browser runtime for the published agent network.
// Implements the runtime duties the Open Agentic Web MVP spec asks for:
// parse + validate the network before any model call, run the front agent,
// dispatch the catalog_search tool, bound execution, and fail closed.
// Two inference modes:
//   - "offline-demo" (default): deterministic routing over the public catalog,
//     so any visitor or judge sees the network work with no key and no cost.
//     It is labeled as demo mode in the UI; it never invents catalog entries.
//   - BYOK: visitor supplies an OpenAI-compatible endpoint + key (kept in the
//     visitor's browser only). The same network definition drives the model.

export function validateNetwork(network) {
  const errors = [];
  if (!network || typeof network !== "object") return ["network is not an object"];
  const agents = network.tools;
  if (!Array.isArray(agents) || agents.length === 0) errors.push("network.tools must be a non-empty array");
  const names = new Set();
  for (const a of agents || []) {
    if (!a.name) errors.push("an agent is missing its name");
    else if (names.has(a.name)) errors.push(`duplicate agent name: ${a.name}`);
    else names.add(a.name);
    if (!a.function?.description) errors.push(`agent ${a.name || "?"} is missing function.description`);
  }
  const front = network.metadata?.front_agent;
  if (!front) errors.push("metadata.front_agent is required");
  else if (!names.has(front)) errors.push(`front_agent ${front} is not defined in tools`);
  for (const a of agents || []) {
    for (const t of a.tools || []) {
      if (typeof t === "string" && !names.has(t)) errors.push(`agent ${a.name} references unknown agent ${t}`);
    }
  }
  return errors;
}

export function catalogSearch(catalog, query) {
  const q = String(query || "").toLowerCase();
  const words = q.split(/[^a-z0-9]+/).filter(Boolean);
  const scored = (catalog.skills || []).map((s) => {
    let score = 0;
    for (const w of words) {
      if (s.keywords.some((k) => k.includes(w) || w.includes(k))) score += 2;
      if (s.does.toLowerCase().includes(w)) score += 1;
      if (s.category.toLowerCase().includes(w)) score += 1;
    }
    return { skill: s, score };
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.skill);
}

function explain(skill) {
  return `${skill.name} (${skill.category}): ${skill.does} You give it: ${skill.inputs}. You get: ${skill.outputs}. Install: ${skill.install}`;
}

// Deterministic front-agent turn for offline-demo mode. Mirrors the published
// instructions: delegate discovery to skill_scout, explanation to
// skill_explainer, present one primary recommendation + at most one alternative,
// and never invent a skill the catalog did not return.
export function runDemoTurn(network, catalog, userText, maxSteps = 4) {
  const errors = validateNetwork(network);
  if (errors.length) return { ok: false, reply: `Network failed validation: ${errors.join("; ")}`, trace: [] };

  const trace = [{ agent: "skill_concierge", action: "received request" }];
  let steps = 0;
  const text = String(userText || "").trim();
  if (!text) {
    return { ok: true, reply: "Tell me the job you need done — for example 'review my code' or 'get a price-drop refund' — and I will find the right skill.", trace };
  }

  if (++steps > maxSteps) return { ok: false, reply: "Execution bound reached.", trace };
  trace.push({ agent: "skill_scout", action: `catalog_search("${text}")` });
  const matches = catalogSearch(catalog, text);

  if (matches.length === 0) {
    const cats = [...new Set(catalog.skills.map((s) => s.category))].join(", ");
    return { ok: true, reply: `No catalog skill matches that yet. Current categories: ${cats}. Try describing the job with one of those words.`, trace };
  }

  if (++steps > maxSteps) return { ok: false, reply: "Execution bound reached.", trace };
  trace.push({ agent: "skill_explainer", action: `explain(${matches[0].id})` });
  let reply = `Best match — ${explain(matches[0])}`;
  if (matches[1]) reply += `\nAlso relevant: ${matches[1].name} — install: ${matches[1].install}`;
  trace.push({ agent: "skill_concierge", action: "presented recommendation" });
  return { ok: true, reply, trace, matches: matches.map((m) => m.id) };
}

// BYOK mode: same network, model-driven. The front agent's instructions and the
// catalog search results ground the model; the key never leaves the browser.
export async function runByokTurn(network, catalog, userText, { endpoint, apiKey, model }) {
  const errors = validateNetwork(network);
  if (errors.length) return { ok: false, reply: `Network failed validation: ${errors.join("; ")}`, trace: [] };
  const matches = catalogSearch(catalog, userText);
  const front = network.tools.find((a) => a.name === network.metadata.front_agent);
  const res = await fetch(`${endpoint.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: `${front.instructions}\nCatalog matches (only recommend from these): ${JSON.stringify(matches)}` },
        { role: "user", content: userText },
      ],
    }),
  });
  if (!res.ok) return { ok: false, reply: `Router error: HTTP ${res.status}. The demo mode still works without a key.`, trace: [] };
  const data = await res.json();
  return { ok: true, reply: data.choices?.[0]?.message?.content || "(empty reply)", trace: [{ agent: "skill_concierge", action: "BYOK model turn" }], matches: matches.map((m) => m.id) };
}

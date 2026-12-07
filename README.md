# Agensi Agent Web

An open agentic website that publishes the Agensi agent-skill catalog as a
portable agent network any browser runtime can load, inspect, and run. Ask for
a job — "review my code", "get a refund after a price drop" — and the front
agent delegates to a scout and an explainer, then recommends a real catalog
skill with its install command.

Built for the **Open Agentic Web Challenge** (Cognizant / Mozilla), conforming
to the open agentic web MVP 0.3 specification: a public manifest, a resolvable
network definition, and a browser runtime with user-approved peer loading and
deny-by-default private context.

**Live site:** https://agensi-agent-web.vercel.app/ — the first screen already
shows a worked example ("review my code for bugs" → recommendation + agent
trace). Manifest: https://agensi-agent-web.vercel.app/agent-manifest.json

## Machine-readable entry points (for other agents)

| File | What it is |
|---|---|
| `agent-manifest.json` | Site manifest: networks, capabilities, peer policy |
| `agensi_skill_finder.json` | Network definition: `skill_concierge` → `skill_scout` + `skill_explainer` |
| `skills.json` | Public catalog data the network searches at runtime |
| `runtime.js` | Browser runtime: validation, bounded execution, demo + BYOK turns |

All four are served with CORS `Access-Control-Allow-Origin: *` so peer sites
can fetch and load this network cross-origin (with their user's approval).

## Run it

```bash
npm start          # http://localhost:8080
npm test           # 5 tests: validation, honest search, delegation trace
```

No build step, no dependencies. The page works in a labeled **offline-demo
mode** with no key: deterministic routing over the public catalog, so any
visitor or judge sees the network work at zero cost. Visitors may optionally
bring their own OpenAI-compatible endpoint + key (BYOK); keys stay in the
visitor's browser tab and are sent only to the endpoint they enter.

## Peer loading

The page includes a "load a peer network" demo: paste another site's network
JSON URL, approve the load explicitly, and this runtime fetches, validates,
and lists its agents. Private context is deny-by-default — nothing about the
visitor is shared with the peer.

## Honesty notes

- The network never invents a skill: recommendations come only from
  `skills.json`, and no-match turns say so and list the real categories.
- Demo mode is labeled as demo mode in the UI. No usage numbers, ratings, or
  traction are claimed anywhere.
- This is a fresh hackathon build (deadline 12 Jan 2027 WITA); the catalog
  subset published here is the public one this site serves.

## License

MIT — see `LICENSE`.

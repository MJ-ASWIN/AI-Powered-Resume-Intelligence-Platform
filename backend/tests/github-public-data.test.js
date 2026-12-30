const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const { fetchPublicRepoInfo, enrichGraphWithPublicData } = require("../src/services/graph/githubEnrichment.service");

test("private repository data returned by an authenticated API is not exposed", async () => {
  const mocked = mock.method(globalThis, "fetch", async () => ({ ok: true, status: 200, json: async () => ({ private: true, name: "secret", description: "private details" }) }));
  try {
    assert.deepEqual(await fetchPublicRepoInfo("private-test-owner", "secret"), { notFound: true, isPublic: false });
    const graph = { nodes: [], edges: [] };
    assert.equal((await enrichGraphWithPublicData(graph, "https://github.com/private-test-owner/secret")).enrichedCount, 0);
    assert.equal(graph.nodes.length, 0);
  } finally { mocked.mock.restore(); }
});

test("a public repo is metadata evidence, not proof of individual contribution", async () => {
  const mocked = mock.method(globalThis, "fetch", async () => ({ ok: true, status: 200, json: async () => ({
    private: false, name: "demo", owner: { login: "public-test-owner" }, language: "Java",
  }) }));
  try {
    const graph = { nodes: [{ id: "candidate", type: "Candidate", label: "Alex" }], edges: [] };
    assert.equal((await enrichGraphWithPublicData(graph, "https://github.com/public-test-owner/demo")).enrichedCount, 1);
    const association = graph.edges.find(e => e.source === "candidate");
    assert.equal(association.metadata.contributionVerified, false);
  } finally { mocked.mock.restore(); }
});

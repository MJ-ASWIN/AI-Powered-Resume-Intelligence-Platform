const { test } = require("node:test");
const assert = require("node:assert/strict");
const { groundExtractedGraph } = require("../src/services/graph/evidenceGrounding.service");

const node = (id, type, label, quote) => ({
  id, type, label, status: "verified", confidence: 1, properties: { years: 20 },
  provenance: { sourcePassage: quote, sourceDocument: "resume", evidenceStatus: "verified_by_simulation" },
});
const edge = (source, target, type, sourcePassage) => ({
  id: source + target, source, target, type, weight: 1, provenance: { sourcePassage },
});
test("rejects invented facts, wrong-source quotes and unsupported labels; never trusts model verification", () => {
  const graph = { nodes: [
    node("c", "Candidate", "Fake Name", "Fake Name"),
    node("java", "Skill", "Java", "Built with Java"),
    node("fake", "Skill", "Kubernetes", "Built with Kubernetes"),
    node("wrong", "Skill", "Docker", "Docker required"),
    node("label", "Skill", "AWS", "Built with Java"),
  ], edges: [edge("c", "java", "SIMULATION_OBSERVED_PERFORMANCE", "Built with Java")] };
  const result = groundExtractedGraph(graph, { candidateName: "Alex", resumeText: "Alex\nBuilt with Java", jobDescription: "Docker required" });
  assert.deepEqual(result.nodes.map(n => n.id), ["c", "java"]);
  assert.equal(result.nodes[0].label, "Alex");
  assert.equal(result.nodes[1].status, "unverified_claim");
  assert.equal(result.nodes[1].provenance.evidenceStatus, "claimed");
  assert.equal(result.nodes[1].properties.years, undefined);
  assert.equal(result.edges.length, 0);
  assert.equal(result.stats.verifiedCount, 0);
});

test("exact source matches tolerate whitespace and case, but Java is not JavaScript", () => {
  const graph = { nodes: [
    node("c", "Candidate", "Alex", "Alex"),
    node("java", "Skill", "Java", "BUILT WITH JAVA"),
    node("js", "Skill", "JavaScript", "Built with JavaScript"),
    node("req", "JobRequirement", "JS", "JavaScript required"),
  ], edges: [
    edge("java", "req", "SKILL_MATCHES_REQUIREMENT", "JavaScript required"),
    edge("js", "req", "SKILL_MATCHES_REQUIREMENT", "JavaScript required"),
  ] };
  const result = groundExtractedGraph(graph, { resumeText: "Alex Built   with Java. Built with JavaScript", jobDescription: "JavaScript required", candidateName: "Alex" });
  assert.deepEqual(result.edges.map(e => e.source), ["js"]);
  assert.equal(result.stats.coverageScore, 100);
  assert.equal(result.nodes.find(n => n.id === "java").status, "unverified_claim");
  assert.equal(result.nodes.find(n => n.id === "req").label, "JavaScript required");
  assert.equal(result.stats.verifiedCount, 0);
});

test("empty or invented edges and job requirements are removed or marked missing", () => {
  const graph = { nodes: [
    node("c", "Candidate", "Alex", "Alex"),
    node("p", "Project", "Portfolio", "Portfolio"),
    node("r", "JobRequirement", "SQL", "SQL required"),
    node("fake", "JobRequirement", "Ruby", "Ruby required"),
  ], edges: [edge("c", "p", "CANDIDATE_WORKED_ON_PROJECT", "worked with Fortune 500")] };
  const result = groundExtractedGraph(graph, { resumeText: "Alex Portfolio", jobDescription: "SQL required", candidateName: "Alex" });
  assert.equal(result.nodes.some(n => n.id === "fake"), false);
  assert.equal(result.edges.length, 0);
  assert.equal(result.stats.gapCount, 1);
  assert.equal(result.stats.coverageScore, 0);
});

// Literal provenance audit. Matching text is a source claim, never independent verification.
function normalize(value) {
  return typeof value === "string" ? value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase() : "";
}
function contains(source, passage) {
  const quote = normalize(passage);
  return Boolean(quote && normalize(source).includes(quote));
}
function containsTerm(source, label) {
  const term = normalize(label);
  if (!term) return false;
  const escaped = term.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9_])${escaped}(?=$|[^a-z0-9_])`, "i").test(normalize(source));
}
const safeTypes = new Set(["CANDIDATE_WORKED_ON_PROJECT", "PROJECT_USES_TECHNOLOGY",
  "PROJECT_DEMONSTRATES_SKILL", "CANDIDATE_CLAIMS_SKILL", "EMPLOYER_ASSOCIATED_WITH_ROLE",
  "SKILL_MATCHES_REQUIREMENT", "EVIDENCE_SUPPORTS_COMPETENCY"]);

function groundExtractedGraph(graph, { resumeText = "", jobDescription = "", candidateName = "Candidate" } = {}) {
  const nodes = [];
  const originalCandidate = graph.nodes.find(n => n.type === "Candidate");
  const candidateId = originalCandidate?.id || "candidate-primary";
  nodes.push({
    id: candidateId, type: "Candidate", label: candidateName || "Candidate", category: "general",
    status: "unverified_claim", confidence: 0.7, properties: {},
    provenance: { sourceDocument: "resume", sourcePassage: contains(resumeText, candidateName) ? candidateName : "",
      sourceUrl: "", evidenceStatus: "claimed", retrievalTimestamp: new Date() },
  });

  for (const node of graph.nodes) {
    if (node.type === "Candidate" || node.id === candidateId) continue;
    const requirement = node.type === "JobRequirement";
    const source = requirement ? jobDescription : resumeText;
    const quote = node.provenance?.sourcePassage;
    if (!contains(source, quote)) continue;
    if (!["Evidence", "JobRequirement"].includes(node.type) && !containsTerm(quote, node.label)) continue;
    const sourceUrl = node.provenance?.sourceUrl;
    const properties = requirement ? { fullRequirement: quote } : {};
    nodes.push({
      ...node, label: ["Evidence", "JobRequirement"].includes(node.type) ? quote.slice(0, 120) : node.label,
      status: requirement ? "missing" : "unverified_claim",
      confidence: Math.min(0.7, Number.isFinite(node.confidence) ? node.confidence : 0.7),
      properties: { ...properties, sourceGrounding: "literal_passage" },
      provenance: {
        sourceDocument: requirement ? "job_description" : "resume",
        sourcePassage: quote, sourceUrl: contains(source, sourceUrl) && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : "",
        evidenceStatus: "claimed", retrievalTimestamp: new Date(),
      },
    });
  }

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const edges = [];
  for (const edge of graph.edges) {
    const from = nodeMap.get(edge.source);
    const to = nodeMap.get(edge.target);
    if (!from || !to || !safeTypes.has(edge.type)) continue;
    const quote = edge.provenance?.sourcePassage;
    if (edge.type === "SKILL_MATCHES_REQUIREMENT") {
      const skill = from.type === "Skill" ? from : to.type === "Skill" ? to : null;
      const req = from.type === "JobRequirement" ? from : to.type === "JobRequirement" ? to : null;
      if (!skill || !req || !contains(jobDescription, quote) ||
          !containsTerm(req.provenance.sourcePassage, skill.label)) continue;
      skill.status = "matched";
      req.status = "matched";
    } else if (!contains(resumeText, quote)) {
      continue;
    }
    edges.push({ ...edge, weight: Math.min(0.7, Number.isFinite(edge.weight) ? edge.weight : 0.7),
      metadata: { sourceGrounding: "literal_passage", relationshipStatus: "inferred" },
      provenance: { sourcePassage: quote, timestamp: new Date() } });
  }
  const skills = nodes.filter(n => n.type === "Skill");
  const requirements = nodes.filter(n => n.type === "JobRequirement");
  const matched = requirements.filter(n => n.status === "matched").length;
  const coverageScore = requirements.length ? Math.round(matched / requirements.length * 100) : 0;
  return {
    targetRole: contains(jobDescription, graph.targetRole) || contains(resumeText, graph.targetRole)
      ? graph.targetRole : "Target role not specified",
    summary: "Source-backed resume claims and literal job-description matches. Relationships are inferred; independent verification requires additional evidence.",
    nodes, edges,
    stats: { nodeCount: nodes.length, edgeCount: edges.length, coverageScore,
      matchedSkillsCount: skills.filter(n => n.status === "matched").length,
      gapCount: requirements.length - matched, verifiedCount: 0 },
  };
}

module.exports = { groundExtractedGraph, containsTerm };

const priorities = { high: 0, medium: 1, low: 2 };
const normalized = value => String(value || "").trim().toLowerCase();
export function completedForResume(sessions, resumeId) {
  return (Array.isArray(sessions) ? sessions : []).filter(s =>
    s && String(s.resume?._id || s.resume || "") === String(resumeId) &&
    s.status === "completed" && Number.isFinite(s.finalReport?.overallScore));
}

export function buildPracticeRoadmap(gaps, sessions, resumeId) {
  const completed = completedForResume(sessions, resumeId);
  return (Array.isArray(gaps) ? gaps : []).filter(g => g && normalized(g.competencyName))
    .map(gap => {
      const previous = completed.filter(s => normalized(s.competencyTarget) === normalized(gap.competencyName))
        .sort((a,b) => String(b.finalReport.completedAt || b.createdAt || "").localeCompare(String(a.finalReport.completedAt || a.createdAt || "")));
      const lastScore = previous[0]?.finalReport.overallScore ?? null;
      const competency = gap.competencyName;
      return { ...gap, lastScore, attempts: previous.length, steps: [
        { title: "Study", task: `Review the fundamentals of ${competency}; explain two core concepts in your own words.`, minutes: 30 },
        { title: "Build", task: `Create a small practical demonstration of ${competency}; document one test and one trade-off.`, minutes: 60 },
        { title: "Practice", task: "Run a targeted simulation; compare the rubric feedback and record one improvement to try next.", minutes: 30 },
      ] };
    }).sort((a,b) => (priorities[a.severity] ?? 3) - (priorities[b.severity] ?? 3) ||
      (a.lastScore ?? -1) - (b.lastScore ?? -1) || a.competencyName.localeCompare(b.competencyName));
}

import test from "node:test";
import assert from "node:assert/strict";
import { completedForResume, buildPracticeRoadmap } from "../src/lib/practiceRoadmap.mjs";
const session = (resume, competencyTarget, score, status = "completed") => ({ resume, competencyTarget, status, finalReport: { overallScore: score } });
test("completed sessions are scoped to selected resume and include zero scores", () => {
  const sessions = [session("a", "Java", 0), session("b", "Java", 99), session("a", "Java", 60, "active"), session("a", "SQL", null)];
  assert.equal(completedForResume(sessions, "a").length, 1);
  assert.equal(completedForResume(sessions, "a")[0].finalReport.overallScore, 0);
});
test("roadmap prioritizes missing high-severity competencies, shows prior score and concrete steps", () => {
  const gaps = [{ competencyName: "SQL", severity: "medium" }, { competencyName: "Java", severity: "high" }];
  const roadmap = buildPracticeRoadmap(gaps, [session("a", "Java", 42), session("b", "SQL", 80)], "a");
  assert.deepEqual(roadmap.map(g => g.competencyName), ["Java", "SQL"]);
  assert.equal(roadmap[0].lastScore, 42);
  assert.equal(roadmap[1].lastScore, null);
  assert.equal(roadmap[0].steps.reduce((sum, step) => sum + step.minutes, 0), 120);
});

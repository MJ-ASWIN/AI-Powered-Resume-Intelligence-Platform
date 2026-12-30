import { useMemo } from "react";
import { reviewResume } from "../../lib/resumeReadiness.mjs";

export default function ReadinessReview({ content, jobDescription, onTargetRole }) {
  const review = useMemo(() => reviewResume(content, jobDescription), [content, jobDescription]);
  return <div className="insights-layout">
    <section className="editor-section">
      <div className="editor-section-heading">
        <div><h2>Resume readiness</h2><p className="muted">A live, transparent checklist for your current draft.</p></div>
        <div className="ats-score-row"><b>{review.score}<small>/100</small></b></div>
      </div>
      <progress value={review.score} max={100} aria-label="Resume checklist score" style={{ width: "100%", height: 14, accentColor: "var(--clay-purple, #7155d5)" }} />
      <p className="field-hint">Checklist v{review.version} · This is a content-completeness heuristic, not an employer ATS score or a hiring prediction.</p>
      {review.checks.map(check => <div className="improvement-row" key={check.label}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <b>{check.label}</b><span>{check.earned}/{check.possible} pts</span>
        </div>
        <p>{check.passed ? "Present in your draft." : check.suggestion}</p>
      </div>)}
    </section>
    <section className="editor-section">
      <div className="editor-section-heading">
        <div><h2>Technical keyword coverage</h2><p className="muted">Recognized terms in the target job description.</p></div>
        {review.coverage !== null && <div className="ats-score-row"><b>{review.coverage}<small>%</small></b></div>}
      </div>
      {!review.hasDescription && <><p className="muted">Add a target job description to compare technical terms.</p><button className="button button-secondary" onClick={onTargetRole}>Add job description</button></>}
      {review.hasDescription && review.coverage === null && <p className="muted">No terms from our current technical vocabulary were recognized. This does not mean the role has no requirements.</p>}
      {review.terms.length > 0 && <>
        <p>{review.matched} of {review.terms.length} recognized terms appear in your draft.</p>
        {[
          ["Referenced in project or experience", "referenced", "matched"],
          ["Listed elsewhere", "listed", ""],
          ["Not found in the draft", "not-found", "missing"],
        ].map(([label, status, style]) => <div className="skill-group" key={status}>
          <b>{label}</b>
          <div className="chip-wrap">
            {review.terms.filter(term => term.status === status).map(term => <span key={term.skill} className={`skill-chip ${style}`}>{term.skill}</span>)}
            {!review.terms.some(term => term.status === status) && <span className="muted">None</span>}
          </div>
        </div>)}
        <p className="field-hint">Uses a limited software-skills vocabulary and literal text matching. References are self-reported, not verified experience; synonyms, negation and job requirement importance are not inferred. Do not add skills you do not possess.</p>
      </>}
    </section>
  </div>;
}

import { useEffect, useMemo, useState } from "react";
import { buildPracticeRoadmap, completedForResume } from "../../lib/practiceRoadmap.mjs";
import { Link, useNavigate } from "react-router-dom";
import {
  Award, BookOpen, CheckCircle2, ChevronRight, Flame,
  Layers, Play, Sparkles, Target, Zap
} from "lucide-react";
import api from "../../lib/api";
import Gsap3DCard from "../../components/effects/Gsap3DCard";

export default function PracticePlanPage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [gaps, setGaps] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/resumes").then(({ data }) => {
      if (!active) return;
      const list = data.resumes || [];
      setResumes(list);
      setSelectedResumeId(list[0]?._id || "");
      if (!list.length) setLoading(false);
    }).catch(() => {
      if (active) { setError("Could not load resumes. Please refresh."); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedResumeId) return;
    const abort = new AbortController();
    setLoading(true);
    setError("");
    setGaps([]);
    setSessions([]);
    Promise.all([
      api.get(`/graph/resume/${selectedResumeId}/analysis`, { signal: abort.signal }),
      api.get("/simulations", { params: { resumeId: selectedResumeId }, signal: abort.signal }),
    ]).then(([graph, sim]) => {
      if (abort.signal.aborted) return;
      setGaps(graph.data.analysis?.gaps || []);
      setSessions(sim.data.sessions || []);
    }).catch(() => {
      if (!abort.signal.aborted) setError("Could not load this resume's practice data. Please refresh.");
    }).finally(() => {
      if (!abort.signal.aborted) setLoading(false);
    });
    return () => abort.abort();
  }, [selectedResumeId]);

  const handleResumeChange = newId => {
    setLoading(true);
    setGaps([]);
    setSessions([]);
    setSelectedResumeId(newId);
  };
  const completedSessions = useMemo(() => completedForResume(sessions, selectedResumeId), [sessions, selectedResumeId]);
  const roadmap = useMemo(() => buildPracticeRoadmap(gaps, sessions, selectedResumeId), [gaps, sessions, selectedResumeId]);

  return (
    <div className="page-wrap sim-page-layout">
      {/* Topbar Header */}
      <header className="topbar">
        <div>
          <span className="breadcrumb">
            <Link to="/">Workspace</Link> <span>/</span> Practice Plan
          </span>
          <h1>Personalized <em>Practice Roadmap</em></h1>
          <p>
            Targeted drills from your selected resume’s competency gaps and AI-evaluated practice history.
          </p>
        </div>

        {resumes.length > 1 && (
          <select
            value={selectedResumeId}
            onChange={e => handleResumeChange(e.target.value)}
            style={{ padding: "9px 14px", borderRadius: "12px", border: "1px solid #E2D9CC", background: "#FAF7F2", fontSize: "13px", fontWeight: "600" }}
          >
            {resumes.map(r => (
              <option key={r._id} value={r._id}>{r.title || "Resume"}</option>
            ))}
          </select>
        )}
      </header>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {/* Overview Cards */}
      <div className="stats-grid">
        <Gsap3DCard className="stat-card">
          <div className="stat-icon violet">
            <Target size={22} />
          </div>
          <span>Active Gaps</span>
          <b>{gaps.length}</b>
          <small>Unverified claims or missing requirements</small>
        </Gsap3DCard>

        <Gsap3DCard className="stat-card">
          <div className="stat-icon teal">
            <Award size={22} />
          </div>
          <span>Completed simulations</span>
          <b>{completedSessions.length}</b>
          <small>AI-evaluated practice sessions</small>
        </Gsap3DCard>

        <Gsap3DCard className="stat-card">
          <div className="stat-icon peach">
            <Zap size={22} />
          </div>
          <span>Avg Simulation Score</span>
          <b>
            {completedSessions.length
              ? Math.round(completedSessions.reduce((sum, s) => sum + s.finalReport.overallScore, 0) / completedSessions.length)
              : "—"}
            {completedSessions.length ? "/100" : ""}
          </b>
          <small>Multi-metric rubric rating</small>
        </Gsap3DCard>
      </div>

      {/* Target Competency Drills */}
      <section style={{ marginTop: "20px" }}>
        <div className="section-heading">
          <div>
            <span className="eyebrow" style={{ color: "var(--clay-teal)" }}>RECOMMENDED DRILLS</span>
            <h2>Priority Technical &amp; System Challenges</h2>
          </div>
        </div>

        {loading ? (
          <div className="app-loading" style={{ height: "200px" }}>
            <span className="spinner" /> Analyzing gaps…
          </div>
        ) : error ? <p className="muted">Practice recommendations are unavailable.</p> : !selectedResumeId ? <p className="muted">Create a resume to generate a practice roadmap.</p> : roadmap.length === 0 ? (
          <div style={{ padding: "30px", background: "var(--clay-card-bg)", borderRadius: "20px", border: "1px solid var(--clay-card-border)", textAlign: "center" }}>
            <CheckCircle2 size={36} color="#059669" style={{ margin: "0 auto 10px" }} />
            <h3 style={{ margin: "0 0 4px", fontSize: "17px", color: "var(--ink-primary)" }}>No gaps detected</h3>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-secondary)" }}>
              No gaps were returned for this graph. This is not proof that all competencies are verified.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "14px" }}>
            {roadmap.map((gap) => (
              <Gsap3DCard key={gap.id} className="clay-panel-card" style={{ padding: "20px 24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                      <span className="sim-badge orange" style={{ fontSize: "11px", padding: "2px 8px" }}>
                        {gap.severity} priority
                      </span>
                      <small style={{ color: "var(--ink-muted)", fontSize: "12px", textTransform: "uppercase", fontWeight: "700" }}>
                        {gap.category}
                      </small>
                    </div>
                    <h3 style={{ margin: "0 0 6px", fontSize: "17px", color: "var(--ink-primary)" }}>
                      {gap.competencyName}
                    </h3>
                    <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-secondary)", maxWidth: "680px" }}>
                      {gap.description}
                    </p>
                  </div>

                  <button
                    onClick={() => navigate(`/simulations?resumeId=${selectedResumeId}&competency=${encodeURIComponent(gap.competencyName)}&type=${gap.suggestedScenarioType || "production_outage"}`)}
                    className="button button-orange"
                    style={{ fontSize: "13px", padding: "10px 18px" }}
                  >
                    <Play size={15} /> Practice Drill <span>↗</span>
                  </button>
                </div>
              <div style={{ marginTop: 16 }}><p className="field-hint">{gap.attempts ? `${gap.attempts} completed practice attempt(s) · latest score ${gap.lastScore}/100` : "No completed practice attempts for this competency yet"}</p>
                  <ol style={{ paddingLeft: 20, display: "grid", gap: 8 }}>
                    {gap.steps.map(step => <li key={step.title}><b>{step.title} · {step.minutes} min</b> — {step.task}</li>)}
                  </ol></div>
              </Gsap3DCard>
            ))}
          </div>
        )}
      </section>

      {/* Completed Verification History */}
      {completedSessions.length > 0 && (
        <section style={{ marginTop: "28px" }}>
          <div className="section-heading">
            <div>
              <span className="eyebrow" style={{ color: "#059669" }}>PRACTICE HISTORY</span>
              <h2>Completed simulation performances</h2>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px", marginTop: "14px" }}>
            {completedSessions.map(cs => (
              <div
                key={cs._id}
                onClick={() => navigate(`/simulations/${cs._id}`)}
                style={{
                  background: "var(--clay-card-bg)",
                  border: "1px solid var(--clay-card-border)",
                  borderRadius: "18px",
                  padding: "18px 22px",
                  cursor: "pointer",
                  boxShadow: "var(--clay-shadow-sm)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="sim-badge teal" style={{ fontSize: "11px", padding: "3px 8px" }}>
                    Completed · {cs.difficulty}
                  </span>
                  <b style={{ fontSize: "18px", color: "var(--clay-teal)" }}>
                    {cs.finalReport.overallScore}/100
                  </b>
                </div>
                <h4 style={{ margin: 0, fontSize: "15px", color: "var(--ink-primary)" }}>
                  {cs.scenario?.title || cs.competencyTarget}
                </h4>
                <p style={{ margin: 0, fontSize: "12px", color: "var(--ink-secondary)" }}>
                  Verdict: <b>{cs.finalReport.verdict}</b>
                </p>
                {cs.finalReport.syncedToGraph && (
                  <small style={{ color: "#059669", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <CheckCircle2 size={12} /> Connected to Knowledge Graph
                  </small>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

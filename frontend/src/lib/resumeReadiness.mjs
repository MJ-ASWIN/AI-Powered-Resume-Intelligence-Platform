// Versioned, deterministic checklist. Not a prediction of an employer ATS.
export const READINESS_VERSION = "1.0";
const text = value => typeof value === "string" ? value.trim() : "";
const arr = value => Array.isArray(value) ? value : [];
const records = value => arr(value).filter(item => item && typeof item === "object");
const strings = value => arr(value).map(text).filter(Boolean);
const words = value => text(value).split(/\s+/).filter(Boolean).length;
const unique = values => [...new Set(values.map(v => v.toLowerCase()))];

const SKILLS = [
  "JavaScript", "TypeScript", "Java", "Python", "C++", "C#", ".NET", "Go", "Rust",
  "Kotlin", "Swift", "React", "Angular", "Vue", "Node.js", "Express", "Spring Boot",
  "Django", "Flask", "FastAPI", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "Linux", "Git",
  "GitHub Actions", "CI/CD", "REST API", "GraphQL", "Microservices", "Machine Learning",
  "PyTorch", "TensorFlow", "RAG", "LLM", "NLP", "Pandas", "NumPy", "Cybersecurity",
  "Penetration Testing", "Network Security", "SIEM", "Testing", "Jest", "Selenium",
];

function contains(value, skill) {
  // Boundary checks prevent Java/JavaScript and SQL/NoSQL false matches.
  const expression = skill.toLowerCase().replace(/[.*+?^$${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9_])${expression}(?=$|[^a-z0-9_])`, "i").test(value);
}

export function reviewResume(content = {}, jobDescription = "") {
  const profile = content && typeof content === "object" ? content : {};
  const projects = records(profile.projects);
  const experience = records(profile.experience);
  const skills = strings(profile.skills);
  const bullets = [...projects, ...experience].flatMap(entry => strings(entry.bullets));
  const projectEvidence = projects.some(entry => text(entry.name) && strings(entry.bullets).some(b => words(b) >= 5));
  const experienceEvidence = experience.some(entry => text(entry.role) && text(entry.company) && strings(entry.bullets).some(b => words(b) >= 5));
  const checks = [
    ["Name", 10, Boolean(text(profile.fullName)), "Add the name you use professionally."],
    ["Contact email", 10, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(profile.email)), "Add a valid contact email."],
    ["Professional summary", 15, words(profile.summary) >= 15, "Write a concise summary of at least 15 words describing your strengths and target role."],
    ["Skills section", 15, unique(skills).length >= 3, "List at least three distinct skills you can honestly demonstrate."],
    ["Experience or project detail", 25, projectEvidence || experienceEvidence, "Add a named project or role with a descriptive bullet; projects count equally."],
    ["Action and outcome detail", 15, bullets.some(b => words(b) >= 8), "Describe what you did and the outcome in a substantive bullet. Use numbers only when they are true."],
    ["Education or credentials", 10, records(profile.education).some(e => text(e.degree) && text(e.institution)) || strings(profile.certifications).length > 0, "Add relevant education or credentials when available."],
  ].map(([label, possible, passed, suggestion]) => ({ label, possible, earned: passed ? possible : 0, passed, suggestion }));
  const evidence = [
    ...projects.flatMap(entry => [text(entry.name), ...strings(entry.technologies), ...strings(entry.bullets)]),
    ...experience.flatMap(entry => [text(entry.role), ...strings(entry.bullets)]),
  ].join("\n");
  const claimed = [text(profile.summary), ...skills, ...strings(profile.certifications),
    ...records(profile.education).flatMap(entry => [text(entry.degree), ...strings(entry.details)])].join("\n");
  const description = text(jobDescription).slice(0, 10000);
  const terms = SKILLS.filter(skill => contains(description, skill)).map(skill => ({
    skill,
    status: contains(evidence, skill) ? "referenced" : contains(claimed, skill) ? "listed" : "not-found",
  }));
  const matched = terms.filter(term => term.status !== "not-found").length;
  return {
    version: READINESS_VERSION,
    score: checks.reduce((sum, check) => sum + check.earned, 0),
    checks,
    terms,
    coverage: terms.length ? Math.round(matched * 100 / terms.length) : null,
    matched,
    hasDescription: Boolean(description),
  };
}

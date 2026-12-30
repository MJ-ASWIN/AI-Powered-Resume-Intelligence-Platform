import test from "node:test";
import assert from "node:assert/strict";
import { reviewResume } from "../src/lib/resumeReadiness.mjs";

test("blank and malformed profiles do not manufacture a score or role fit", () => {
  assert.equal(reviewResume().score, 0);
  assert.equal(reviewResume(null).coverage, null);
  assert.equal(reviewResume({ skills: "Java", projects: [null] }).score, 0);
});

test("checklist points sum to 100; blank entries do not count", () => {
  const blank = reviewResume({ projects: [{ name: "", bullets: [""] }], education: [{}] });
  assert.equal(blank.score, 0);
  const profile = {
    fullName: "Alex", email: "alex@example.com",
    summary: "I design practical software solutions with a focus on maintainability, product quality, collaboration, testing and reliable delivery.",
    skills: ["Java", "SQL", "Docker"],
    projects: [{ name: "API", bullets: ["Built a tested web API that reduced duplicate data entry"], technologies: ["Java"] }],
    education: [{ degree: "Engineering", institution: "University" }],
  };
  const review = reviewResume(profile);
  assert.equal(review.score, 100);
  assert.equal(review.checks.reduce((sum, check) => sum + check.possible, 0), 100);
});

test("role coverage distinguishes project references from listed terms and missing terms", () => {
  const review = reviewResume({ skills: ["SQL"], projects: [{ technologies: ["Java"] }] }, "Java, JavaScript and SQL");
  assert.deepEqual(Object.fromEntries(review.terms.map(x => [x.skill, x.status])), {
    JavaScript: "not-found", Java: "referenced", SQL: "listed",
  });
  assert.equal(review.coverage, 67);
});

test("Java and SQL do not match JavaScript or NoSQL; punctuation skills work", () => {
  const review = reviewResume({ skills: ["JavaScript", "NoSQL", "C++"] }, "Java, SQL, C++ and C#");
  assert.deepEqual(Object.fromEntries(review.terms.map(x => [x.skill, x.status])), {
    Java: "not-found", "C++": "listed", "C#": "not-found", SQL: "not-found",
  });
});

test("no recognized terms is unavailable coverage, not zero or perfect", () => {
  const review = reviewResume({}, "Landscape design");
  assert.equal(review.hasDescription, true);
  assert.equal(review.coverage, null);
});

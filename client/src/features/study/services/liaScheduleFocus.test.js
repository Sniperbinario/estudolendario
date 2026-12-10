import test from "node:test";
import assert from "node:assert/strict";
import { buildIntelligentSchedule } from "./liaScheduleEngine.js";

const SUBJECTS = ["Língua Portuguesa", "Língua Inglesa", "Direito Administrativo", "Direito Constitucional", "Auditoria", "Estatística"];
const topics = SUBJECTS.flatMap((subject, s) => [1, 2, 3].map((n) => ({
  id: `m${s}-${n}`, subject, topic: `Tópico ${n}`, key: `${subject}|||Tópico ${n}`, block: "B1",
})));
const profiles = SUBJECTS.map((subject) => ({
  subject, difficulty: 3, priority: subject.startsWith("Língua") ? 5 : 3, theoryMinutes: 35, questionMinutes: 20,
}));

const scheduleWith = (extra) => buildIntelligentSchedule({
  topics,
  orderedTopicIds: topics.map((topic) => topic.id),
  subjectProfiles: profiles,
  weeklyHours: { Segunda: 2, Terça: 2, Quarta: 2, Quinta: 2, Sexta: 2, Sábado: 3, Domingo: 3 },
  startDate: "2026-12-10",
  endDate: "2026-12-16",
  ...extra,
});

const firstDaySubjects = (blocks) => new Set(blocks
  .filter((block) => block.data === blocks[0].data && block.activityType === "theory")
  .map((block) => block.nome));

test("chosen subjects open the plan instead of Português and Inglês", () => {
  const focusSubjects = ["Direito Administrativo", "Auditoria"];
  const { blocks } = scheduleWith({ focusSubjects, strategy: "prioridades", seed: 1 });
  const first = firstDaySubjects(blocks);
  focusSubjects.forEach((subject) => assert.ok(first.has(subject), `${subject} should be on day one`));
  const lastFocusIndex = (result) => {
    const theory = result.blocks.filter((block) => block.activityType === "theory");
    assert.equal(theory.filter((block) => focusSubjects.includes(block.nome)).length, 6, "every chosen topic is planned");
    return theory.map((block) => focusSubjects.includes(block.nome)).lastIndexOf(true);
  };
  const prioritized = lastFocusIndex({ blocks });
  const balanced = lastFocusIndex(scheduleWith({ seed: 1 }));
  assert.ok(prioritized < balanced, `chosen subjects should finish earlier (${prioritized} vs ${balanced})`);
});

test("a request not to start with Português and Inglês keeps them off day one", () => {
  const { blocks } = scheduleWith({ deferStartSubjects: ["Língua Portuguesa", "Língua Inglesa"], seed: 7 });
  const first = firstDaySubjects(blocks);
  assert.equal(first.has("Língua Portuguesa"), false);
  assert.equal(first.has("Língua Inglesa"), false);
});

test("different seeds produce different subject sequences", () => {
  const sequences = new Set([1, 2, 3, 4, 5, 6].map((seed) => scheduleWith({ seed }).blocks
    .filter((block) => block.activityType === "theory")
    .map((block) => block.nome)
    .join(">")));
  assert.ok(sequences.size > 1);
});

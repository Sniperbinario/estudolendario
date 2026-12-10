import test from "node:test";
import assert from "node:assert/strict";
import { buildIntelligentSchedule, validateIntelligentSchedule } from "./liaScheduleEngine.js";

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

test("dependencies between topics outside the planned week do not invalidate it", () => {
  const { blocks } = scheduleWith({
    seed: 3,
    dependencies: [{ topicId: "m5-3", requires: ["m5-2"] }],
    weeklyHours: { Segunda: 1, Terça: 0, Quarta: 0, Quinta: 0, Sexta: 0, Sábado: 0, Domingo: 0 },
  });
  assert.ok(blocks.length > 0);
  assert.equal(blocks.some((block) => block.topicId === "m5-3"), false);
});

test("repeated dependency entries for one topic are all respected", () => {
  const { blocks } = scheduleWith({
    seed: 2,
    endDate: "2026-12-31",
    dependencies: [{ topicId: "m2-1", requires: ["m3-3"] }, { topicId: "m2-1", requires: ["m4-3"] }],
  });
  const theory = blocks.filter((block) => block.activityType === "theory").map((block) => block.topicId);
  const dependent = theory.indexOf("m2-1");
  if (dependent >= 0) {
    assert.ok(theory.indexOf("m3-3") >= 0 && theory.indexOf("m3-3") < dependent);
    assert.ok(theory.indexOf("m4-3") >= 0 && theory.indexOf("m4-3") < dependent);
  }
});

test("validation still rejects a dependent topic planned before its prerequisite", () => {
  const blocks = [
    { data: "2026-12-14", nome: "A", tempo: 30, activityType: "theory", chave: "A|||2", topicId: "a2" },
    { data: "2026-12-15", nome: "A", tempo: 30, activityType: "theory", chave: "A|||1", topicId: "a1" },
  ];
  const result = validateIntelligentSchedule({
    blocks, topics: [], requireAllTopics: false, startDate: "2026-12-14",
    weeklyHours: { Segunda: 1, Terça: 1 }, dependencies: [{ topicId: "a2", requires: ["a1"] }],
  });
  assert.equal(result.valid, false);
});

test("different seeds produce different subject sequences", () => {
  const sequences = new Set([1, 2, 3, 4, 5, 6].map((seed) => scheduleWith({ seed }).blocks
    .filter((block) => block.activityType === "theory")
    .map((block) => block.nome)
    .join(">")));
  assert.ok(sequences.size > 1);
});

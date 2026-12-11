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

const dayTotals = (blocks) => {
  const totals = new Map();
  blocks.forEach((block) => totals.set(block.data, (totals.get(block.data) || 0) + block.tempo));
  return totals;
};
const weekdayHours = { Segunda: 2, Terça: 2, Quarta: 2, Quinta: 2, Sexta: 2, Sábado: 3, Domingo: 3 };
const capacityOf = (date) => weekdayHours[["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][new Date(`${date}T12:00:00`).getDay()]] * 60;

test("every study day is filled with the chosen hours (2h on weekdays, 3h on weekends)", () => {
  [1, 2, 3, 4, 5].forEach((seed) => {
    const { blocks } = scheduleWith({ seed });
    dayTotals(blocks).forEach((total, date) => {
      const capacity = capacityOf(date);
      assert.ok(total <= capacity, `${date} exceeds ${capacity} (${total})`);
      assert.ok(capacity - total < 10, `${date} left ${capacity - total} min empty (seed ${seed})`);
    });
  });
});

test("minutes are only held back for reviews that are really due", () => {
  const free = scheduleWith({ seed: 2 });
  assert.ok([...dayTotals(free.blocks).values()].some((total) => total > 96), "no hidden 20% reserve");
  const reserved = scheduleWith({ seed: 2, reservedMinutes: { "2026-12-10": 30 } });
  assert.ok(dayTotals(reserved.blocks).get("2026-12-10") <= 90);
});

test("reinforcement blocks fill spare time without repeating a topic key", () => {
  const { blocks } = scheduleWith({ seed: 4, weeklyHours: { ...weekdayHours, Quinta: 5 } });
  const keys = blocks.map((block) => `${block.chave}|${block.data}`);
  assert.equal(new Set(keys).size, keys.length, "block keys are unique");
  blocks.filter((block) => block.chave.includes("|||reinforce-")).forEach((block) => assert.equal(block.activityType, "questions"));
  const theory = blocks.filter((block) => block.activityType === "theory").map((block) => block.chave);
  assert.equal(new Set(theory).size, theory.length, "theory is never duplicated");
});

test("flashcards still fit when filling the day", () => {
  const { blocks } = scheduleWith({ seed: 5, includeFlashcards: true });
  assert.ok(blocks.some((block) => block.activityType === "flashcards"));
  dayTotals(blocks).forEach((total, date) => assert.ok(total <= capacityOf(date)));
});

test("subjects the learner dislikes never open any week, not just the first one", () => {
  const avoided = ["Língua Portuguesa", "Auditoria"];
  const many = SUBJECTS.flatMap((subject, s) => Array.from({ length: 20 }, (_, i) => i + 1).map((n) => ({
    id: `w${s}-${n}`, subject, topic: `Tópico ${n}`, key: `${subject}|||Tópico ${n}`, block: "B1",
  })));
  const { blocks } = buildIntelligentSchedule({
    topics: many,
    orderedTopicIds: many.map((topic) => topic.id),
    subjectProfiles: profiles,
    weeklyHours: weekdayHours,
    startDate: "2026-12-10",
    endDate: "2027-01-03",
    deferStartSubjects: avoided,
    seed: 11,
  });
  const weekOf = (date) => {
    const day = new Date(`${date}T12:00:00`);
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    return day.toISOString().slice(0, 10);
  };
  const opener = new Map();
  blocks.forEach((block) => {
    const week = weekOf(block.data);
    if (!opener.has(week) || block.data < opener.get(week)) opener.set(week, block.data);
  });
  assert.ok(opener.size >= 3, "the plan spans several weeks");
  opener.forEach((date, week) => {
    const subjectsThatDay = blocks.filter((block) => block.data === date && block.activityType === "theory").map((block) => block.nome);
    avoided.forEach((subject) => assert.equal(subjectsThatDay.includes(subject), false, `${subject} opened the week of ${week}`));
  });
  assert.ok(blocks.some((block) => block.nome === "Língua Portuguesa"), "avoided subjects are still studied later in the week");
});

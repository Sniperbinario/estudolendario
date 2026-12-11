const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, Number(value) || minimum));

function parseLocalDate(iso) {
  const [year, month, day] = String(iso).split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12);
}

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(iso, amount) {
  const date = parseLocalDate(iso);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

// Monday of the week that contains the date, used to detect the first study day of each week.
function weekStart(iso) {
  const date = parseLocalDate(iso);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toISODate(date);
}

function targetSubjectCount(minutes, available) {
  const desired = minutes <= 75 ? 2 : minutes <= 150 ? 3 : minutes <= 210 ? 3 : minutes <= 270 ? 4 : 5;
  return Math.max(1, Math.min(desired, available));
}

function seededRandom(seed) {
  let state = (Number(seed) || 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function orderSubjects({ subjects, profiles = new Map(), deferred = new Set(), focus = new Set(), seed = null }) {
  const random = seed == null ? () => 0 : seededRandom(seed);
  const jitter = new Map(subjects.map((subject) => [subject, random() * 1.5]));
  return [...subjects].sort((a, b) => {
    if (deferred.has(a) !== deferred.has(b)) return deferred.has(a) ? 1 : -1;
    if (focus.has(a) !== focus.has(b)) return focus.has(a) ? -1 : 1;
    const scoreA = (profiles.get(a)?.priority || 3) + jitter.get(a);
    const scoreB = (profiles.get(b)?.priority || 3) + jitter.get(b);
    return scoreB - scoreA;
  });
}

export function buildSubjectRotation(subjects, focus = new Set(), strategy = "equilibrado") {
  const focused = subjects.filter((subject) => focus.has(subject));
  const others = subjects.filter((subject) => !focus.has(subject));
  if (strategy !== "prioridades" || !focused.length || !others.length) return subjects;
  return others.flatMap((subject) => [...focused, subject]);
}

function normalizeProfiles(profiles = []) {
  return new Map(profiles.map((profile) => [profile.subject, {
    difficulty: clamp(profile.difficulty, 1, 5),
    priority: clamp(profile.priority, 1, 5),
    theoryMinutes: clamp(profile.theoryMinutes, 25, 55),
    questionMinutes: clamp(profile.questionMinutes, 15, 30),
    rationale: String(profile.rationale || ""),
  }]));
}

function makeBlock(task, date, weekday) {
  return {
    nome: task.subject,
    topico: task.topic,
    tempo: task.minutes,
    cor: task.block,
    chave: task.key,
    dia: weekday,
    data: date,
    activityType: task.activityType,
    activityLabel: task.activityLabel,
    reason: task.reason || "",
    reviewStage: task.reviewStage || null,
    topicId: task.id || null,
  };
}

function pickTask(queue, remaining, lastSubject, counts, subjectLimit, predicate = () => true) {
  const eligible = queue
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => task.minutes <= remaining && (counts.get(task.subject) || 0) < subjectLimit && predicate(task));
  const choice = eligible.find(({ task }) => !lastSubject || task.subject !== lastSubject);
  if (!choice) return null;
  queue.splice(choice.index, 1);
  return choice.task;
}


const THEORY_MAX_MINUTES = 55;
const QUESTION_MAX_MINUTES = 30;
const FILL_STEP = 5;
const MIN_FILL_BLOCK = 10;

function stretchLimit(block, soft) {
  const base = block.__base ?? block.tempo;
  if (block.activityType === "theory") return Math.min(THEORY_MAX_MINUTES, soft ? base + 10 : THEORY_MAX_MINUTES);
  if (block.activityType === "questions") return Math.min(QUESTION_MAX_MINUTES, soft ? base + 10 : QUESTION_MAX_MINUTES);
  return base;
}

// Grows theory/question blocks in small steps (round-robin) so the extra time is spread evenly.
function stretchBlocks(dayBlocks, remaining, soft) {
  let left = remaining;
  let grew = true;
  while (left >= FILL_STEP && grew) {
    grew = false;
    for (const block of dayBlocks) {
      if (left < FILL_STEP) break;
      if (block.tempo + FILL_STEP > stretchLimit(block, soft)) continue;
      block.tempo += FILL_STEP;
      left -= FILL_STEP;
      grew = true;
    }
  }
  return left;
}

function reinforcementSize(remaining) {
  if (remaining < MIN_FILL_BLOCK) return 0;
  if (remaining <= QUESTION_MAX_MINUTES) return remaining;
  return remaining - QUESTION_MAX_MINUTES < MIN_FILL_BLOCK ? remaining - MIN_FILL_BLOCK : QUESTION_MAX_MINUTES;
}

export function validateIntelligentSchedule({ blocks, topics, weeklyHours, startDate, dependencies = [], requireAllTopics = true }) {
  const errors = [];
  const theory = blocks.filter((block) => block.activityType === "theory");
  const expectedKeys = new Set(topics.map((topic) => topic.key));
  const theoryKeys = theory.map((block) => block.chave);
  const duplicateTheory = theoryKeys.filter((key, index) => theoryKeys.indexOf(key) !== index);
  if (duplicateTheory.length) errors.push("Há conteúdos teóricos repetidos.");
  if (requireAllTopics) expectedKeys.forEach((key) => {
    if (!theoryKeys.includes(key)) errors.push(`Conteúdo não planejado: ${key}`);
  });

  const byDate = new Map();
  blocks.forEach((block) => {
    if (!byDate.has(block.data)) byDate.set(block.data, []);
    byDate.get(block.data).push(block);
  });
  byDate.forEach((dayBlocks, date) => {
    const weekday = DAY_NAMES[parseLocalDate(date).getDay()];
    const capacity = Math.round((Number(weeklyHours[weekday]) || 0) * 60);
    const total = dayBlocks.reduce((sum, block) => sum + Number(block.tempo || 0), 0);
    if (total > capacity) errors.push(`${date} ultrapassa a disponibilidade em ${total - capacity} minutos.`);
    const concentrationBlocks = dayBlocks.filter((block) => block.activityType !== "flashcards");
    const distinctSubjects = new Set(concentrationBlocks.map((block) => block.nome));
    if (distinctSubjects.size > 1) {
      const perSubject = new Map();
      concentrationBlocks.forEach((block, index) => {
        perSubject.set(block.nome, (perSubject.get(block.nome) || 0) + 1);
        if (index && block.nome === concentrationBlocks[index - 1].nome) errors.push(`${date} repete a mesma matéria em sequência.`);
      });
      perSubject.forEach((count, subject) => {
        if (count > 2) errors.push(`${date} concentra atividades demais em ${subject}.`);
      });
    }
  });
  const theoryPosition = new Map(theory.map((block, index) => [block.topicId, index]));
  dependencies.forEach((dependency) => {
    if (!theoryPosition.has(dependency.topicId)) return;
    (dependency.requires || []).forEach((requiredId) => {
      if ((theoryPosition.get(requiredId) ?? Infinity) >= theoryPosition.get(dependency.topicId)) {
        errors.push(`Pré-requisito ${requiredId} aparece depois de ${dependency.topicId}.`);
      }
    });
  });
  if (blocks.some((block) => block.data < startDate)) errors.push("Há blocos antes da data inicial.");
  return { valid: errors.length === 0, errors };
}

export function buildIntelligentSchedule({
  topics,
  orderedTopicIds,
  subjectProfiles = [],
  complexTopicIds = [],
  dependencies = [],
  weeklyHours,
  startDate,
  endDate = null,
  level = "zero",
  includeFlashcards = false,
  deferStartSubjects = [],
  focusSubjects = [],
  strategy = "equilibrado",
  seed = null,
  reservedMinutes = {},
}) {
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const order = [...orderedTopicIds, ...topics.map((topic) => topic.id)]
    .filter((id, index, values) => topicById.has(id) && values.indexOf(id) === index);
  const profiles = normalizeProfiles(subjectProfiles);
  const complex = new Set(complexTopicIds);
  const prerequisites = new Map();
  dependencies.forEach((item) => {
    if (!prerequisites.has(item.topicId)) prerequisites.set(item.topicId, new Set());
    (item.requires || []).forEach((id) => prerequisites.get(item.topicId).add(id));
  });
  const queues = new Map();
  order.forEach((id) => {
    const topic = topicById.get(id);
    if (!queues.has(topic.subject)) queues.set(topic.subject, []);
    queues.get(topic.subject).push(topic);
  });
  const deferred = new Set(deferStartSubjects);
  const focus = new Set(focusSubjects);
  const subjects = orderSubjects({ subjects: [...queues.keys()], profiles, deferred, focus, seed });
  const rotation = buildSubjectRotation(subjects, focus, strategy);
  const completedTheory = new Set();
  const questionQueue = [];
  const reviewQueue = [];
  const studied = [];
  const reinforced = new Map();
  const blocks = [];
  let cursor = parseLocalDate(startDate);
  let subjectCursor = 0;
  let studyDayCount = 0;
  const studyDaysByWeek = new Map();
  let guard = 0;

  const hasPendingTheory = () => [...queues.values()].some((queue) => queue.length);
  while ((hasPendingTheory() || questionQueue.length) && guard < 3650) {
    guard += 1;
    const date = toISODate(cursor);
    if (endDate && date > endDate) break;
    const weekday = DAY_NAMES[cursor.getDay()];
    const fullCapacity = Math.round((Number(weeklyHours[weekday]) || 0) * 60);
    // Only time already committed to real, due reviews is held back; everything else is filled with study.
    const reviewReserve = Math.min(fullCapacity, Math.max(0, Number(reservedMinutes[date]) || 0));
    const capacity = fullCapacity - reviewReserve;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1, 12);
    if (capacity < 15) continue;

    const activeSubjects = subjects.filter((subject) => (queues.get(subject)?.length || 0) > 0 || questionQueue.some((task) => task.subject === subject));
    const subjectLimit = activeSubjects.length > 1 ? 2 : 4;
    const desiredSubjects = targetSubjectCount(capacity, Math.max(1, activeSubjects.length));
    const counts = new Map();
    const dayBlocks = [];
    let remaining = capacity;
    let lastSubject = "";

    const append = (task) => {
      if (!task || task.minutes > remaining) return false;
      dayBlocks.push(makeBlock(task, date, weekday));
      remaining -= task.minutes;
      counts.set(task.subject, (counts.get(task.subject) || 0) + 1);
      lastSubject = task.subject;
      return true;
    };

    const week = weekStart(date);
    const opensWeek = !studyDaysByWeek.get(week);
    const selectedSubjects = [];
    const hasAvailablePreferredSubject = subjects.some((subject) => {
      if (deferred.has(subject)) return false;
      const next = queues.get(subject)?.[0];
      const requirements = next ? prerequisites.get(next.id) : null;
      return Boolean(next && (!requirements || [...requirements].every((id) => completedTheory.has(id))));
    });
    for (let attempts = 0; attempts < rotation.length * 2 && selectedSubjects.length < desiredSubjects; attempts += 1) {
      const subject = rotation[subjectCursor % rotation.length];
      subjectCursor += 1;
      if (opensWeek && hasAvailablePreferredSubject && deferred.has(subject)) continue;
      const queue = queues.get(subject) || [];
      const next = queue[0];
      const requirements = next ? prerequisites.get(next.id) : null;
      const unlocked = !requirements || [...requirements].every((id) => completedTheory.has(id));
      if (next && unlocked && !selectedSubjects.includes(subject)) selectedSubjects.push(subject);
    }
    if (!selectedSubjects.length && hasPendingTheory()) {
      const fallback = subjects.find((subject) => (!opensWeek || !hasAvailablePreferredSubject || !deferred.has(subject)) && (queues.get(subject)?.length || 0) > 0);
      if (fallback) selectedSubjects.push(fallback);
    }

    const theoryTasks = [];
    selectedSubjects.forEach((subject) => {
      const topic = queues.get(subject)?.[0];
      if (!topic) return;
      const requirements = prerequisites.get(topic.id);
      if (requirements && ![...requirements].every((id) => completedTheory.has(id))) return;
      const profile = profiles.get(subject) || { difficulty: 3, priority: 3, theoryMinutes: 35, questionMinutes: 20, rationale: "" };
      let minutes = profile.theoryMinutes + (complex.has(topic.id) ? 5 : 0) + (level === "zero" && profile.difficulty >= 4 ? 5 : 0);
      minutes = clamp(minutes, 25, 55);
      theoryTasks.push({
        ...topic,
        key: topic.key,
        minutes,
        activityType: "theory",
        activityLabel: "Aprender conteúdo",
        reason: topic.reason || profile.rationale,
      });
    });

    while (theoryTasks.length) {
      const task = pickTask(theoryTasks, remaining, lastSubject, counts, subjectLimit);
      if (!task) break;
      if (!append(task)) break;
      queues.get(task.subject).shift();
      completedTheory.add(task.id);
      studied.push({ ...task, studiedOn: date });
      const profile = profiles.get(task.subject) || { questionMinutes: 20 };
      questionQueue.push({ ...task, key: `${task.key}|||questions`, minutes: profile.questionMinutes, activityType: "questions", activityLabel: "Resolver questões", dueDate: date });
      [
        [1, 10, "Revisar amanhã", "tomorrow"],
        [7, 15, "Revisar daqui a 7 dias", "week"],
        [30, 15, "Revisar daqui a 30 dias", "month"],
      ].forEach(([days, minutes, label, stage]) => reviewQueue.push({ ...task, key: `${task.key}|||review-${days}`, minutes, activityType: "review", activityLabel: label, reviewStage: stage, dueDate: addDays(date, days) }));
    }

    const readyQuestions = questionQueue.filter((task) => task.dueDate <= date);
    readyQuestions.forEach((task) => questionQueue.splice(questionQueue.indexOf(task), 1));
    while (readyQuestions.length) {
      const task = pickTask(readyQuestions, remaining, lastSubject, counts, subjectLimit);
      if (!task) break;
      append(task);
    }
    // A pending question block that is slightly too long still beats leaving the day without practice.
    if (remaining >= 15 && readyQuestions.length) {
      const index = readyQuestions.findIndex((task) => task.subject !== lastSubject && (counts.get(task.subject) || 0) < subjectLimit);
      if (index >= 0) {
        const [task] = readyQuestions.splice(index, 1);
        append({ ...task, minutes: Math.min(task.minutes, remaining) });
      }
    }
    questionQueue.push(...readyQuestions);

    if (includeFlashcards && studyDayCount % 3 === 2 && remaining >= 15 && dayBlocks.length) {
      const source = [...dayBlocks].reverse().find((block) => (counts.get(block.nome) || 0) < subjectLimit);
      if (source) append({ subject: source.nome, topic: source.topico, block: source.cor, key: `${source.chave}|||flashcards`, minutes: 15, activityType: "flashcards", activityLabel: "Treinar com flashcards" });
    }

    // Stretch blocks a little first, then add reinforcement questions on already studied topics, then stretch to the limits.
    if (dayBlocks.length) {
      dayBlocks.forEach((block) => { block.__base = block.tempo; });
      remaining = stretchBlocks(dayBlocks, remaining, true);
      for (let guardFill = 0; guardFill < 6 && reinforcementSize(remaining); guardFill += 1) {
        const focusBlocks = dayBlocks.filter((block) => block.activityType !== "flashcards");
        const daySubjects = new Set(focusBlocks.map((block) => block.nome));
        const lastFocus = focusBlocks.length ? focusBlocks[focusBlocks.length - 1].nome : "";
        const usedKeys = new Set(dayBlocks.map((block) => block.chave));
        const candidates = studied
          .map((task, index) => ({ task, index }))
          .filter(({ task }) => {
            if (usedKeys.has(`${task.key}|||reinforce-${date}`)) return false;
            if (daySubjects.size <= 1) return daySubjects.size === 0 || daySubjects.has(task.subject);
            return task.subject !== lastFocus && (counts.get(task.subject) || 0) < 2;
          })
          .sort((a, b) => (counts.get(a.task.subject) || 0) - (counts.get(b.task.subject) || 0)
            || (reinforced.get(a.task.key) || 0) - (reinforced.get(b.task.key) || 0)
            || b.index - a.index);
        const pick = candidates[0]?.task;
        if (!pick) break;
        const minutes = reinforcementSize(remaining);
        const review = pick.studiedOn < date;
        const block = makeBlock({
          ...pick,
          key: `${pick.key}|||reinforce-${date}`,
          minutes,
          activityType: "questions",
          activityLabel: review ? "Revisar com questões" : "Reforço de questões",
          reason: "",
        }, date, weekday);
        block.__base = minutes;
        dayBlocks.push(block);
        reinforced.set(pick.key, (reinforced.get(pick.key) || 0) + 1);
        counts.set(pick.subject, (counts.get(pick.subject) || 0) + 1);
        remaining -= minutes;
      }
      remaining = stretchBlocks(dayBlocks, remaining, false);
      dayBlocks.forEach((block) => { delete block.__base; });
    }

    if (dayBlocks.length) {
      blocks.push(...dayBlocks);
      studyDayCount += 1;
      studyDaysByWeek.set(week, (studyDaysByWeek.get(week) || 0) + 1);
    }
  }

  if (includeFlashcards && blocks.length && !blocks.some((block) => block.activityType === "flashcards")) {
    const dates = [...new Set(blocks.map((block) => block.data))];
    const candidate = dates.map((date) => {
      const dayBlocks = blocks.filter((block) => block.data === date);
      const source = dayBlocks.find((block) => block.activityType === "theory");
      const weekday = DAY_NAMES[parseLocalDate(date).getDay()];
      const capacity = Math.round((Number(weeklyHours[weekday]) || 0) * 60) - (Number(reservedMinutes[date]) || 0);
      const used = dayBlocks.reduce((sum, block) => sum + Number(block.tempo || 0), 0);
      if (!source) return null;
      let missing = 15 - (capacity - used);
      // Days are filled completely, so make room by trimming the largest blocks that can spare time.
      const shrinkable = dayBlocks
        .filter((block) => block.activityType === "theory" || block.activityType === "questions")
        .map((block) => ({ block, spare: block.tempo - (block.activityType === "theory" ? 25 : 15) }))
        .sort((a, b) => b.spare - a.spare);
      if (missing > 0 && shrinkable.reduce((sum, item) => sum + Math.max(0, item.spare), 0) < missing) return null;
      return { date, source, missing, shrinkable };
    }).find(Boolean);
    if (candidate) {
      let { missing } = candidate;
      candidate.shrinkable.forEach(({ block, spare }) => {
        if (missing <= 0 || spare <= 0) return;
        const cut = Math.min(spare, missing);
        block.tempo -= cut;
        missing -= cut;
      });
    }
    if (candidate) blocks.push({ ...candidate.source, data: candidate.date, chave: `${candidate.source.chave}|||flashcards`, tempo: 15, activityType: "flashcards", activityLabel: "Treinar com flashcards", reviewStage: null });
  }

  if (endDate) {
    const validation = validateIntelligentSchedule({ blocks, topics: topics.map((topic) => ({ ...topic, key: topic.key })), weeklyHours, startDate, dependencies, requireAllTopics: false });
    if (!validation.valid) throw new Error(`Cronograma inválido: ${validation.errors[0]}`);
    return { blocks, validation };
  }

  if (hasPendingTheory()) throw new Error("Não foi possível encaixar todos os conteúdos respeitando os pré-requisitos e a disponibilidade.");
  const result = validateIntelligentSchedule({ blocks, topics: topics.map((topic) => ({ ...topic, key: topic.key })), weeklyHours, startDate, dependencies });
  if (!result.valid) throw new Error(`O cronograma não passou na validação: ${result.errors[0]}`);
  return { blocks, validation: result };
}

export function groupScheduleByDate(blocks = []) {
  return blocks.reduce((grouped, block) => {
    if (!grouped[block.data]) grouped[block.data] = [];
    grouped[block.data].push(block);
    return grouped;
  }, {});
}


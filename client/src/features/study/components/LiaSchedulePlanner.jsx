import { useMemo, useState } from "react";
import { StudyIcon } from "./StudyIcon";
import HoursPicker from "./HoursPicker";
import { groupScheduleByDate } from "../services/liaScheduleEngine";
import { formatHours } from "../services/hoursFormat";
import "../styles/plan-builder.css";

const PLAN_LABEL = { diario: "Diário", semanal: "Semanal", mensal: "Mensal" };

const LEVELS = [
  ["zero", "Começando do zero", "Constrói a base antes de avançar."],
  ["intermediario", "Já estou estudando", "Equilibra base, prática e revisão."],
  ["reta_final", "Reta final", "Prioriza incidência, questões e pontos fracos."],
];

const STRATEGIES = [
  ["equilibrado", "Equilibrado"],
  ["peso_edital", "Peso do edital"],
  ["prioridades", "Priorizar escolhidas"],
  ["somente_prioridades", "Somente escolhidas"],
];

const AVOID_STORAGE_KEY = "lia-avoid-opening-subjects";

function loadAvoidedSubjects() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(AVOID_STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function formatDate(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
}

export default function LiaSchedulePlanner({ subjects, hours, weekdays, preview, loading, error, planType = "semanal", onHoursChange, onGenerate, onApprove, onDiscard }) {
  const [level, setLevel] = useState("zero");
  const [strategy, setStrategy] = useState("equilibrado");
  const [focusSubjects, setFocusSubjects] = useState([]);
  const [avoidOpening, setAvoidOpening] = useState(loadAvoidedSubjects);
  const [includeFlashcards, setIncludeFlashcards] = useState(false);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const weeklyHours = useMemo(() => Object.values(hours || {}).reduce((sum, value) => sum + (Number(value) || 0), 0), [hours]);
  const previewDays = useMemo(() => preview ? Object.entries(groupScheduleByDate(preview.blocks)).slice(0, 7) : [], [preview]);

  const toggleSubject = (subject) => setFocusSubjects((current) => current.includes(subject) ? current.filter((item) => item !== subject) : [...current, subject]);
  const toggleAvoided = (subject) => setAvoidOpening((current) => {
    const next = current.includes(subject) ? current.filter((item) => item !== subject) : [...current, subject];
    try { window.localStorage.setItem(AVOID_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  const avoidableSubjects = strategy === "somente_prioridades" ? subjects.filter((subject) => focusSubjects.includes(subject)) : subjects;
  const avoidOpeningSubjects = avoidOpening.filter((subject) => subjects.includes(subject));
  const generate = () => onGenerate({ level, strategy, focusSubjects, avoidOpeningSubjects, includeFlashcards, startDate, notes, planType });

  const needsSubjects = strategy.includes("prioridades");
  const studyDays = weekdays.filter((day) => (Number(hours?.[day]) || 0) > 0).length;
  // Tell the user why the button is disabled instead of leaving it silently grey.
  const blocker = weeklyHours < 0.5
    ? "Defina quantas horas você tem em pelo menos um dia."
    : needsSubjects && !focusSubjects.length
      ? "Escolha pelo menos uma matéria na estratégia."
      : null;
  const extrasCount = avoidOpeningSubjects.length + (includeFlashcards ? 1 : 0) + (notes.trim() ? 1 : 0);
  const levelLabel = LEVELS.find(([id]) => id === level)?.[1];
  const strategyLabel = STRATEGIES.find(([id]) => id === strategy)?.[1];

  return (
    <section className="lia-schedule plan-builder">
      <div className="pb-layout">
        <div className="pb-form">
          <section className="pb-step">
            <header className="pb-step__head"><b>1</b><div><h2>Seu momento</h2><p>Muda a profundidade e a ordem da trilha.</p></div></header>
            <div className="pb-levels" role="radiogroup" aria-label="Seu momento">
              {LEVELS.map(([id, label, description]) => (
                <button type="button" role="radio" aria-checked={level === id} key={id} className={level === id ? "is-active" : ""} onClick={() => setLevel(id)}>
                  <strong>{label}</strong><span>{description}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="pb-step">
            <header className="pb-step__head"><b>2</b><div><h2>Quanto tempo você tem</h2><p>Use os atalhos ou ajuste dia a dia, de 30 em 30 minutos.</p></div></header>
            <HoursPicker days={weekdays.map((day) => ({ key: day, label: day.slice(0, 3) }))} hours={hours} onChange={onHoursChange} />
          </section>

          <section className="pb-step">
            <header className="pb-step__head"><b>3</b><div><h2>Estratégia</h2><p>O critério principal para priorizar as matérias.</p></div></header>
            <div className="pb-chips" role="radiogroup" aria-label="Estratégia">
              {STRATEGIES.map(([id, label]) => <button type="button" role="radio" aria-checked={strategy === id} key={id} className={strategy === id ? "is-active" : ""} onClick={() => setStrategy(id)}>{label}</button>)}
            </div>
            {needsSubjects && (
              <div className="pb-subpanel">
                <p>{strategy === "somente_prioridades" ? "O cronograma terá apenas as matérias selecionadas." : "As selecionadas abrem o cronograma e aparecem com mais frequência; as demais entram no rodízio."}</p>
                <div className="pb-tags">{subjects.map((subject) => <button type="button" key={subject} aria-pressed={focusSubjects.includes(subject)} className={focusSubjects.includes(subject) ? "is-active" : ""} onClick={() => toggleSubject(subject)}>{subject}</button>)}</div>
              </div>
            )}
          </section>

          <details className="pb-step pb-more">
            <summary>
              <span className="pb-more__icon"><StudyIcon name="settings" size={16} /></span>
              <div><h2>Ajustes opcionais</h2><p>Matérias para não abrir a semana, flashcards e pedido para a LIA.</p></div>
              {extrasCount > 0 && <b className="pb-more__count">{extrasCount}</b>}
              <StudyIcon name="chevron" size={16} />
            </summary>
            <div className="pb-more__body">
              <div>
                <strong className="pb-label">Não abrir a semana com</strong>
                <small className="pb-help">Continuam no cronograma, só não entram na segunda-feira.</small>
                <div className="pb-tags pb-tags--avoid">{avoidableSubjects.map((subject) => <button type="button" key={subject} aria-pressed={avoidOpeningSubjects.includes(subject)} className={avoidOpeningSubjects.includes(subject) ? "is-active" : ""} onClick={() => toggleAvoided(subject)}>{subject}</button>)}</div>
              </div>
              <label className="pb-toggle">
                <input type="checkbox" checked={includeFlashcards} onChange={(event) => setIncludeFlashcards(event.target.checked)} />
                <span className="pb-toggle__switch" aria-hidden="true" />
                <span><strong>Incluir flashcards quando fizer sentido</strong><small>Desligado, o tempo vai para teoria, questões e revisões.</small></span>
              </label>
              <label className="pb-field">
                <span className="pb-label">Pedido para a LIA</span>
                <input maxLength="300" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ex.: tenho dificuldade em Direito Administrativo" />
              </label>
            </div>
          </details>
        </div>

        <aside className="pb-summary" aria-label="Resumo do cronograma">
          <div className="pb-summary__lia">
            <span><StudyIcon name="sparkles" size={18} /></span>
            <div><strong>A LIA monta seu plano</strong><small>Considera dificuldade, pré-requisitos e suas horas.</small></div>
          </div>
          <div className="pb-summary__total">
            <strong>{weeklyHours > 0 ? formatHours(weeklyHours) : "0h"}</strong>
            <span>por semana · {studyDays} {studyDays === 1 ? "dia" : "dias"} de estudo</span>
          </div>
          <dl className="pb-summary__list">
            <div><dt>Período</dt><dd>{PLAN_LABEL[planType] || planType}</dd></div>
            <div><dt>Momento</dt><dd>{levelLabel}</dd></div>
            <div><dt>Estratégia</dt><dd>{strategyLabel}{needsSubjects ? ` (${focusSubjects.length})` : ""}</dd></div>
          </dl>
          <label className="pb-field">
            <span className="pb-label">Começar em</span>
            <input type="date" min={new Date().toISOString().slice(0, 10)} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <p className="pb-summary__note"><StudyIcon name="timer" size={14} /> Blocos de 15 a 55 min, conforme a atividade.</p>
          <button type="button" className="pb-generate" disabled={loading || Boolean(blocker)} onClick={generate}>
            <StudyIcon name="sparkles" size={17} /> {loading ? "A LIA está analisando..." : "Criar cronograma"}
          </button>
          {blocker && !loading && <p className="pb-summary__blocker">{blocker}</p>}
          {error && <p className="lia-schedule__error">{error}</p>}
        </aside>
      </div>

      {preview && <section className="lia-schedule__preview">
        <header><div><span>Prévia - nada foi salvo ainda</span><h3>{preview.title}</h3><p>{preview.summary}</p></div><b>{preview.blocks.length} atividades</b></header>
        <div className="lia-schedule__week-preview">
          {previewDays.map(([date, dayBlocks]) => <article key={date}><header><div><strong>{formatDate(date)}</strong><small>{dayBlocks.reduce((sum, block) => sum + Number(block.tempo || 0), 0)} min</small></div><span>{new Set(dayBlocks.map((block) => block.nome)).size} matérias</span></header><div>{dayBlocks.map((block, index) => <p key={`${block.chave}-${index}`}><i className={`is-${block.activityType || "theory"}`} /><span><b>{block.activityLabel || "Estudar"}</b><strong>{block.nome}</strong><small>{block.topico}</small></span><em>{block.tempo} min</em></p>)}</div></article>)}
        </div>
        {Object.keys(groupScheduleByDate(preview.blocks)).length > previewDays.length && <p className="lia-schedule__more">A prévia mostra a primeira semana. O plano completo continuará organizado no calendário mensal e semanal.</p>}
        <footer><button type="button" onClick={onDiscard}>Descartar prévia</button><button type="button" className="is-primary" onClick={onApprove}><StudyIcon name="check" size={16} /> Aprovar e salvar cronograma</button></footer>
      </section>}
    </section>
  );
}

import { StudyIcon } from "../components/StudyIcon";

function formatMinutes(value = 0) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  if (!hours) return `${minutes} min`;
  return `${hours}h ${String(minutes).padStart(2, "0")}min`;
}

// "Bloco1" -> "Bloco 1"
function formatBlock(block) {
  return String(block || "").replace(/([a-zà-ú])(\d)/gi, "$1 $2").trim();
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

export default function StudyDashboard({
  firstName,
  examName,
  examProgress,
  answered,
  accuracy,
  examDays,
  streak,
  todayMinutes,
  weekMinutes,
  todayTasks,
  pendingReviews,
  progressGroups,
  strength,
  weakness,
  onNavigate,
  onStartTask,
  onStartReview,
}) {
  const nextTask = todayTasks.find((task) => !task.done);
  const doneToday = todayTasks.filter((task) => task.done).length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const progress = clampPercent(examProgress);
  // With a single subject answered, "strongest" and "weakest" are the same one: show it as a strength.
  const showWeakness = Boolean(weakness && strength && weakness.materia !== strength.materia);
  const focus = showWeakness ? weakness : strength;

  return (
    <div className="study-dashboard home">
      <header className="home-heading">
        <span className="home-eyebrow">{examName}</span>
        <h1>{greeting}, {firstName}.</h1>
        <p>
          {examDays > 0
            ? <>Faltam <strong>{examDays} dias</strong> para a prova. Um bloco de cada vez.</>
            : "Um bloco de cada vez. Comece pelo próximo passo."}
        </p>
      </header>

      <section className="home-top">
        <article className="home-next">
          <div className="home-next__copy">
            <span className="home-next__label"><i /> Próxima sessão</span>
            <h2>{nextTask?.nome || "Seu dia está livre"}</h2>
            <p>
              {nextTask
                ? `${nextTask.topico || "Sessão de estudo"} · ${nextTask.tempo || 30} min`
                : "Monte um plano curto e possível para hoje."}
            </p>
            <div className="home-next__actions">
              <button className="home-button home-button--primary" onClick={() => (nextTask ? onStartTask(nextTask) : onNavigate("cronograma"))}>
                <StudyIcon name="play" size={17} /> {nextTask ? "Começar agora" : "Montar plano"}
              </button>
              <button className="home-button home-button--ghost" onClick={() => onNavigate("cronograma")}>Ver plano</button>
            </div>
          </div>
          <div className="home-ring" style={{ "--ring": `${progress * 3.6}deg` }} role="img" aria-label={`${progress}% do edital concluído`}>
            <span><strong>{progress}%</strong><small>do edital</small></span>
          </div>
        </article>

        <article className="home-card home-reviews">
          <div className="home-card__head">
            <div><span>Revisões de hoje</span><h2>{pendingReviews.length ? "Antes de seguir" : "Em dia"}</h2></div>
            <b className={pendingReviews.length ? "has-items" : ""}>{pendingReviews.length}</b>
          </div>
          {pendingReviews.length ? (
            <div className="home-reviews__list">
              {pendingReviews.slice(0, 3).map((review, index) => (
                <button key={`${review.id || index}-${review.tipo}`} onClick={() => onStartReview(review)}>
                  <span className="home-reviews__dot" />
                  <div><strong>{review.materia}</strong><small>{review.assunto || review.nome}</small></div>
                  <StudyIcon name="arrow" size={14} />
                </button>
              ))}
            </div>
          ) : (
            <p className="home-reviews__clear"><StudyIcon name="check" size={16} /> Nada para revisar hoje.</p>
          )}
          <button className="home-card__link" onClick={() => onNavigate("revisao")}>
            {pendingReviews.length > 3 ? `Ver todas as ${pendingReviews.length} revisões` : "Abrir revisões"} <StudyIcon name="arrow" size={14} />
          </button>
        </article>
      </section>

      <section className="home-metrics" aria-label="Resumo da preparação">
        <div>
          <span><StudyIcon name="clock" size={15} /> Esta semana</span>
          <strong>{formatMinutes(weekMinutes)}</strong>
          <small>{formatMinutes(todayMinutes)} hoje</small>
        </div>
        <div>
          <span><StudyIcon name="questions" size={15} /> Questões</span>
          <strong>{answered}</strong>
          <small>{answered ? `${accuracy}% de acerto` : "nenhuma ainda"}</small>
        </div>
        <div>
          <span><StudyIcon name="target" size={15} /> Sequência</span>
          <strong>{streak || 0} {streak === 1 ? "dia" : "dias"}</strong>
          <small>{streak ? "mantenha o ritmo" : "comece hoje"}</small>
        </div>
        <button onClick={() => onNavigate("desempenho")}>
          <span><StudyIcon name="chart" size={15} /> {showWeakness ? "Foco sugerido" : "Ponto forte"}</span>
          <strong title={focus?.materia}>{focus?.materia || "—"}</strong>
          <small>{focus ? `${focus.pct ?? 0}% de acerto` : "resolva questões para medir"}</small>
        </button>
      </section>

      <section className="home-bottom">
        <article className="home-card">
          <div className="home-card__head">
            <div><span>Plano de hoje</span><h2>{todayTasks.length ? `${doneToday} de ${todayTasks.length} concluídas` : "Nenhuma sessão"}</h2></div>
            <button className="home-card__link" onClick={() => onNavigate("cronograma")}>Cronograma <StudyIcon name="arrow" size={14} /></button>
          </div>
          {todayTasks.length ? (
            <div className="home-plan">
              {todayTasks.slice(0, 5).map((task, index) => (
                <div className={`home-plan__item${task.done ? " is-done" : ""}${task === nextTask ? " is-next" : ""}`} key={`${task.nome}-${task.topico}-${index}`}>
                  <span className="home-plan__status">{task.done ? <StudyIcon name="check" size={13} /> : index + 1}</span>
                  <div><strong>{task.nome}</strong><small>{task.topico || "Sessão de estudo"}</small></div>
                  <time>{task.tempo || 30} min</time>
                  {!task.done && (
                    <button onClick={() => onStartTask(task)} aria-label={`Iniciar ${task.nome}`}><StudyIcon name="play" size={14} /></button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="home-empty">
              <p>Seu dia ainda está livre. Gere um cronograma para receber sessões automáticas.</p>
              <button className="home-button home-button--soft" onClick={() => onNavigate("gerarCronograma")}><StudyIcon name="sparkles" size={15} /> Gerar cronograma</button>
            </div>
          )}
        </article>

        <article className="home-card">
          <div className="home-card__head">
            <div><span>Edital</span><h2>Progresso por bloco</h2></div>
            <button className="home-card__link" onClick={() => onNavigate("editalCompleto")}>Abrir <StudyIcon name="arrow" size={14} /></button>
          </div>
          <div className="home-blocks">
            {progressGroups.slice(0, 6).map((group) => (
              <div key={group.block || group.name} title={group.name}>
                <div className="home-blocks__row"><strong>{formatBlock(group.block) || group.name}</strong><b>{group.percent}%</b></div>
                <div className="home-blocks__bar"><i style={{ width: `${clampPercent(group.percent)}%` }} /></div>
                <small>{group.block ? `${group.name} · ` : ""}{group.completed} de {group.total} tópicos</small>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

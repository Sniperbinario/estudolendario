import { useEffect, useId, useRef, useState } from "react";
import { StudyIcon } from "./StudyIcon";
import SummaryRichText from "./SummaryRichText";

const fields = [
  ["conceito", "Conceito central", "Explique o tópico com suas próprias palavras."],
  ["pontosChave", "Pontos-chave", "Liste o que mais costuma ser cobrado."],
  ["dicasProva", "Pegadinhas e macetes", "Registre diferenças, exceções e erros comuns."],
  ["legislacao", "Base legal", "Anote leis, artigos e referências importantes."],
  ["livre", "Anotações livres", "Use este espaço para completar seu raciocínio."],
];

function readDraft(key) {
  try {
    const draft = JSON.parse(localStorage.getItem(key));
    return draft && Number.isInteger(draft.version) && draft.fields ? draft : null;
  } catch { return null; }
}

export default function SummaryTextPanel({ storageKey, summary, version, topic, onSave }) {
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [active, setActive] = useState(null);
  const [status, setStatus] = useState("");
  const [localError, setLocalError] = useState(false);
  const pending = useRef(draft);
  const busy = useRef(false);
  const conflict = useRef(null);
  const dialog = useRef(null);
  const titleId = useId();
  const saveRef = useRef(null);

  function persist(next) {
    pending.current = next;
    setDraft(next);
    try {
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setLocalError(false);
    } catch { setLocalError(true); }
  }

  function edit(field, value) {
    const previous = pending.current;
    persist({ version: previous?.version ?? version, fields: { ...previous?.fields, [field]: value } });
    setStatus((current) => current === "conflito" || current === "salvando" ? current : "");
  }

  async function save(latest = null) {
    const submitted = pending.current;
    if (!submitted || busy.current || (status === "conflito" && !latest)) return;
    busy.current = true;
    setStatus("salvando");
    try {
      const base = latest?.content ?? summary;
      const content = { ...base, formatacao: { ...base.formatacao } };
      for (const [field, value] of Object.entries(submitted.fields)) {
        content[field] = value.text;
        content.formatacao[field] = value.html;
      }
      const saved = await onSave(content, latest?.version ?? submitted.version);
      if (!saved) throw new Error("Gravação indisponível.");
      const remaining = Object.fromEntries(Object.entries(pending.current.fields)
        .filter(([field, value]) => submitted.fields[field] !== value));
      persist(Object.keys(remaining).length ? { version: saved.version, fields: remaining } : null);
      conflict.current = null;
      setStatus("salvo");
    } catch (error) {
      if (error?.code === "summary/conflict") conflict.current = error.latest;
      setStatus(conflict.current ? "conflito" : "erro");
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => { saveRef.current = save; });
  useEffect(() => {
    const id = setInterval(() => saveRef.current?.(), 120_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (active && !dialog.current.open) dialog.current.showModal();
  }, [active]);

  const valueFor = (field) => draft?.fields[field] || { text: summary[field] || "", html: summary.formatacao?.[field] };
  const message = status === "conflito" ? "Outra versão foi salva. Revise seu rascunho antes de decidir qual texto manter."
    : status === "erro" ? "Falha ao salvar na conta. Você pode tentar de novo."
      : status === "salvando" ? "Salvando na conta…"
        : draft ? "Alterações pendentes. Salvamento automático a cada 2 minutos."
          : status === "salvo" ? "Salvo na sua conta." : "Salvamento automático a cada 2 minutos.";
  const saveButton = () => <button type="button" className="study-button study-button--primary" disabled={!draft || status === "salvando"} onClick={() => {
    if (conflict.current) {
      if (window.confirm("Salvar seu rascunho como a versão atual dos campos que você editou? A versão anterior ficará no histórico.")) save(conflict.current);
    } else save();
  }}><StudyIcon name="save" size={15} />{status === "conflito" ? "Salvar meu rascunho" : "Salvar resumo"}</button>;

  return (
    <div className="summary-form">
      <div className="summary-form__status"><span role="status">{message}{localError && " O navegador não conseguiu guardar a cópia local."}</span>{saveButton()}</div>
      <div className="summary-note-grid">
        {fields.map(([field, label, placeholder]) => (
          <button type="button" className="summary-note-card" key={field} onClick={() => setActive([field, label, placeholder])}>
            <strong>{label}</strong><span>{valueFor(field).text || placeholder}</span>
            <b>{valueFor(field).text ? "Ver e editar" : "Escrever"} <StudyIcon name="edit" size={14} /></b>
          </button>
        ))}
      </div>
      <dialog ref={dialog} className="summary-note-dialog" aria-labelledby={titleId} onClose={() => setActive(null)}>
        {active && <>
          <header><div><small>{topic}</small><h2 id={titleId}>{active[1]}</h2></div><button type="button" className="summary-topics-toggle" onClick={() => dialog.current.close()} aria-label="Fechar editor"><StudyIcon name="close" size={18} /></button></header>
          <div className="summary-note-dialog__body">
            <SummaryRichText key={active[0]} label={active[1]} placeholder={active[2]} {...valueFor(active[0])} onChange={(value) => edit(active[0], value)} />
          </div>
          <footer><span role="status">{message}{localError && " O navegador não conseguiu guardar a cópia local."}</span>{saveButton()}</footer>
        </>}
      </dialog>
    </div>
  );
}

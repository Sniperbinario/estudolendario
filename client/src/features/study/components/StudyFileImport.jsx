import { useId, useRef, useState } from "react";
import { StudyIcon } from "./StudyIcon";

const maxBytes = 512 * 1024;

export default function StudyFileImport({ title, accept, description, parse, renderPreview, onImport, onClose, prompt, canImport = true, confirmLabel = "Importar" }) {
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const labelId = useId();

  function validate(text) {
    setPreview(null);
    setMessage("");
    try {
      if (new TextEncoder().encode(text).length > maxBytes) throw new Error("Use um arquivo ou texto de até 512 KB.");
      setPreview(parse(text));
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function readFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setPreview(null);
    setMessage("");
    setSource("");
    try {
      if (file.size > maxBytes) throw new Error("O arquivo deve ter até 512 KB.");
      let text;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); }
      catch { throw new Error("Não foi possível ler este arquivo. Salve-o em UTF-8 e tente novamente."); }
      setSource(text);
      validate(text);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!preview || !canImport || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await onImport(preview);
      if (typeof result === "string") {
        setMessage(result);
        setPreview(null);
        setSource("");
      }
    } catch (error) {
      setMessage(error.message || "Não foi possível concluir a importação.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="study-file-import" aria-labelledby={labelId}>
    <header><div><h2 id={labelId}>{title}</h2><p>{description}</p></div><button type="button" className="study-button study-button--quiet" onClick={onClose} disabled={busy}><StudyIcon name="close" size={15} />Fechar</button></header>
    <div className="study-file-import__actions">
      <input type="file" ref={input} accept={accept} onChange={readFile} hidden />
      <button type="button" className="study-button study-button--quiet" disabled={busy} onClick={() => input.current.click()}><StudyIcon name="upload" size={16} />Escolher arquivo</button>
      <button type="button" className="study-button study-button--quiet" disabled={busy} onClick={async () => {
        try { await navigator.clipboard.writeText(prompt); setMessage("Prompt copiado."); }
        catch { setMessage("O navegador não permitiu copiar o prompt."); }
      }}>Copiar prompt para IA</button>
    </div>
    <label>Ou cole aqui o conteúdo gerado pela IA
      <textarea rows={4} value={source} disabled={busy} onChange={(event) => { setSource(event.target.value); setPreview(null); setMessage(""); }} />
    </label>
    <div className="study-file-import__actions"><button type="button" className="study-button study-button--quiet" disabled={busy || !source.trim()} onClick={() => validate(source)}>Validar e ver prévia</button></div>
    {message && <p role="status">{message}</p>}
    {preview && <div className="study-file-import__preview">
      {renderPreview(preview)}
      <button type="button" className="study-button study-button--primary" disabled={busy || !canImport} onClick={confirmImport}>{busy ? "Importando…" : confirmLabel}</button>
    </div>}
  </section>;
}

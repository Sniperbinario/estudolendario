import { useId, useLayoutEffect, useRef, useState } from "react";

const fonts = ["Arial", "Georgia", "Verdana", "Courier New"];
const sizes = [12, 14, 16, 18, 24, 32, 40];
const tags = new Set("b strong i em u s strike del div p br span font mark ul ol li table thead tbody tfoot tr td th".split(" "));
const colorPattern = /^(#[\da-f]{3,8}|rgba?\([\d\s.,%]+\))$/i;
const pixelLength = /^\d{1,4}px$/;

function safeHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const node of template.content.querySelectorAll("*")) {
    const tag = node.localName;
    if (!tags.has(tag) || node.namespaceURI !== "http://www.w3.org/1999/xhtml") {
      node.replaceWith(document.createTextNode(node.textContent));
      continue;
    }
    const { color, backgroundColor, fontSize, fontFamily, fontWeight, fontStyle, textDecorationLine, width, height } = node.style;
    const face = node.getAttribute("face");
    const size = node.getAttribute("size");
    const fontColor = node.getAttribute("color");
    for (const attribute of [...node.attributes]) node.removeAttribute(attribute.name);
    if (colorPattern.test(color || fontColor)) node.style.color = color || fontColor;
    if (colorPattern.test(backgroundColor)) node.style.backgroundColor = backgroundColor;
    if (fonts.includes(fontFamily.replace(/["']/g, ""))) node.style.fontFamily = fontFamily;
    else if (fonts.includes(face)) node.style.fontFamily = face;
    if (sizes.includes(parseInt(fontSize, 10)) && fontSize.endsWith("px")) node.style.fontSize = fontSize;
    else if (/^[1-7]$/.test(size)) node.style.fontSize = sizes[Number(size) - 1] + "px";
    if (/^(bold|normal|[1-9]00)$/.test(fontWeight)) node.style.fontWeight = fontWeight;
    if (/^(italic|normal)$/.test(fontStyle)) node.style.fontStyle = fontStyle;
    if (/^(none|underline|line-through|underline line-through)$/.test(textDecorationLine)) node.style.textDecorationLine = textDecorationLine;
    if (["td", "th", "table"].includes(tag) && pixelLength.test(width)) node.style.width = width;
    if (tag === "tr" && pixelLength.test(height)) node.style.height = height;
    if (tag === "table" && node.style.width) node.style.tableLayout = "fixed";
  }
  return template.innerHTML;
}

export default function SummaryRichText({ label, placeholder, text, html, onChange, disabled }) {
  const id = useId();
  const editor = useRef(null);
  const selection = useRef(null);
  const lastValue = useRef(null);
  const resize = useRef(null);
  const [inTable, setInTable] = useState(false);
  const [highlight, setHighlight] = useState("#f5d76e");
  const [highlightHint, setHighlightHint] = useState("");

  useLayoutEffect(() => {
    if (lastValue.current?.html === html && lastValue.current?.text === text) return;
    if (html == null) {
      const content = document.createDocumentFragment();
      for (const line of text ? text.split(/\r?\n/) : []) {
        const paragraph = document.createElement("p");
        paragraph.append(line || document.createElement("br"));
        content.append(paragraph);
      }
      editor.current.replaceChildren(content);
    } else editor.current.innerHTML = safeHtml(html);
    selection.current = null;
    setInTable(false);
    lastValue.current = { html, text };
  }, [html, text]);

  function rememberSelection() {
    const current = window.getSelection();
    if (!current?.rangeCount) return;
    const range = current.getRangeAt(0);
    if (!editor.current.contains(range.commonAncestorContainer)) return;
    selection.current = range.cloneRange();
    setInTable(Boolean(selectedCell()));
  }

  function selectedCell() {
    const node = selection.current?.startContainer;
    const cell = (node?.nodeType === 1 ? node : node?.parentElement)?.closest("td,th");
    return editor.current.contains(cell) ? cell : null;
  }

  function publish() {
    const next = { html: safeHtml(editor.current.innerHTML), text: editor.current.innerText };
    lastValue.current = next;
    onChange(next);
    rememberSelection();
  }

  function restoreSelection() {
    const element = editor.current;
    const saved = selection.current;
    const range = saved && element.contains(saved.commonAncestorContainer) ? saved : document.createRange();
    if (range !== saved) {
      range.selectNodeContents(element);
      range.collapse(false);
    }
    element.focus();
    const current = window.getSelection();
    current.removeAllRanges();
    current.addRange(range);
  }

  function command(name, value) {
    restoreSelection();
    document.execCommand(name, false, value);
    publish();
  }

  function markSelection() {
    const range = selection.current;
    if (!range || range.collapsed || !editor.current.contains(range.commonAncestorContainer)) {
      setHighlightHint("Selecione o texto que quer marcar.");
      return;
    }
    const walker = document.createTreeWalker(editor.current, NodeFilter.SHOW_TEXT);
    const segments = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!range.intersectsNode(node)) continue;
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : node.length;
      if (end > start) segments.push({ node, start, end });
    }
    if (!segments.length) return;
    for (const { node, start, end } of segments) {
      const segment = document.createRange();
      segment.setStart(node, start);
      segment.setEnd(node, end);
      const mark = document.createElement("mark");
      mark.style.backgroundColor = highlight;
      const [r, g, b] = highlight.slice(1).match(/../g).map((part) => parseInt(part, 16));
      mark.style.color = r * .299 + g * .587 + b * .114 > 145 ? "#111827" : "#fff";
      segment.surroundContents(mark);
    }
    setHighlightHint("");
    publish();
  }

  function tableEdge(event) {
    const cell = event.target.closest("td,th");
    if (!cell || !editor.current.contains(cell)) return null;
    const rect = cell.getBoundingClientRect();
    const axis = Math.abs(rect.right - event.clientX) <= 7 ? "width"
      : Math.abs(rect.bottom - event.clientY) <= 7 ? "height" : null;
    return axis ? { cell, axis, rect } : null;
  }

  function setColumnWidth(cell, width) {
    const table = cell.closest("table");
    const reference = [...table.rows].reduce((longest, row) => row.cells.length > longest.cells.length ? row : longest, cell.parentElement);
    const widths = [...reference.cells].map((item) => Math.round(item.getBoundingClientRect().width));
    widths[cell.cellIndex] = width;
    for (const row of table.rows) {
      for (const item of row.cells) item.style.width = widths[item.cellIndex] + "px";
    }
    table.style.width = widths.reduce((sum, value) => sum + value, 0) + "px";
    table.style.tableLayout = "fixed";
  }

  function resizeStart(event) {
    if (disabled || event.button !== 0) return;
    const edge = tableEdge(event);
    if (!edge) return;
    event.preventDefault();
    resize.current = { ...edge, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function resizeMove(event) {
    const drag = resize.current;
    if (!drag) {
      const edge = disabled ? null : tableEdge(event);
      event.currentTarget.style.cursor = edge ? edge.axis === "width" ? "col-resize" : "row-resize" : "";
      return;
    }
    if (drag.axis === "width") {
      const width = Math.max(64, Math.min(900, Math.round(drag.rect.width + event.clientX - drag.x)));
      setColumnWidth(drag.cell, width);
    } else {
      const height = Math.max(32, Math.min(1000, Math.round(drag.rect.height + event.clientY - drag.y)));
      drag.cell.parentElement.style.height = height + "px";
    }
  }

  function resizeEnd() {
    if (!resize.current) return;
    resize.current = null;
    editor.current.style.cursor = "";
    publish();
  }

  function resizeSelected(axis, delta) {
    const cell = selectedCell();
    if (!cell) return;
    const size = Math.round(cell.getBoundingClientRect()[axis]) + delta;
    if (axis === "width") setColumnWidth(cell, Math.max(64, Math.min(900, size)));
    else cell.parentElement.style.height = Math.max(32, Math.min(1000, size)) + "px";
    publish();
  }

  function editTable(action) {
    const cell = selectedCell();
    if (!cell) return;
    const row = cell.parentElement;
    const table = row.closest("table");
    const column = cell.cellIndex;
    if ((action === "removeRow" || action === "removeColumn" || action === "removeTable")
      && !window.confirm("Remover a seleção da tabela e seu conteúdo?")) return;

    let target = cell;
    if (action === "addRow") {
      const next = table.insertRow(row.rowIndex + 1);
      for (const _ of row.cells) next.insertCell().append(document.createElement("br"));
      target = next.cells[column];
    } else if (action === "addColumn") {
      const fixed = table.style.tableLayout === "fixed";
      for (const item of table.rows) {
        const next = item.insertCell(Math.min(column + 1, item.cells.length));
        next.append(document.createElement("br"));
        if (fixed) next.style.width = "120px";
      }
      if (fixed) table.style.width = parseInt(table.style.width, 10) + 120 + "px";
      target = row.cells[column + 1];
    } else if (action === "removeTable" || (action === "removeRow" && table.rows.length === 1)
      || (action === "removeColumn" && row.cells.length === 1)) {
      target = document.createElement("p");
      target.append(document.createElement("br"));
      table.replaceWith(target);
    } else if (action === "removeRow") {
      const index = row.rowIndex;
      row.remove();
      const next = table.rows[Math.min(index, table.rows.length - 1)];
      target = next.cells[Math.min(column, next.cells.length - 1)] || next;
    } else if (action === "removeColumn") {
      const width = parseInt(cell.style.width, 10);
      for (const item of table.rows) if (item.cells.length > column) item.deleteCell(column);
      if (width && table.style.width) table.style.width = Math.max(64, parseInt(table.style.width, 10) - width) + "px";
      target = row.cells[Math.min(column, row.cells.length - 1)];
    }
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(true);
    selection.current = range;
    restoreSelection();
    publish();
  }

  function insertTable() {
    if (selectedCell()) return;
    const row = "<tr><td><br></td><td><br></td></tr>";
    command("insertHTML", "<table><tbody>" + row.repeat(2) + "</tbody></table><p><br></p>");
  }

  return (
    <section className="summary-rich">
      <h3 id={id}>{label}</h3>
      <fieldset className="summary-rich__tools" disabled={disabled} aria-label={`Formatação de ${label}`}>
        <select aria-label="Fonte" value="" onChange={(event) => command("fontName", event.target.value)}><option value="" disabled>Fonte</option>{fonts.map((font) => <option key={font}>{font}</option>)}</select>
        <select aria-label="Tamanho da letra" value="" onChange={(event) => command("fontSize", event.target.value)}><option value="" disabled>Tamanho</option>{sizes.map((size, index) => <option key={size} value={index + 1}>{size} px</option>)}</select>
        {[
          ["bold", "Negrito", <b>N</b>], ["italic", "Itálico", <i>I</i>], ["underline", "Sublinhar", <u>S</u>],
          ["strikeThrough", "Riscar", <s>R</s>], ["insertUnorderedList", "Lista com marcadores", "• Lista"],
        ].map(([name, title, icon]) => <button type="button" key={name} aria-label={title} title={title} onMouseDown={(event) => event.preventDefault()} onClick={() => command(name)}>{icon}</button>)}
        <label>Cor <input type="color" aria-label="Cor do texto" defaultValue="#2563eb" onChange={(event) => command("foreColor", event.target.value)} /></label>
        <label>Marca-texto <input type="color" aria-label="Cor do marca-texto" value={highlight} onChange={(event) => setHighlight(event.target.value)} /></label>
        <button type="button" title="Marcar com a cor selecionada" onMouseDown={(event) => event.preventDefault()} onClick={markSelection}>Marcar</button>
        <button type="button" disabled={inTable} onMouseDown={(event) => event.preventDefault()} onClick={insertTable}>+ Tabela</button>
        {inTable && <select aria-label="Editar tabela" value="" onChange={(event) => {
          const action = event.target.value;
          if (action === "wider") resizeSelected("width", 24);
          else if (action === "narrower") resizeSelected("width", -24);
          else if (action === "taller") resizeSelected("height", 16);
          else if (action === "shorter") resizeSelected("height", -16);
          else editTable(action);
        }}><option value="" disabled>Editar tabela</option><option value="wider">Aumentar largura da coluna</option><option value="narrower">Diminuir largura da coluna</option><option value="taller">Aumentar altura da linha</option><option value="shorter">Diminuir altura da linha</option><option value="addRow">Adicionar linha abaixo</option><option value="addColumn">Adicionar coluna à direita</option><option value="removeRow">Excluir linha</option><option value="removeColumn">Excluir coluna</option><option value="removeTable">Excluir tabela</option></select>}
      </fieldset>
      {highlightHint && <p role="status" className="summary-rich__hint">{highlightHint}</p>}
      {inTable && <p className="summary-rich__hint">Arraste a borda direita da célula para ajustar a coluna ou a borda inferior para ajustar a linha.</p>}
      <div
        ref={editor}
        className="summary-rich__content"
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-labelledby={id}
        aria-readonly={disabled}
        data-placeholder={placeholder}
        onInput={publish}
        onFocus={rememberSelection}
        onBlur={rememberSelection}
        onPointerDown={resizeStart}
        onPointerMove={resizeMove}
        onPointerUp={() => { resizeEnd(); rememberSelection(); }}
        onLostPointerCapture={resizeEnd}
        onKeyUp={rememberSelection}
        onDrop={(event) => event.preventDefault()}
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          publish();
        }}
      />
    </section>
  );
}

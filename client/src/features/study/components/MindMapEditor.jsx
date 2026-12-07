import { useEffect, useMemo, useRef, useState } from "react";
import { StudyIcon } from "./StudyIcon";
import { askLia } from "../services/studyApi";
import { createMindMapPdf } from "../services/mindMapPdf";
import { administrationFgvPath, mindMapNodeLimit, parseMindMapImport, toEditableMindMap } from "../services/mindMapResource";
import StudyFileImport from "./StudyFileImport";

const mapPrompt = 'Analise o material de estudo anexado e devolva apenas JSON válido para o Estudo Lendário. Use conceitos, autores, classificações, princípios, diferenças e pegadinhas, sem acrescentar informação sem base na fonte. Use até 300 nós, com textos curtos e IDs únicos. Exemplo: {"schemaVersion":1,"type":"mindmap","title":"Teorias da administração","subject":"Administração Geral","root":{"id":"raiz","label":"Teorias da administração","children":[{"id":"taylor","label":"Taylor: ênfase nas tarefas","children":[],"color":"#2563EB"}]}}';

const colors = ["blue", "mint", "violet", "coral", "sky"];
const NODE_WIDTH = 185;
const NODE_HEIGHT = 68;
const COLUMN_SPACE = 260;
const ROW_SPACE = 112;
const MAX_ROWS_PER_COLUMN = 5;

function connectionPath(from, to) {
  const leftToRight = to.x >= from.x;
  const startX = from.x + (leftToRight ? NODE_WIDTH : 0);
  const endX = to.x + (leftToRight ? 0 : NODE_WIDTH);
  const startY = from.y + NODE_HEIGHT / 2;
  const endY = to.y + NODE_HEIGHT / 2;
  const curve = Math.max(50, Math.abs(endX - startX) * .35);
  const direction = leftToRight ? 1 : -1;
  return `M ${startX} ${startY} C ${startX + curve * direction} ${startY}, ${endX - curve * direction} ${endY}, ${endX} ${endY}`;
}

function createMindMapLayout(nodes) {
  const root = nodes.find((node) => node.parentId == null) || nodes[0];
  if (!root) return { positions: {}, width: 980, height: 640 };

  const nodeIds = new Set(nodes.map((node) => node.id));
  const children = new Map();
  nodes.forEach((node) => {
    if (node.id === root.id || !nodeIds.has(node.parentId)) return;
    const siblings = children.get(node.parentId) || [];
    siblings.push(node);
    children.set(node.parentId, siblings);
  });

  const branchDetails = (branch) => {
    const queue = (children.get(branch.id) || []).map((node) => ({ node, depth: 1 }));
    const descendants = [];
    const visited = new Set([root.id, branch.id]);
    while (queue.length) {
      const item = queue.shift();
      if (visited.has(item.node.id)) continue;
      visited.add(item.node.id);
      descendants.push(item);
      (children.get(item.node.id) || []).forEach((node) => queue.push({ node, depth: item.depth + 1 }));
    }

    const groups = [...new Set(descendants.map((item) => item.depth))].sort((a, b) => a - b).map((depth) => ({
      depth,
      items: descendants.filter((item) => item.depth === depth),
    }));
    let nextColumn = 1;
    let rows = 1;
    groups.forEach((group) => {
      group.startColumn = Math.max(group.depth, nextColumn);
      group.columnCount = Math.max(1, Math.ceil(group.items.length / MAX_ROWS_PER_COLUMN));
      nextColumn = group.startColumn + group.columnCount;
      rows = Math.max(rows, Math.min(MAX_ROWS_PER_COLUMN, group.items.length));
    });
    return { branch, groups, height: Math.max(ROW_SPACE, rows * ROW_SPACE), maxColumn: Math.max(0, nextColumn - 1) };
  };

  const branches = (children.get(root.id) || []).map(branchDetails);
  const sideHeights = { "-1": 0, "1": 0 };
  branches.forEach((details, index) => {
    const side = branches.length === 1 ? 1 : index === 0 ? 1 : index === 1 ? -1 : sideHeights[1] <= sideHeights[-1] ? 1 : -1;
    details.side = side;
    sideHeights[side] += details.height + 32;
  });

  const height = Math.max(640, sideHeights[1], sideHeights[-1]) + 80;
  const positions = { [root.id]: { x: 0, y: height / 2 - NODE_HEIGHT / 2 } };
  [-1, 1].forEach((side) => {
    const sideBranches = branches.filter((details) => details.side === side);
    const contentHeight = Math.max(0, sideBranches.reduce((total, details) => total + details.height + 32, 0) - 32);
    let cursorY = (height - contentHeight) / 2;
    sideBranches.forEach((details) => {
      positions[details.branch.id] = { x: side * COLUMN_SPACE, y: cursorY + details.height / 2 - NODE_HEIGHT / 2 };
      details.groups.forEach((group) => {
        group.items.forEach(({ node }, index) => {
          const columnIndex = Math.floor(index / MAX_ROWS_PER_COLUMN);
          const rowIndex = index % MAX_ROWS_PER_COLUMN;
          const itemsInColumn = Math.min(MAX_ROWS_PER_COLUMN, group.items.length - columnIndex * MAX_ROWS_PER_COLUMN);
          const columnHeight = itemsInColumn * ROW_SPACE;
          positions[node.id] = {
            x: side * (group.startColumn + columnIndex + 1) * COLUMN_SPACE,
            y: cursorY + (details.height - columnHeight) / 2 + rowIndex * ROW_SPACE + (ROW_SPACE - NODE_HEIGHT) / 2,
          };
        });
      });
      cursorY += details.height + 32;
    });
  });

  nodes.filter((node) => !positions[node.id]).forEach((node, index) => {
    positions[node.id] = { x: COLUMN_SPACE, y: 50 + index * ROW_SPACE };
  });
  const automatic = Object.values(positions);
  const minX = Math.min(...automatic.map((position) => position.x));
  const shiftX = 70 - minX;
  Object.values(positions).forEach((position) => { position.x += shiftX; });

  nodes.forEach((node) => {
    if (Number.isFinite(node.x) && Number.isFinite(node.y)) positions[node.id] = { x: node.x, y: node.y };
  });
  const values = Object.values(positions);
  const maxX = Math.max(0, ...values.map((position) => position.x));
  const maxY = Math.max(0, ...values.map((position) => position.y));
  return {
    positions,
    width: Math.max(980, maxX + NODE_WIDTH + 90),
    height: Math.max(640, maxY + NODE_HEIGHT + 90),
  };
}

function initialMap(title) {
  return { title: title || "Mapa mental", nodes: [{ id: "root", parentId: null, text: title || "Tema central" }] };
}

function normalizedMap(value, title) {
  return value?.nodes?.length ? value : initialMap(title);
}

function summaryText(summary) {
  return [summary?.conceito, summary?.pontosChave, summary?.dicasProva, summary?.legislacao, summary?.livre].filter(Boolean).join("\n\n").slice(0, 7000);
}

function safeName(value) {
  return String(value || "mapa-mental").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
}

function suggestedZoom(nodeCount) {
  if (nodeCount > 18) return .65;
  if (nodeCount > 12) return .75;
  return .9;
}

export default function MindMapEditor({ value, subject, topic, summary, onSave, saveStatus }) {
  const [map, setMap] = useState(() => normalizedMap(value, topic));
  const [selectedId, setSelectedId] = useState("root");
  const [zoom, setZoom] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [focus, setFocus] = useState("");
  const [message, setMessage] = useState("");
  const [loadingReference, setLoadingReference] = useState(false);
  const [importing, setImporting] = useState(false);
  const editorRef = useRef(null);
  const dragRef = useRef(null);
  const hasReference = subject === "Administração Geral" && topic === "Teoria da administração e das organizações";

  async function openReference() {
    if ((value?.nodes?.length || map.nodes.length > 1 || map.nodes[0]?.text !== topic)
      && !window.confirm("Abrir o mapa FGV no editor? Use Salvar mapa somente se quiser guardar esta versão no tópico.")) return;
    setLoadingReference(true);
    try {
      const response = await fetch(administrationFgvPath);
      if (!response.ok) throw new Error("Mapa indisponível");
      const next = toEditableMindMap(await response.json());
      setMap(next);
      setSelectedId(next.nodes[0].id);
      setZoom(suggestedZoom(next.nodes.length));
      setMessage("Mapa FGV aberto para revisão. Clique em Salvar mapa para guardar uma cópia no tópico.");
    } catch {
      setMessage("Não foi possível abrir o mapa FGV. Tente novamente em instantes.");
    } finally {
      setLoadingReference(false);
    }
  }

  useEffect(() => {
    const next = normalizedMap(value, topic);
    setMap(next);
    setSelectedId(next.nodes[0]?.id || "root");
    setZoom(suggestedZoom(next.nodes.length));
  }, [value, topic]);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(document.fullscreenElement === editorRef.current);
    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, []);

  const selected = map.nodes.find((node) => node.id === selectedId) || map.nodes[0];
  const layout = useMemo(() => createMindMapLayout(map.nodes), [map]);

  const updateSelected = (text) => setMap((current) => ({ ...current, nodes: current.nodes.map((node) => node.id === selected.id ? { ...node, text } : node) }));

  const addChild = (parentId = selected?.id) => {
    const parent = map.nodes.find((node) => node.id === parentId);
    if (!parent || map.nodes.length >= mindMapNodeLimit) return setMessage(`O mapa pode ter no máximo ${mindMapNodeLimit} blocos.`);
    const id = `n-${Date.now().toString(36)}`;
    const parentPosition = layout.positions[parent.id] || { x: 65, y: 55 };
    const root = map.nodes.find((node) => node.parentId == null) || map.nodes[0];
    const rootPosition = layout.positions[root?.id] || { x: 65, y: 55 };
    const direction = parent.id === root?.id || parentPosition.x >= rootPosition.x ? 1 : -1;
    const childCount = map.nodes.filter((node) => node.parentId === parent.id).length;
    const nextNode = {
      id,
      parentId: parent.id,
      text: "Novo tópico",
      x: Math.max(20, parentPosition.x + direction * COLUMN_SPACE),
      y: Math.max(20, parentPosition.y + childCount * 86),
    };
    setMap((current) => ({ ...current, nodes: [...current.nodes, nextNode] }));
    setSelectedId(id);
    setInspectorOpen(true);
    setMessage("");
  };

  const startDragging = (event, node, position) => {
    if (event.button !== 0) return;
    setSelectedId(node.id);
    dragRef.current = {
      id: node.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: position.x,
      startY: position.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const dragNode = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const x = Math.max(20, Math.min(2600, drag.startX + (event.clientX - drag.startClientX) / zoom));
    const y = Math.max(20, Math.min(1800, drag.startY + (event.clientY - drag.startClientY) / zoom));
    setMap((current) => ({
      ...current,
      nodes: current.nodes.map((node) => node.id === drag.id ? { ...node, x: Math.round(x), y: Math.round(y) } : node),
    }));
  };

  const stopDragging = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragRef.current = null;
  };

  const removeSelected = () => {
    if (!selected?.parentId) return;
    const removed = new Set([selected.id]);
    let changed = true;
    while (changed) {
      changed = false;
      map.nodes.forEach((node) => { if (removed.has(node.parentId) && !removed.has(node.id)) { removed.add(node.id); changed = true; } });
    }
    setMap((current) => ({ ...current, nodes: current.nodes.filter((node) => !removed.has(node.id)) }));
    setSelectedId(selected.parentId);
  };

  const organizeAutomatically = () => {
    setMap((current) => ({
      ...current,
      nodes: current.nodes.map(({ x: _x, y: _y, ...node }) => node),
    }));
    setZoom(suggestedZoom(map.nodes.length));
    setMessage("Mapa reorganizado em ramos laterais. Salve para manter esta organização.");
  };

  const generate = async () => {
    setGenerating(true);
    setMessage("");
    try {
      const result = await askLia("mindmap", {
        subject,
        topic,
        focus,
        summary: summaryText(summary),
        currentMap: map.nodes.length > 1 ? map : null,
      });
      setMap(result.mindMap);
      setSelectedId(result.mindMap.nodes[0]?.id || "root");
      setZoom(suggestedZoom(result.mindMap.nodes.length));
      setInspectorOpen(false);
      setMessage(`A LIA estruturou ${result.mindMap.nodes.length} blocos e complementou o conteúdo · ${result.usage.remaining} consultas restantes`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setGenerating(false);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await editorRef.current?.requestFullscreen();
    } catch {
      setMessage("Seu navegador bloqueou a tela cheia. Tente novamente.");
    }
  };

  const exportPdf = async () => {
    setExporting(true);
    setMessage("");
    try {
      const bytes = await createMindMapPdf({ map, layout, subject, topic, nodeWidth: NODE_WIDTH, nodeHeight: NODE_HEIGHT });
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName(subject)}-${safeName(topic)}-mapa-mental.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage("PDF gerado em formato paisagem, pronto para estudar ou compartilhar.");
    } catch {
      setMessage("Não foi possível gerar o PDF deste mapa.");
    } finally {
      setExporting(false);
    }
  };

  const printMap = () => {
    const popup = window.open("about:blank", "_blank");
    if (!popup) return setMessage("O navegador bloqueou a janela de impressão.");
    popup.opener = null;
    const connections = map.nodes.filter((node) => node.parentId && layout.positions[node.id] && layout.positions[node.parentId]).map((node) => {
      const from = layout.positions[node.parentId];
      const to = layout.positions[node.id];
      return `<path d="${connectionPath(from, to)}"/>`;
    }).join("");
    const nodes = map.nodes.map((node, index) => {
      const position = layout.positions[node.id];
      if (!position) return "";
      return `<div class="node ${node.parentId == null ? "root" : `tone-${index % 5}`}" style="left:${position.x}px;top:${position.y}px">${escapeHtml(node.text)}</div>`;
    }).join("");
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(topic)} - mapa mental</title><style>@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{margin:0;color:#10233b;font-family:Arial,sans-serif}header{margin-bottom:18px}header span{color:#2368df;font-size:11px;font-weight:700;text-transform:uppercase}h1{margin:5px 0 0;font-size:21px}.map{width:${layout.width}px;height:${layout.height}px;position:relative;transform-origin:top left;transform:scale(.62)}svg{position:absolute;inset:0}.node{width:${NODE_WIDTH}px;min-height:${NODE_HEIGHT}px;padding:10px;position:absolute;display:flex;align-items:center;justify-content:center;border:1px solid #9cb2cf;border-radius:14px;background:#fff;font-size:12px;font-weight:700;line-height:1.35;text-align:center}.node.root{color:#fff;border-color:#2368df;background:#2368df}.tone-1{background:#effbf8}.tone-2{background:#f6f2ff}.tone-3{background:#fff2f3}.tone-4{background:#eff9ff}path{fill:none;stroke:#9cb2cf;stroke-width:2}</style></head><body><header><span>Estudo Lendário · Mapa mental</span><h1>${escapeHtml(subject)} · ${escapeHtml(topic)}</h1></header><div class="map"><svg width="${layout.width}" height="${layout.height}">${connections}</svg>${nodes}</div><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);
    popup.document.close();
  };

  return (
    <div className={`mindmap-editor ${fullscreen ? "is-fullscreen" : ""}`} ref={editorRef}>
      <header className="mindmap-toolbar">
        <div><span>Mapa do tópico</span><strong>{map.nodes.length} blocos</strong></div>
        <div className="mindmap-toolbar__actions">
          {hasReference && <button type="button" disabled={loadingReference || generating || saveStatus === "salvando"} onClick={openReference}><StudyIcon name="book" size={15} /> {loadingReference ? "Abrindo…" : "Abrir mapa FGV"}</button>}
          <button type="button" aria-expanded={importing} onClick={() => setImporting((open) => !open)}><StudyIcon name="upload" size={15} /> Importar mapa JSON</button>
          <button onClick={() => setInspectorOpen((value) => !value)}><StudyIcon name="edit" size={15} /> {inspectorOpen ? "Fechar edição" : "Editar bloco"}</button>
          <button onClick={organizeAutomatically}><StudyIcon name="repeat" size={15} /> Organizar</button>
          <button disabled={!selected?.parentId} onClick={removeSelected}><StudyIcon name="trash" size={15} /> Excluir</button>
          <button onClick={toggleFullscreen}><StudyIcon name={fullscreen ? "collapse" : "expand"} size={15} /> {fullscreen ? "Sair da tela cheia" : "Tela cheia"}</button>
          <button onClick={exportPdf} disabled={exporting}><StudyIcon name="download" size={15} /> {exporting ? "Gerando..." : "Exportar PDF"}</button>
          <button onClick={printMap}><StudyIcon name="print" size={15} /> Imprimir</button>
          <button className="is-primary" onClick={() => onSave(map)}><StudyIcon name="save" size={15} /> {saveStatus === "salvando" ? "Salvando..." : "Salvar mapa"}</button>
        </div>
      </header>
      {importing && <StudyFileImport
        title="Importar mapa mental"
        description={`Destino: ${subject} › ${topic}. O JSON será aberto no editor para você revisar antes de salvar.`}
        accept=".json,application/json"
        parse={parseMindMapImport}
        prompt={mapPrompt}
        onClose={() => setImporting(false)}
        confirmLabel="Abrir no editor"
        canImport={!generating && !loadingReference && saveStatus !== "salvando"}
        renderPreview={({ title, nodes, subject: importedSubject }) => <>
          <strong>{title} · {nodes.length} blocos</strong>
          {importedSubject !== subject && <p>Matéria no arquivo: {importedSubject}. Confira se o destino escolhido está correto.</p>}
          <ul className="study-file-import__list">{nodes.slice(0, 12).map((node) => <li key={node.id}>{node.text}</li>)}</ul>
          {nodes.length > 12 && <p>O editor abrirá todos os {nodes.length} blocos.</p>}
        </>}
        onImport={({ title, nodes }) => {
          const hasWork = value?.nodes?.length || map.nodes.length > 1 || map.nodes[0]?.text !== topic;
          if (hasWork && !window.confirm("Abrir o arquivo no lugar do mapa que está no editor? A versão salva fica disponível até você salvar o arquivo importado.")) return;
          setMap({ title, nodes });
          setSelectedId(nodes[0].id);
          setZoom(suggestedZoom(nodes.length));
          setImporting(false);
          setMessage("Mapa importado para o editor. Clique em Salvar mapa para guardar no tópico.");
        }}
      />}
      <div className="mindmap-lia-bar">
        <span className="mindmap-lia-bar__icon"><StudyIcon name="sparkles" size={18} /></span>
        <div><strong>Aprofundar com a LIA</strong><p>Ela organiza, complementa pontos importantes e cria ramos de regras, exceções, exemplos e pegadinhas.</p></div>
        <input value={focus} maxLength="700" onChange={(event) => setFocus(event.target.value)} placeholder="Opcional: ex. foque nas pegadinhas e diferenças" />
        <button className="is-lia" disabled={generating} onClick={generate}><StudyIcon name="sparkles" size={16} /> {generating ? "Estruturando..." : "Aprofundar mapa"}</button>
      </div>
      {message && <p className="mindmap-message">{message}</p>}
      <div className={`mindmap-workspace ${inspectorOpen ? "has-inspector" : ""}`}>
        {inspectorOpen && <aside>
          <label><span>Texto do bloco selecionado</span><textarea rows="5" value={selected?.text || ""} onChange={(event) => updateSelected(event.target.value)} /></label>
          <p>Arraste os balões para organizar o mapa. Use o botão “+” dentro de qualquer balão para criar uma nova ramificação.</p>
          <div className="mindmap-zoom"><button onClick={() => setZoom((value) => Math.max(.55, value - .1))}><StudyIcon name="minus" size={15} /></button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom((value) => Math.min(1.35, value + .1))}><StudyIcon name="plus" size={15} /></button></div>
        </aside>}
        <section className="mindmap-canvas">
          <div className="mindmap-canvas__viewport" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <div className="mindmap-canvas__content" style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})`, transformOrigin: "top left" }}>
            <svg width={layout.width} height={layout.height} aria-hidden="true">
              {map.nodes.filter((node) => node.parentId && layout.positions[node.id] && layout.positions[node.parentId]).map((node) => {
                const from = layout.positions[node.parentId];
                const to = layout.positions[node.id];
                return <path key={node.id} d={connectionPath(from, to)} />;
              })}
            </svg>
            {map.nodes.map((node, index) => {
              const position = layout.positions[node.id];
              if (!position) return null;
              return (
                <div
                  className={`mindmap-node tone-${colors[index % colors.length]} ${selectedId === node.id ? "is-selected" : ""} ${node.parentId == null ? "is-root" : ""}`}
                  style={{ left: position.x, top: position.y, borderColor: !selectedId || selectedId !== node.id ? node.color : undefined }}
                  key={node.id}
                  role="button"
                  tabIndex="0"
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedId(node.id); }}
                  onPointerDown={(event) => startDragging(event, node, position)}
                  onPointerMove={dragNode}
                  onPointerUp={stopDragging}
                  onPointerCancel={stopDragging}
                >
                  <span title={node.text}>{node.text}</span>
                  <button
                    type="button"
                    className="mindmap-node__add"
                    title="Adicionar ramificação"
                    aria-label={`Adicionar ramificação em ${node.text}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => { event.stopPropagation(); addChild(node.id); }}
                  >
                    <StudyIcon name="plus" size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          </div>
        </section>
      </div>
    </div>
  );
}

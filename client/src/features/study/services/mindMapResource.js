export const administrationFgvPath = "/mapas/administracao-geral-fgv.json";
export const mindMapNodeLimit = 300;

export function toEditableMindMap(resource) {
  if (resource?.schemaVersion !== 1 || resource.type !== "mindmap"
    || typeof resource.title !== "string" || !resource.title.trim()
    || typeof resource.subject !== "string" || !resource.subject.trim()) {
    throw new Error("Formato de mapa mental inválido.");
  }
  const nodes = [];
  const ids = new Set();

  function visit(node, parentId = null, inheritedColor, depth = 0) {
    if (nodes.length >= mindMapNodeLimit || depth > 32) throw new Error("O mapa deve ter até 300 blocos e 32 níveis abaixo da raiz.");
    if (!node || typeof node.id !== "string" || !/^[a-z0-9][a-z0-9_-]*$/i.test(node.id)
      || ids.has(node.id) || typeof node.label !== "string" || !node.label.trim() || !Array.isArray(node.children)) {
      throw new Error("A estrutura do mapa contém blocos inválidos ou IDs duplicados.");
    }
    if (node.color != null && (typeof node.color !== "string" || !/^#[a-f0-9]{6}$/i.test(node.color))) {
      throw new Error("A cor de um bloco do mapa é inválida.");
    }
    const color = node.color ?? inheritedColor;
    ids.add(node.id);
    nodes.push({ id: node.id, parentId, text: node.label, ...(color ? { color } : {}) });
    node.children.forEach((child) => visit(child, node.id, color, depth + 1));
  }

  visit(resource.root);
  return { title: resource.title, nodes };
}

export function parseMindMapImport(source) {
  let resource;
  try { resource = JSON.parse(source.replace(/^\uFEFF/, "")); }
  catch { throw new Error("O JSON do mapa mental está inválido."); }
  return { ...toEditableMindMap(resource), subject: resource.subject };
}

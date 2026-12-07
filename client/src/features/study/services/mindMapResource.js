export const administrationFgvPath = "/mapas/administracao-geral-fgv.json";

export function toEditableMindMap(resource) {
  if (resource?.schemaVersion !== 1 || resource.type !== "mindmap" || !resource.title?.trim() || !resource.subject?.trim()) {
    throw new Error("Formato de mapa mental inválido.");
  }
  const nodes = [];
  const ids = new Set();

  function visit(node, parentId = null, inheritedColor) {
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
    node.children.forEach((child) => visit(child, node.id, color));
  }

  visit(resource.root);
  return { title: resource.title, nodes };
}

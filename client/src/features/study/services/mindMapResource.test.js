import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { toEditableMindMap } from "./mindMapResource.js";

const resource = JSON.parse(readFileSync(new URL("../../../../public/mapas/administracao-geral-fgv.json", import.meta.url), "utf8"));

test("the published map opens with every label and hierarchy preserved", () => {
  const map = toEditableMindMap(resource);
  const byId = new Map(map.nodes.map((node) => [node.id, node]));
  let checked = 0;
  function check(node, parentId = null) {
    const editable = byId.get(node.id);
    assert.equal(editable.parentId, parentId);
    assert.equal(editable.text, node.label);
    assert.ok(node.label.length <= 100, node.label);
    checked++;
    node.children.forEach((child) => check(child, node.id));
  }
  check(resource.root);
  assert.equal(checked, byId.size);
  assert.equal(map.nodes[0].parentId, null);
  assert.equal(byId.get("estruturalista").color, "#BE185D");
});

test("duplicate IDs are rejected", () => {
  const broken = structuredClone(resource);
  broken.root.children[0].id = broken.root.id;
  assert.throws(() => toEditableMindMap(broken), /duplicados/);
});

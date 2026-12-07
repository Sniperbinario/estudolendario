import assert from "node:assert/strict";
import test from "node:test";
import { unwrapQuestionProse } from "./questionProse.js";

test("joins PDF word breaks while retaining the two parts of the FGV question", () => {
  const input = "A exposição dos fatos e\nfundamentos jurídicos,\nenquanto\naspecto\nnão\nessencial\nao\nato\nadministrativo\ncorrespondente.\nCaso a autoridade competente não cumpra a aludida\ndeterminação, é correto afirmar";
  assert.equal(unwrapQuestionProse(input), "A exposição dos fatos e fundamentos jurídicos, enquanto aspecto não essencial ao ato administrativo correspondente.\nCaso a autoridade competente não cumpra a aludida determinação, é correto afirmar");
});

test("keeps paragraph boundaries, Roman statements and pipe-delimited tables", () => {
  const input = "Leia os itens:\nI. Primeiro item\ncom continuação.\nII. Segundo item.\n  \n| Ano | Valor |\n| 2024 | 5 |\nCompare os valores.";
  assert.equal(unwrapQuestionProse(input), "Leia os itens:\nI. Primeiro item com continuação.\nII. Segundo item.\n\n| Ano | Valor |\n| 2024 | 5 |\nCompare os valores.");
});

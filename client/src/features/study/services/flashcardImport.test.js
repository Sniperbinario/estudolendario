import assert from "node:assert/strict";
import test from "node:test";
import { parseFlashcardImport } from "./flashcardImport.js";

test("reads UTF-8 BOM, CRLF, quoted separators, double quotes and multiline cells", () => {
  const source = '\uFEFFfrente;verso\r\n"Qual princípio?";"Economia; com ""critério"".\r\nSegunda linha."';
  assert.deepEqual(parseFlashcardImport(source), {
    cards: [{ front: "Qual princípio?", back: 'Economia; com "critério".\r\nSegunda linha.' }],
    duplicates: 0,
  });
});

test("supports commas and JSON with Portuguese or English keys", () => {
  const expected = { cards: [{ front: "A", back: "B, C" }], duplicates: 0 };
  assert.deepEqual(parseFlashcardImport('frente,verso\nA,"B, C"'), expected);
  assert.deepEqual(parseFlashcardImport('[{"frente":"A","verso":"B, C"}]'), expected);
  assert.deepEqual(parseFlashcardImport('{"flashcards":[{"front":"A","back":"B, C"}]}'), expected);
});

test("removes duplicate pairs but preserves a different answer and rejects invalid input", () => {
  assert.deepEqual(parseFlashcardImport("frente;verso\nQual?;Uma\nqual?;UMA\nQual?;Outra"), {
    cards: [{ front: "Qual?", back: "Uma" }, { front: "Qual?", back: "Outra" }],
    duplicates: 1,
  });
  assert.throws(() => parseFlashcardImport("frente;verso\nA;B;C"), /separadores/);
  assert.throws(() => parseFlashcardImport('frente;verso\nA;"B'), /aspas/);
  assert.throws(() => parseFlashcardImport('[{"frente":"A"}]'), /Flashcard 1/);
});

export const flashcardImportLimit = 500;

const normalize = (text) => String(text ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
export function flashcardContentKey(front, back) {
  return JSON.stringify([normalize(front), normalize(back)]);
}

function readCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  let closed = false;

  function endField() {
    row.push(value);
    value = "";
    closed = false;
  }

  function endRow() {
    endField();
    if (row.some((item) => item.trim())) rows.push(row);
    row = [];
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else value += char;
    } else if (char === delimiter) {
      endField();
    } else if (char === "\r" || char === "\n") {
      endRow();
      if (char === "\r" && text[i + 1] === "\n") i++;
    } else if (closed) {
      if (char !== " " && char !== "\t") throw new Error("CSV inválido: há texto após as aspas de uma célula.");
    } else if (char === '"' && value.length === 0) {
      quoted = true;
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("CSV inválido: há uma célula com aspas abertas.");
  endRow();
  return rows;
}

function fromCsv(text) {
  const header = text.split(/\r?\n/, 1)[0];
  const delimiter = header.includes(";") ? ";" : ",";
  const [columns = [], ...rows] = readCsv(text, delimiter);
  const names = columns.map(normalize);
  const front = names.indexOf("frente");
  const back = names.indexOf("verso");
  if (front < 0 || back < 0 || new Set(names).size !== names.length) {
    throw new Error("Inclua as colunas frente e verso no cabeçalho do CSV.");
  }
  return rows.map((row, index) => {
    if (row.length !== columns.length) throw new Error(`Registro ${index + 1} do CSV: confira os separadores e as aspas.`);
    return { front: row[front], back: row[back] };
  });
}

export function parseFlashcardImport(source) {
  const text = source.replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("Escolha um arquivo ou cole o conteúdo.");
  let input;
  if (/^[{[]/.test(text)) {
    let parsed;
    try { parsed = JSON.parse(text); } catch { throw new Error("O JSON dos flashcards está inválido."); }
    input = Array.isArray(parsed) ? parsed : parsed?.flashcards ?? parsed?.cards;
  } else input = fromCsv(text);
  if (!Array.isArray(input) || !input.length) throw new Error("O arquivo deve conter pelo menos um flashcard.");
  if (input.length > flashcardImportLimit) throw new Error(`Importe até ${flashcardImportLimit} flashcards por vez.`);
  const cards = [];
  const keys = new Set();
  let duplicates = 0;
  input.forEach((item, index) => {
    const front = item?.front ?? item?.frente;
    const back = item?.back ?? item?.verso;
    if (typeof front !== "string" || typeof back !== "string" || !front.trim() || !back.trim()) {
      throw new Error(`Flashcard ${index + 1}: preencha a frente e o verso.`);
    }
    const key = flashcardContentKey(front, back);
    if (keys.has(key)) { duplicates++; return; }
    keys.add(key);
    cards.push({ front: front.trim(), back: back.trim() });
  });
  return { cards, duplicates };
}

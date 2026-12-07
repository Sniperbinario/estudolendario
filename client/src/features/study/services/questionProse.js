const listItem = /^(?:[•●▪◦–—-]\s+|\(?\d+[.)]\s+|[A-Ea-e][.)]\s+|[IVXLCDM]{1,8}[.)]\s+)/;
const fixedLine = /^(?:\|.*\||```)|^\s{2,}\S/;

export function unwrapQuestionProse(value) {
  if (typeof value !== "string") return value;
  const output = [];
  let previous = "";

  for (const line of value.trim().split(/\r\n?|\n/)) {
    const current = line.trim();
    const boundary = !current || !previous.trim() || listItem.test(current) || fixedLine.test(line)
      || fixedLine.test(previous) || /^.{1,100}:$/.test(previous.trim())
      || (/[.!?]$/.test(previous.trim()) && /^\p{Lu}/u.test(current));
    if (boundary) output.push(fixedLine.test(line) ? line : current);
    else output[output.length - 1] += " " + current;
    previous = line;
  }
  return output.join("\n");
}

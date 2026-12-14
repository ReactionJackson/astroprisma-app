const WORD_CHARACTER = /[\p{L}\p{N}'’-]/u;

export const caretAt = (position) => ({ start: position, end: position, backward: false });

export const rangeBetween = (anchor, head) => ({ start: Math.min(anchor, head), end: Math.max(anchor, head), backward: head < anchor });

const isWord = (character) => Boolean(character) && WORD_CHARACTER.test(character);

const isCapital = (character) => Boolean(character) && character !== character.toLowerCase();

const previousWord = (text, position) => {
  let index = position;
  while (index > 0 && !isWord(text[index - 1])) index -= 1;
  while (index > 0 && isWord(text[index - 1])) index -= 1;
  return index;
};

const nextWord = (text, position) => {
  let index = position;
  while (index < text.length && !isWord(text[index])) index += 1;
  while (index < text.length && isWord(text[index])) index += 1;
  return index;
};

const lineStart = (text, position) => text.lastIndexOf("\n", position - 1) + 1;

const lineEnd = (text, position) => {
  const index = text.indexOf("\n", position);
  return index < 0 ? text.length : index;
};

const stepFrom = (text, position, forward, { line, word }) => {
  if (line) return forward ? lineEnd(text, position) : lineStart(text, position);
  if (word) return forward ? nextWord(text, position) : previousWord(text, position);
  return Math.min(text.length, Math.max(0, position + (forward ? 1 : -1)));
};

export const isPrintable = ({ key, metaKey, ctrlKey, altKey }) => key.length === 1 && !metaKey && (!ctrlKey || altKey);

export const replaceRange = (text, { start, end }, inserted) => ({
  text: `${text.slice(0, start)}${inserted}${text.slice(end)}`,
  selection: caretAt(start + inserted.length),
});

export const editText = (text, selection, event) => {
  const { key, shiftKey, altKey, metaKey, ctrlKey } = event;
  const collapsed = selection.start === selection.end;
  const head = selection.backward ? selection.start : selection.end;
  const anchor = selection.backward ? selection.end : selection.start;

  if ((metaKey || ctrlKey) && key.toLowerCase() === "a") return { text, selection: rangeBetween(0, text.length) };
  if (isPrintable(event)) return replaceRange(text, selection, key);

  if (key === "Backspace" || key === "Delete") {
    if (!collapsed) return replaceRange(text, selection, "");
    const position = stepFrom(text, head, key === "Delete", { line: metaKey, word: altKey || ctrlKey });
    return replaceRange(text, rangeBetween(head, position), "");
  }

  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
    const forward = key === "ArrowRight" || key === "End";
    const move = { line: metaKey || key === "Home" || key === "End", word: altKey || ctrlKey };
    if (!shiftKey && !collapsed && !move.line && !move.word) {
      return { text, selection: caretAt(forward ? selection.end : selection.start) };
    }
    const position = stepFrom(text, head, forward, move);
    return { text, selection: shiftKey ? rangeBetween(anchor, position) : caretAt(position) };
  }
  return null;
};

export const wordBounds = (text, from, to) => {
  let start = from;
  let end = to;
  while (start > 0 && isWord(text[start - 1])) start -= 1;
  while (end < text.length && isWord(text[end])) end += 1;
  return [start, end];
};

export const nameBounds = (text, position) => {
  let [start, end] = wordBounds(text, position, position);
  if (!isCapital(text[start])) return [start, end];

  while (text[start - 1] === " " && isCapital(text[wordBounds(text, start - 1, start - 1)[0]])) {
    [start] = wordBounds(text, start - 1, start - 1);
  }
  while (text[end] === " " && isCapital(text[end + 1])) {
    [, end] = wordBounds(text, end + 1, end + 1);
  }
  return [start, end];
};

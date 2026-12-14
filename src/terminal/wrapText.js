export const locateCaret = (lines, caret) => {
  const line = lines.findLastIndex(({ start }) => start <= caret);
  const index = Math.max(0, line);
  return { line: index, col: Math.min(caret - lines[index].start, lines[index].text.length) };
};

const wrapText = (text, cols) => {
  const lines = [];
  let start = 0;

  text.split("\n").forEach((paragraph) => {
    let offset = 0;

    do {
      let length = Math.min(cols, paragraph.length - offset);
      if (offset + length < paragraph.length) {
        const space = paragraph.lastIndexOf(" ", offset + length);
        if (space > offset) length = space - offset;
      }
      lines.push({ text: paragraph.slice(offset, offset + length), start: start + offset });
      offset += length;
      if (paragraph[offset] === " ") offset += 1;
    } while (offset < paragraph.length);

    start += paragraph.length + 1;
  });

  return lines;
};

export default wrapText;

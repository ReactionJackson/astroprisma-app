const MIN_NAME_LENGTH = 2;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const nameOf = (file) => file.title.trim().toUpperCase().replace(/\s+/g, " ");

export const createLinker = (files) => {
  const targets = new Map();

  files.forEach((file) => {
    const name = nameOf(file);
    if (file.kind !== "log" && name.length >= MIN_NAME_LENGTH && !targets.has(name)) targets.set(name, file.id);
  });
  if (!targets.size) return () => [];

  const names = [...targets.keys()].sort((a, b) => b.length - a.length).map((name) => escape(name).replace(/ /g, "\\s+"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${names.join("|")})(?![\\p{L}\\p{N}])`, "giu");

  return (text, selfId) => {
    const links = [];

    for (const match of text.matchAll(pattern)) {
      const id = targets.get(match[0].toUpperCase().replace(/\s+/g, " "));
      if (id && id !== selfId) links.push({ from: match.index, to: match.index + match[0].length, id });
    }
    return links;
  };
};

export const findReferences = (files, linker, id) =>
  files.filter(
    (file) =>
      file.id !== id &&
      [file.title, file.body].some((text) => linker(text, file.id).some((link) => link.id === id)),
  );

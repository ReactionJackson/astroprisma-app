import contact from "./scans/contact";
import place from "./scans/place";

// Constants:
const RESCAN_TRIES = 8;
const SCANS = { contact, place };

const fits = (scan, fact, value, file) => scan.outcomes[fact](file).includes(value);

const fromTables = (scan, fact, value) => scan.everyone.some((file) => fits(scan, fact, value, file));

export const longestRoll = (kind, facts) => {
  const { everyone, outcomes } = SCANS[kind];
  return Math.max(0, ...everyone.flatMap((file) => facts.flatMap((fact) => outcomes[fact]?.(file) ?? [])).map((value) => value.length));
};

export const canScan = (kind, fact) => Boolean(SCANS[kind]?.rolls[fact]);

export const settles = (kind, field) => Boolean(SCANS[kind]?.roots.includes(field));

export const settle = (file) => {
  const scan = SCANS[file.kind];
  if (!scan) return {};
  const settled = { ...file };
  const changes = {};

  Object.keys(scan.outcomes).forEach((fact) => {
    const value = settled[fact];
    if (!value || fits(scan, fact, value, settled) || !fromTables(scan, fact, value)) return;
    settled[fact] = scan.rolls[fact](settled);
    changes[fact] = settled[fact];
  });
  return changes;
};

export const rescan = (file, fact) => {
  const { rerolls, rolls } = SCANS[file.kind];
  const roll = rerolls?.[fact] ?? rolls[fact];
  let value = file[fact];
  for (let tries = 0; tries < RESCAN_TRIES && value === file[fact]; tries += 1) value = roll(file);
  return { [fact]: value, ...(settles(file.kind, fact) ? settle({ ...file, [fact]: value }) : {}) };
};

export const scanMissing = (file, auto = true) => {
  const scanned = { ...file };
  const found = {};

  Object.entries(SCANS[file.kind]?.rolls ?? {}).forEach(([fact, roll]) => {
    if (scanned[fact] !== undefined) return;
    scanned[fact] = auto ? roll(scanned) : "";
    found[fact] = scanned[fact];
  });
  return found;
};

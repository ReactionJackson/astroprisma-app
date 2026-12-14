const KEYS = {
  back: { key: "ESC", label: "BACK", action: { type: "back" } },
  find: { key: "^F", label: "FIND", action: { type: "find" } },
  select: { key: "↑↓", label: "SELECT", action: { type: "none" } },
  open: { key: "↵", label: "OPEN", action: { type: "enter" } },
  erase: { key: "DEL", label: "ERASE", action: { type: "erase" } },
  file: { key: "^K", label: "FILE NAME", action: { type: "fileName" } },
  field: { key: "TAB", label: "FIELD", action: { type: "nextField" } },
  logOff: { key: "ESC", label: "LOG OFF", action: { type: "back" } },
  scroll: { key: "↑↓", label: "SCROLL", action: { type: "none" } },
};

export default KEYS;

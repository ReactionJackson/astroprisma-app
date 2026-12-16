const KEYS = {
  back: { key: "ESC", label: "BACK", action: { type: "back" } },
  find: { key: "^F", label: "FIND", action: { type: "find" } },
  select: { key: "↑↓", label: "SELECT", action: { type: "none" } },
  open: { key: "↵", label: "OPEN", action: { type: "enter" } },
  erase: { key: "DEL", label: "ERASE", action: { type: "erase" } },
  eraseDoc: { key: "^D", label: "ERASE", action: { type: "eraseDoc" } },
  field: { key: "TAB", label: "FIELD", action: { type: "nextField" } },
  logOff: { key: "ESC", label: "LOG OFF", action: { type: "back" } },
};

export default KEYS;

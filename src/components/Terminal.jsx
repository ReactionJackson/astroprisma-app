import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";
import usePersistentState from "../hooks/usePersistentState";
import buildScreen from "../terminal/screens";
import createId from "../utils/createId";
import CrtScreen from "./CrtScreen";

// Constants:
const BOOT_DELAY_MS = 900;
const BOOT_DURATION_MS = 2800;
const TITLE_MAX_LENGTH = 80;
const OFF_VIEW = { name: "off" };

const caretAt = (position) => ({ start: position, end: position, backward: false });

const applySelection = (input, { start, end, backward }) =>
  input.setSelectionRange(start, end, backward ? "backward" : "forward");

// Styled Components:
const Frame = styled.div`
  position: absolute;
  inset: 0;
  outline: none;
`;

const HiddenInput = styled.textarea`
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  border: none;
  opacity: 0;
  pointer-events: none;
  resize: none;
  font-size: 16px;
`;

// Main Component:
const Terminal = ({ powered, sounds }) => {
  // State and Constants:
  const [entries, setEntries] = usePersistentState("terminal:entries", []);
  const [view, setView] = useState(OFF_VIEW);
  const [selected, setSelected] = useState(0);
  const [selection, setSelection] = useState(caretAt(0));
  const [grid, setGrid] = useState(null);
  const [wasPowered, setWasPowered] = useState(powered);
  const frameRef = useRef(null);
  const inputRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const dragRef = useRef(null);
  const entryIndex = view.name === "entry" ? entries.findIndex(({ id }) => id === view.id) : -1;
  const entry = entries[entryIndex];
  const fieldText = entry ? entry[view.field] : "";
  const screen = buildScreen({ powered, grid, view, entries, entryIndex, selected, selection });

  if (powered !== wasPowered) {
    setWasPowered(powered);
    setView(OFF_VIEW);
    setSelected(0);
  }

  // Effects:
  useEffect(() => {
    if (!powered) return;

    const boot = setTimeout(() => setView({ name: "boot" }), BOOT_DELAY_MS);
    const ready = setTimeout(() => setView({ name: "list" }), BOOT_DELAY_MS + BOOT_DURATION_MS);
    return () => {
      clearTimeout(boot);
      clearTimeout(ready);
    };
  }, [powered]);

  useLayoutEffect(() => {
    if (!pendingSelectionRef.current) return;
    applySelection(inputRef.current, pendingSelectionRef.current);
    pendingSelectionRef.current = null;
  });

  useEffect(() => {
    if (powered && view.name === "list") frameRef.current.focus({ preventScroll: true });
  }, [powered, view.name]);

  // Handlers:
  const playKey = (kind) => sounds.current?.key(kind);

  const handlePrint = () => sounds.current?.print();

  const focusField = (id, field, position) => {
    pendingSelectionRef.current = caretAt(position);
    setView({ name: "entry", id, field });
    setSelection(caretAt(position));
    inputRef.current.focus();
  };

  const positionAt = ({ row, col }, field) => {
    const action = screen.actions[row];
    if (action?.type === field) {
      return Math.min(action.start + Math.min(Math.max(col, 0), action.length), entry[field].length);
    }
    if (field === "body" && row >= screen.bodyRow) return entry.body.length;
    return null;
  };

  const updateEntry = (changes) =>
    setEntries((previous) =>
      previous.map((item) => (item.id === entry.id ? { ...item, ...changes } : item)),
    );

  const activate = (action) => {
    playKey("enter");

    if (action.type === "new") {
      const id = createId();
      setEntries((previous) => [...previous, { id, title: "", body: "", createdAt: Date.now() }]);
      focusField(id, "title", 0);
      return;
    }

    const target = entries.find(({ id }) => id === action.id);
    focusField(target.id, "body", target.body.length);
  };

  const goBack = () => {
    const isBlank = !entry.title.trim() && !entry.body.trim();

    playKey("enter");
    if (isBlank) setEntries((previous) => previous.filter(({ id }) => id !== entry.id));
    setSelected(isBlank ? 0 : entryIndex + 1);
    setView({ name: "list" });
    inputRef.current.blur();
  };

  const finishTitle = (title) => {
    playKey("enter");
    updateEntry({ title });
    focusField(entry.id, "body", entry.body.length);
  };

  const handleFrameKeyDown = (event) => {
    if (event.key === "Escape" && view.name === "entry") {
      event.preventDefault();
      goBack();
    }

    if (view.name !== "list") return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      playKey("key");
      setSelected((current) =>
        Math.min(entries.length, Math.max(0, current + (event.key === "ArrowDown" ? 1 : -1))),
      );
    }

    if (event.key === "Enter") {
      event.preventDefault();
      activate(selected === 0 ? { type: "new" } : { type: "open", id: entries[selected - 1].id });
    }
  };

  const handleTap = (point) => {
    const action = screen.actions[point.row];
    const field = action?.type === "title" || point.row < screen.bodyRow ? "title" : "body";
    const position = view.name === "entry" ? positionAt(point, field) : null;

    dragRef.current = null;

    if (view.name === "list") {
      frameRef.current.focus({ preventScroll: true });
      if (action) {
        setSelected(action.index);
        activate(action);
      }
    }

    if (view.name !== "entry") return;

    if (action?.type === "back") {
      goBack();
    } else if (position !== null) {
      dragRef.current = { field, anchor: position };
      focusField(entry.id, field, position);
    } else {
      inputRef.current.focus();
    }
  };

  const handleDrag = (point) => {
    const drag = dragRef.current;
    const position = drag && positionAt(point, drag.field);
    if (position === null || position === undefined) return;

    const range = {
      start: Math.min(drag.anchor, position),
      end: Math.max(drag.anchor, position),
      backward: position < drag.anchor,
    };
    applySelection(inputRef.current, range);
    setSelection(range);
  };

  const handleChange = (event) => {
    const { value, selectionStart } = event.target;

    if (view.field === "title" && value.includes("\n")) {
      finishTitle(value.replace(/\n/g, ""));
      return;
    }

    if (value.length < fieldText.length) playKey("back");
    else if (value[selectionStart - 1] === "\n") playKey("enter");
    else if (value[selectionStart - 1] === " ") playKey("space");
    else playKey("key");

    updateEntry({ [view.field]: value });
    setSelection(caretAt(selectionStart));
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && view.field === "title") {
      event.preventDefault();
      finishTitle(fieldText);
    }
  };

  const handleSelect = ({ target }) =>
    setSelection({
      start: target.selectionStart,
      end: target.selectionEnd,
      backward: target.selectionDirection === "backward",
    });

  // Render:
  return (
    <Frame ref={frameRef} tabIndex={-1} onKeyDown={handleFrameKeyDown}>
      <CrtScreen
        lines={screen.lines}
        cursor={screen.cursor}
        revealKey={`${view.name}:${view.id ?? ""}`}
        powered={powered}
        onGridChange={setGrid}
        onTap={handleTap}
        onDrag={handleDrag}
        onPrint={handlePrint}
      />
      <HiddenInput
        ref={inputRef}
        value={fieldText}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onSelect={handleSelect}
        maxLength={view.field === "title" ? TITLE_MAX_LENGTH : undefined}
        enterKeyHint={view.field === "title" ? "next" : "enter"}
        autoCapitalize="sentences"
        spellCheck={false}
        aria-label={view.field === "title" ? "Entry title" : "Entry text"}
      />
    </Frame>
  );
};

export default Terminal;

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { lineColumn, spanAt } from "../crt/drawText";
import useNavcom from "../hooks/useNavcom";
import { formatDate, formatTime, parseDate, shipTime } from "../terminal/calendar";
import KINDS, { FILING_KINDS, caretStart } from "../terminal/kinds";
import { fit } from "../terminal/layout";
import { createLinker } from "../terminal/links";
import buildScreen, { BOOT_MS, WELCOME_MS } from "../terminal/screens/buildScreen";
import wrapText, { locateCaret } from "../terminal/wrapText";
import CrtScreen from "./CrtScreen";

// Constants:
const BOOT_DELAY_MS = 900;
const FAST_TICK_MS = 50;
const TICK_MS = 1000;
const FLASH_MS = 2600;
const TITLE_MAX_LENGTH = 80;
const NAME_MAX_LENGTH = 32;
const DIALOG_MAX_LENGTH = 40;
const OFF = { name: "off" };
const FORM_FIELDS = ["name", "vessel", "system"];
const SETTING_LABELS = { time: "SHIP TIME", name: "OPERATOR", vessel: "VESSEL", system: "SYSTEM" };
const WORD_CHARACTER = /[\p{L}\p{N}'’-]/u;

const caretAt = (position) => ({ start: position, end: position, backward: false });

const applySelection = (input, { start, end, backward }) =>
  input.setSelectionRange(start, end, backward ? "backward" : "forward");

const isTyped = (event) => event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

const isBlank = (file) => !file.title.trim() && (!file.body.trim() || file.body === KINDS[file.kind].template);

const sameAction = (a, b) => a?.type === b?.type && a?.id === b?.id && a?.index === b?.index && a?.view?.name === b?.view?.name && a?.view?.kind === b?.view?.kind;

const wordBounds = (text, from, to) => {
  let start = from;
  let end = to;
  while (start > 0 && WORD_CHARACTER.test(text[start - 1])) start -= 1;
  while (end < text.length && WORD_CHARACTER.test(text[end])) end += 1;
  return [start, end];
};

const isCapital = (character) => Boolean(character) && character !== character.toLowerCase();

const nameAt = (text, caret) => {
  let [start, end] = wordBounds(text, caret, caret);
  if (!isCapital(text[start])) return text.slice(start, end);

  while (text[start - 1] === " " && isCapital(text[wordBounds(text, start - 1, start - 1)[0]])) {
    [start] = wordBounds(text, start - 1, start - 1);
  }
  while (text[end] === " " && isCapital(text[end + 1])) {
    [, end] = wordBounds(text, end + 1, end + 1);
  }
  return text.slice(start, end);
};

const storageUsed = () =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith("navcom:"))
    .reduce((total, key) => total + key.length + (localStorage.getItem(key)?.length ?? 0), 0);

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
  const navcom = useNavcom();
  const [view, setView] = useState(OFF);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState("");
  const [selection, setSelection] = useState(caretAt(0));
  const [dialog, setDialog] = useState(null);
  const [flash, setFlash] = useState(null);
  const [grid, setGrid] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [poweredAt, setPoweredAt] = useState(0);
  const [wasPowered, setWasPowered] = useState(powered);
  const frameRef = useRef(null);
  const inputRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const dragRef = useRef(null);
  const pressRef = useRef(null);
  const goalColumnRef = useRef(null);
  const { operators, operator, files, touch } = navcom;
  const linker = useMemo(() => createLinker(files), [files]);
  const ship = operator ? shipTime(operator.clock, now) : 0;
  const file = view.name === "doc" ? files.find(({ id }) => id === view.id) : null;
  const fieldText = file ? (file[view.field] ?? "") : "";
  const caret = selection.backward ? selection.start : selection.end;
  const minute = Math.floor(now / 60000);
  const screen = buildScreen({
    powered,
    grid,
    view,
    now,
    elapsed: now - (view.startedAt ?? now),
    operators,
    operator,
    files,
    file,
    linker,
    selected,
    draft,
    selection,
    dialog,
    flash,
    ship,
    lastLog: files.findLast(({ kind }) => kind === "log"),
    uptime: now - poweredAt,
    storage: view.name === "system" ? storageUsed() : 0,
  });
  const items = screen.items ?? [];
  const onPrompt = view.name === "list" && items[selected]?.type === "prompt";
  const typingDraft = (view.name === "login" && view.mode === "new") || view.name === "find" || onPrompt;
  const inputTarget = dialog
    ? dialog.type === "input"
      ? "dialog"
      : null
    : file
      ? "field"
      : typingDraft
        ? "draft"
        : null;
  const inputText = { dialog: dialog?.value, field: fieldText, draft }[inputTarget] ?? "";
  const isBody = inputTarget === "field" && view.field === "body";
  const maxLength = {
    dialog: DIALOG_MAX_LENGTH,
    draft: view.name === "login" ? NAME_MAX_LENGTH : TITLE_MAX_LENGTH,
    field: view.field === "hex" ? 2 : isBody ? undefined : TITLE_MAX_LENGTH,
  }[inputTarget];

  if (powered !== wasPowered) {
    setWasPowered(powered);
    setView(OFF);
    setHistory([]);
    setDialog(null);
    setDraft("");
    setSelected(0);
    if (!powered) navcom.logOut();
  }

  // Effects:
  useEffect(() => {
    if (!powered) return;

    const boot = setTimeout(() => {
      setPoweredAt(Date.now());
      setView({ name: "boot", startedAt: Date.now() });
    }, BOOT_DELAY_MS);
    return () => clearTimeout(boot);
  }, [powered]);

  useEffect(() => {
    const welcome = view.name === "login" && view.mode === "welcome";
    if (view.name !== "boot" && !welcome) return;

    const duration = welcome ? WELCOME_MS[view.returning ? "returning" : "created"] : BOOT_MS;
    const timer = setTimeout(
      () => {
        setHistory([]);
        setSelected(0);
        setView(welcome ? { name: "home", startedAt: Date.now() } : { name: "login", mode: "select", startedAt: Date.now() });
      },
      duration - (Date.now() - view.startedAt),
    );
    return () => clearTimeout(timer);
  }, [view]);

  useEffect(() => {
    if (!powered) return;

    const fast = view.name === "boot" || view.mode === "welcome";
    const timer = setInterval(() => setNow(Date.now()), fast ? FAST_TICK_MS : TICK_MS);
    return () => clearInterval(timer);
  }, [powered, view.name, view.mode]);

  useEffect(() => {
    touch();
  }, [minute, touch]);

  useLayoutEffect(() => {
    if (!pendingSelectionRef.current || !inputRef.current) return;
    applySelection(inputRef.current, pendingSelectionRef.current);
    pendingSelectionRef.current = null;
  });

  useEffect(() => {
    if (!powered) return;
    (inputTarget ? inputRef : frameRef).current?.focus({ preventScroll: true });
  }, [powered, inputTarget, view.name, view.mode, view.id]);

  // Handlers:
  const playKey = (kind) => sounds.current?.key(kind);

  const handlePrint = () => sounds.current?.print();

  const showFlash = (text) => setFlash({ text, until: Date.now() + FLASH_MS });

  const enter = (next, nextSelected = 0) => {
    setHistory((previous) => [...previous, { view, selected, selection }]);
    setView({ ...next, startedAt: Date.now() });
    setSelected(nextSelected);
    setDraft("");
    setDialog(null);
    goalColumnRef.current = null;
  };

  const restart = (next) => {
    setFlash(null);
    setHistory([]);
    setView({ ...next, startedAt: Date.now() });
    setSelected(0);
    setDraft("");
    setDialog(null);
  };

  const enterDoc = (id, field, position) => {
    enter({ name: "doc", id, field });
    pendingSelectionRef.current = caretAt(position);
    setSelection(caretAt(position));
    inputRef.current.focus({ preventScroll: true });
  };

  const focusField = (field, position) => {
    pendingSelectionRef.current = caretAt(position);
    setView((current) => ({ ...current, field }));
    setSelection(caretAt(position));
    inputRef.current.focus({ preventScroll: true });
  };

  const openFile = (id, { field = "body", at } = {}) => {
    const target = files.find((item) => item.id === id);
    if (!target) return;

    playKey("enter");
    if (file && isBlank(file)) navcom.deleteFile(file.id);
    enterDoc(id, field, at ?? (field === "body" ? caretStart(target) : target[field].length));
  };

  const goBack = () => {
    const stack = [...history];
    let previous = stack.pop();

    playKey("enter");
    if (file) {
      if (isBlank(file)) navcom.deleteFile(file.id);
      inputRef.current.blur();
    }
    while (previous?.view.name === "doc" && !files.some(({ id }) => id === previous.view.id && id !== file?.id)) {
      previous = stack.pop();
    }
    if (!previous) {
      if (view.name === "home") setDialog({ type: "confirm", text: "LOG OFF?", onYes: { type: "logOff" } });
      return;
    }

    setHistory(stack);
    setView(previous.view);
    setSelected(previous.selected);
    setDraft("");
    setDialog(null);
    goalColumnRef.current = null;
    if (previous.view.name === "doc") {
      pendingSelectionRef.current = previous.selection;
      setSelection(previous.selection);
    }
  };

  const logIn = (id) => {
    playKey("enter");
    navcom.logIn(id);
    restart({ name: "login", mode: "welcome", returning: true });
  };

  const logOff = () => {
    playKey("enter");
    navcom.logOut();
    restart({ name: "login", mode: "select" });
    showFlash("LOGGED OFF");
  };

  const skipBoot = () => {
    playKey("enter");
    restart({ name: "login", mode: "select" });
  };

  const submitForm = () => {
    const value = draft.trim().toUpperCase();
    const field = FORM_FIELDS[view.step];

    playKey("enter");
    if (field === "name" && !value) return;

    const form = { ...view.form, [field]: value };
    if (view.step < FORM_FIELDS.length - 1) {
      setView({ ...view, step: view.step + 1, form });
      setDraft(form[FORM_FIELDS[view.step + 1]] ?? "");
      return;
    }

    const created = navcom.addOperator(form);
    navcom.logIn(created.id);
    restart({ name: "login", mode: "welcome", returning: false });
  };

  const leaveForm = () => {
    playKey("enter");
    if (view.step === 0) {
      setView({ name: "login", mode: "select", startedAt: view.startedAt });
      setSelected(operators.length);
      setDraft("");
      return;
    }
    const field = FORM_FIELDS[view.step - 1];
    setView({ ...view, step: view.step - 1 });
    setDraft(view.form[field] ?? "");
  };

  const createFromPrompt = () => {
    const title = draft.trim().toUpperCase();

    playKey("enter");
    if (!title) return;

    const created = navcom.createFile(view.kind, title);
    enterDoc(created.id, "body", caretStart(created));
  };

  const ask = (next) => {
    playKey("enter");
    setDialog(next);
  };

  const askErase = () => {
    const target = screen.files?.[selected];
    if (!target) return;

    const name = target.kind === "log" ? `CYCLE ${String(target.cycle).padStart(3, "0")}` : target.title;
    ask({ type: "confirm", text: `ERASE ${fit(name || "UNTITLED", 24)}?`, onYes: { type: "deleteFile", id: target.id } });
  };

  const askOperatorErase = (target) =>
    ask({
      type: "confirm",
      text: `ERASE ${fit(target.name, 18)} AND ALL FILES?`,
      onYes: { type: "removeOperator", id: target.id },
    });

  const askFileName = () => {
    if (!file || view.field === "hex") return;

    const picked = selection.start !== selection.end ? fieldText.slice(selection.start, selection.end) : nameAt(fieldText, caret);
    const name = picked.replace(/\s+/g, " ").trim().toUpperCase();
    if (!name) {
      showFlash("PUT THE CURSOR ON A NAME FIRST");
      return;
    }
    if (linker(name).some(({ from, to }) => from === 0 && to === name.length)) {
      showFlash(`${fit(name, 24)} IS ALREADY ON FILE`);
      return;
    }
    ask({
      type: "choose",
      text: `FILE ${fit(name, 18)} AS`,
      name,
      options: FILING_KINDS.map((kind) => ({ key: KINDS[kind].key, label: KINDS[kind].label, value: kind })),
    });
  };

  const askSetting = (field) => {
    const value = field === "time" ? `${formatDate(ship)} ${formatTime(ship)}` : (operator[field] ?? "");
    ask({ type: "input", label: `${SETTING_LABELS[field]}:`, value, field });
  };

  const perform = (action) => {
    if (action.type === "deleteFile") {
      navcom.deleteFile(action.id);
      showFlash("ERASED");
    } else if (action.type === "removeOperator") {
      navcom.removeOperator(action.id);
      if (action.id === operator?.id) restart({ name: "login", mode: "select" });
      setSelected(0);
      showFlash("OPERATOR ERASED");
    } else if (action.type === "logOff") {
      logOff();
    }
  };

  const submitSetting = ({ field, value }) => {
    if (field === "time") {
      const minutes = parseDate(value);
      if (minutes === null) showFlash("DATE NOT RECOGNISED: DD MONTH YEAR HH:MM");
      else {
        navcom.setShipTime(minutes);
        showFlash("SHIP CLOCK SET");
      }
      return;
    }
    if (field === "name" && !value.trim()) {
      showFlash("NAME CANNOT BE BLANK");
      return;
    }
    navcom.updateOperator({ [field]: value.trim() });
    showFlash("SAVED");
  };

  const answer = (value) => {
    const current = dialog;

    playKey("enter");
    setDialog(null);
    if (current.type === "confirm" && value) perform(current.onYes);
    if (current.type === "choose" && value) {
      navcom.createFile(value, current.name);
      showFlash(`FILED UNDER ${KINDS[value].folder}`);
    }
    if (current.type === "input") submitSetting(current);
    if (file) inputRef.current.focus({ preventScroll: true });
  };

  const nextField = (step) => {
    if (!file) return;
    const order = file.kind === "log" ? ["title", "hex", "body"] : ["title", "body"];
    const next = order[(order.indexOf(view.field) + step + order.length) % order.length];

    playKey("key");
    focusField(next, (file[next] ?? "").length);
  };

  const pressEnter = () => {
    if (view.name === "boot") skipBoot();
    else if (view.name === "login" && view.mode === "new") submitForm();
    else if (onPrompt) createFromPrompt();
    else if (items[selected]) run(items[selected]);
  };

  const run = (action) => {
    switch (action?.type) {
      case "open":
        return openFile(action.id, action);
      case "go":
        playKey("enter");
        return enter(action.view);
      case "prompt":
        setSelected(items.length - 1);
        return inputRef.current.focus({ preventScroll: true });
      case "login":
        return logIn(action.id);
      case "newOperator":
        playKey("enter");
        setDraft("");
        return setView({ name: "login", mode: "new", step: 0, form: {}, startedAt: view.startedAt });
      case "logOff":
        return logOff();
      case "readArchive":
        playKey("enter");
        return enter({ name: "archive", index: action.index });
      case "ask":
        return askSetting(action.field);
      case "eraseOperator":
        return askOperatorErase(operator);
      case "field":
        return focusField(action.field, (file?.[action.field] ?? "").length);
      case "back":
        return goBack();
      case "find":
        return openFind();
      case "enter":
        return pressEnter();
      case "erase":
        return view.name === "login" ? operators[selected] && askOperatorErase(operators[selected]) : askErase();
      case "fileName":
        return askFileName();
      case "nextField":
        return nextField(1);
      case "answer":
        return answer(action.value);
      default:
        return undefined;
    }
  };

  const openFind = () => {
    if (!operator || view.name === "find") return;
    const picked = file && selection.start !== selection.end ? fieldText.slice(selection.start, selection.end) : "";

    playKey("enter");
    enter({ name: "find" });
    setDraft(picked.replace(/\s+/g, " ").trim().slice(0, DIALOG_MAX_LENGTH).toUpperCase());
  };

  const moveSelection = (event, step) => {
    event.preventDefault();
    playKey("key");
    setSelected(Math.min(Math.max(0, selected + step), Math.max(0, items.length - 1)));
  };

  const moveLine = (event) => {
    const { selectionStart, selectionEnd, selectionDirection } = event.target;
    const backward = selectionDirection === "backward";
    const head = backward ? selectionStart : selectionEnd;
    const anchor = backward ? selectionEnd : selectionStart;
    const lines = wrapText(fieldText, grid.cols);
    const { line, col } = locateCaret(lines, head);
    const target = line + (event.key === "ArrowDown" ? 1 : -1);
    const goal = goalColumnRef.current ?? col;

    if (!event.shiftKey && target < 0 && view.field === "body") {
      focusField("title", file.title.length);
      return;
    }
    if (!event.shiftKey && target >= lines.length && view.field === "title") {
      focusField("body", 0);
      return;
    }

    let position = target < 0 ? 0 : fieldText.length;
    if (lines[target]) position = lines[target].start + Math.min(goal, lines[target].text.length);
    goalColumnRef.current = goal;

    const range = event.shiftKey
      ? { start: Math.min(anchor, position), end: Math.max(anchor, position), backward: position < anchor }
      : caretAt(position);
    applySelection(event.target, range);
    setSelection(range);
  };

  const handleDialogKey = (event) => {
    const key = event.key.toUpperCase();

    if (event.key === "Escape") {
      event.preventDefault();
      playKey("enter");
      setDialog(null);
    } else if (dialog.type === "input" && event.key === "Enter") {
      event.preventDefault();
      answer(true);
    } else if (dialog.type === "confirm" && (key === "Y" || key === "N")) {
      event.preventDefault();
      answer(key === "Y");
    } else if (dialog.type === "choose") {
      const option = dialog.options.find((item) => item.key === key);
      event.preventDefault();
      if (option) answer(option.value);
    }
  };

  const handleMenuKey = (event) => {
    const { key } = event;
    const digit = screen.digits?.indexOf(key) ?? -1;

    if (key === "ArrowDown" || key === "ArrowUp") {
      moveSelection(event, key === "ArrowDown" ? 1 : -1);
    } else if ((key === "ArrowRight" || key === "ArrowLeft") && screen.columnStep) {
      moveSelection(event, key === "ArrowRight" ? screen.columnStep : -screen.columnStep);
    } else if (key === "Enter") {
      event.preventDefault();
      pressEnter();
    } else if (key === "Escape") {
      event.preventDefault();
      if (onPrompt && draft) setDraft("");
      else if (view.name !== "login") goBack();
    } else if ((key === "Delete" || key === "Backspace") && !onPrompt && (view.name === "list" || view.name === "login")) {
      event.preventDefault();
      run({ type: "erase" });
    } else if (digit >= 0) {
      event.preventDefault();
      setSelected(digit);
      run(items[digit]);
    } else if (view.name === "list" && !onPrompt && isTyped(event)) {
      event.preventDefault();
      playKey(key === " " ? "space" : "key");
      setDraft((current) => `${current}${key}`.toUpperCase().slice(0, TITLE_MAX_LENGTH));
      setSelected(items.length - 1);
    } else if (onPrompt && (key === "ArrowLeft" || key === "ArrowRight")) {
      event.preventDefault();
    }
  };

  const handleDocKey = (event) => {
    const { key } = event;

    if (key === "Escape") {
      event.preventDefault();
      goBack();
    } else if (event.ctrlKey && key.toLowerCase() === "k") {
      event.preventDefault();
      askFileName();
    } else if (key === "Tab") {
      event.preventDefault();
      nextField(event.shiftKey ? -1 : 1);
    } else if ((key === "ArrowUp" || key === "ArrowDown") && view.field !== "hex") {
      event.preventDefault();
      moveLine(event);
    } else {
      goalColumnRef.current = null;
      if (key === "Enter" && view.field !== "body") {
        event.preventDefault();
        playKey("enter");
        focusField("body", file.body.length);
      }
    }
  };

  const handleScrollKey = (event) => {
    const page = grid.rows - 3;
    const steps = { ArrowDown: 1, ArrowUp: -1, PageDown: page, PageUp: -page, " ": page };
    const max = screen.scroll?.max ?? 0;

    if (event.key === "Escape") {
      event.preventDefault();
      goBack();
    } else if (steps[event.key]) {
      event.preventDefault();
      playKey("key");
      setSelected(Math.min(Math.max(0, selected + steps[event.key]), max));
    }
  };

  const handleKeyDown = (event) => {
    const { key } = event;

    if (view.name === "off") return;
    if (view.name === "boot" || view.mode === "welcome") {
      if (key === "Escape" || key === "Enter" || key === " ") {
        event.preventDefault();
        if (view.name === "boot") skipBoot();
        else restart({ name: "home" });
      }
      return;
    }
    if (dialog) {
      handleDialogKey(event);
      return;
    }
    if (event.ctrlKey && key.toLowerCase() === "f") {
      event.preventDefault();
      openFind();
      return;
    }
    if (view.name === "login" && view.mode === "new") {
      if (key === "Enter") {
        event.preventDefault();
        submitForm();
      } else if (key === "Escape") {
        event.preventDefault();
        leaveForm();
      }
      return;
    }
    if (view.name === "doc") handleDocKey(event);
    else if (view.name === "archive" && view.index !== undefined) handleScrollKey(event);
    else handleMenuKey(event);
  };

  const positionAt = ({ row, col }, field) => {
    const edit = screen.lines[row]?.edit;
    if (edit?.field === field) return Math.min(edit.start + Math.min(Math.max(col, 0), edit.length), fieldText.length);
    if (field === "body" && row >= screen.bodyRow) return file.body.length;
    return null;
  };

  const handleTap = (point) => {
    const line = screen.lines[point.row];
    const action = line ? (spanAt(line, point.cell - lineColumn(line, grid.cols))?.action ?? line.action) : null;

    dragRef.current = null;
    pressRef.current = null;
    goalColumnRef.current = null;

    if (view.name === "boot") {
      skipBoot();
      return;
    }
    if (action?.link) {
      pressRef.current = { action, row: point.row, cell: point.cell };
    } else if (action && action.type !== "none") {
      const index = items.findIndex((item) => sameAction(item, action));
      if (index >= 0) setSelected(index);
      run(action);
      return;
    }
    if (dialog) return;

    if (!file) {
      (inputTarget ? inputRef : frameRef).current.focus({ preventScroll: true });
      return;
    }

    const field = line?.edit?.field ?? (point.row >= screen.bodyRow ? "body" : null);
    const position = field && (field === view.field ? positionAt(point, field) : null);
    if (!field) {
      inputRef.current.focus({ preventScroll: true });
      return;
    }
    if (field !== view.field) {
      const text = file[field];
      const edit = line?.edit;
      const target = edit ? Math.min(edit.start + Math.max(0, point.col), edit.start + edit.length) : text.length;
      dragRef.current = { field, anchor: target };
      focusField(field, target);
      return;
    }
    dragRef.current = { field, anchor: position };
    focusField(field, position);
  };

  const handleDrag = (point) => {
    const press = pressRef.current;
    if (press && (press.row !== point.row || press.cell !== point.cell)) pressRef.current = null;

    const drag = dragRef.current;
    if (!drag || drag.field !== view.field) return;
    const position = positionAt(point, drag.field);
    if (position === null || position === undefined) return;

    const range = {
      start: Math.min(drag.anchor, position),
      end: Math.max(drag.anchor, position),
      backward: position < drag.anchor,
    };
    applySelection(inputRef.current, range);
    setSelection(range);
  };

  const handleRelease = (point) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (press && press.row === point.row && press.cell === point.cell) run(press.action);
  };

  const handleChange = (event) => {
    const { selectionStart } = event.target;
    const raw = event.target.value;

    if (!inputTarget) {
      if (view.name !== "list" || raw.includes("\n")) return;
      playKey("key");
      setDraft(raw.toUpperCase().slice(0, TITLE_MAX_LENGTH));
      setSelected(items.length - 1);
      return;
    }
    if (inputTarget === "dialog") {
      setDialog((current) => ({ ...current, value: raw.replace(/\n/g, "").toUpperCase() }));
      if (raw.includes("\n")) answer(true);
      return;
    }

    const single = inputTarget === "draft" || view.field !== "body";
    if (single && raw.includes("\n")) {
      pressEnterFromInput();
      return;
    }

    let value = single ? raw.toUpperCase() : raw;
    if (inputTarget === "field" && view.field === "hex") value = value.replace(/\D/g, "").slice(0, 2);

    if (value.length < inputText.length) playKey("back");
    else if (value[selectionStart - 1] === "\n") playKey("enter");
    else if (value[selectionStart - 1] === " ") playKey("space");
    else playKey("key");

    goalColumnRef.current = null;
    if (inputTarget === "draft") {
      setDraft(value);
      if (view.name === "find") setSelected(0);
      return;
    }

    const position = Math.min(selectionStart, value.length);
    navcom.updateFile(file.id, { [view.field]: value });
    pendingSelectionRef.current = caretAt(position);
    setSelection(caretAt(position));
  };

  const pressEnterFromInput = () => {
    if (file) {
      playKey("enter");
      focusField("body", file.body.length);
    } else {
      pressEnter();
    }
  };

  const handleSelect = ({ target }) => {
    if (inputTarget !== "field") return;
    setSelection({
      start: target.selectionStart,
      end: target.selectionEnd,
      backward: target.selectionDirection === "backward",
    });
  };

  // Render:
  return (
    <Frame ref={frameRef} tabIndex={-1} onKeyDown={handleKeyDown}>
      <CrtScreen
        lines={screen.lines}
        cursor={screen.cursor}
        revealKey={`${view.name}:${view.mode ?? ""}:${view.id ?? view.kind ?? view.index ?? ""}`}
        powered={powered}
        onGridChange={setGrid}
        onTap={handleTap}
        onDrag={handleDrag}
        onRelease={handleRelease}
        onPrint={handlePrint}
      />
      <HiddenInput
        ref={inputRef}
        value={inputText}
        onChange={handleChange}
        onSelect={handleSelect}
        maxLength={maxLength}
        enterKeyHint={isBody ? "enter" : view.name === "find" ? "search" : "done"}
        autoCapitalize={isBody ? "sentences" : "characters"}
        spellCheck={false}
        aria-label={isBody ? "Entry text" : "Terminal input"}
      />
    </Frame>
  );
};

export default Terminal;

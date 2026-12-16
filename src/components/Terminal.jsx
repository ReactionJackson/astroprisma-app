import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { lineColumn, spanAt } from "../crt/drawText";
import { placeDecor } from "../terminal/decor";
import { caretAt, editText, isPrintable, nameBounds, rangeBetween, replaceRange } from "../terminal/editText";
import { exportData, pickFile, readBackup } from "../terminal/backup";
import KINDS, { DATABASE_KINDS, FILING_KINDS, NUMBERS, NUMBER_FIELDS, capNumber, limitOf, validNumber } from "../terminal/kinds";
import { editAt, editsOf, fit } from "../terminal/layout";
import { createLinker } from "../terminal/links";
import { INTAKE_STEPS, OPERATOR_FIELDS, PROSE_FIELDS, intakeFields, operatorLimit } from "../terminal/operatorFile";
import { collectLine, greeting, martyLine, purchaseLine } from "../terminal/marty";
import { canScan, rescan, scanMissing, settle, settles } from "../terminal/scan";
import buildScreen, { BOOT_MS, WELCOME_MS } from "../terminal/screens/buildScreen";
import {
  CART_MAX,
  MAX_IN_FLIGHT,
  cartLines,
  deliveryById,
  hourlyStock,
  inFlight,
  openParcel,
  parcelState,
} from "../terminal/shop";
import wrapText, { locateCaret } from "../terminal/wrapText";
import CrtScreen from "./CrtScreen";

// Constants:
const NATIVE_INPUT = window.matchMedia("(pointer: coarse)").matches;
const WASD = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };
const BOOT_DELAY_MS = 900;
const FAST_TICK_MS = 50;
const TICK_MS = 1000;
const QUICK_TICK_MS = 100;
const NOTICE_MS = 8000;
const CHIRP_GAP_MS = 350;
const SHOP_VIEWS = ["shop", "order"];
const FLASH_MS = 2600;
const DOC_NEIGHBOURS = { title: { down: "body" }, body: { up: "title" } };
const DIALOG_MAX_LENGTH = 40;
const FILED_NAME_MIN_LENGTH = 3;
const FILED_NAME_MAX_LENGTH = 40;
const FILED_NAME_MAX_WORDS = 5;
const OFF = { name: "off" };
const BLANK_ENTRY = { cycle: "", hex: "", title: "", field: null };
const ACTION_KEYS = ["type", "id", "slot", "field", "index"];

const applySelection = (input, { start, end, backward }) =>
  input.setSelectionRange(start, end, backward ? "backward" : "forward");

const sameAction = (a, b) => ACTION_KEYS.every((key) => a?.[key] === b?.[key]) && a?.view?.name === b?.view?.name && a?.view?.kind === b?.view?.kind;

const soundFor = (key) => ({ Backspace: "back", Delete: "back", Enter: "enter", " ": "space" })[key] ?? "key";

const nameFrom = (text) => {
  const name = text.replace(/\s+/g, " ").trim().toUpperCase();
  const fits = name.length >= FILED_NAME_MIN_LENGTH && name.length <= FILED_NAME_MAX_LENGTH && name.split(" ").length <= FILED_NAME_MAX_WORDS;
  return fits && !text.includes("\n") ? name : null;
};

const numberValue = (value, field) => (value === "" ? "" : String(value).padStart(NUMBERS[field].length, "0"));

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
const Terminal = ({ powered, sounds, navcom, bare }) => {
  // State and Constants:
  const [view, setView] = useState(OFF);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState("");
  const [entry, setEntry] = useState(BLANK_ENTRY);
  const [selection, setSelection] = useState(caretAt(0));
  const [dialog, setDialog] = useState(null);
  const [flash, setFlash] = useState(null);
  const [remark, setRemark] = useState(null);
  const [cart, setCart] = useState({});
  const [grid, setGrid] = useState(null);
  const [hover, setHover] = useState(null);
  const [scroll, setScroll] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [poweredAt, setPoweredAt] = useState(0);
  const frameRef = useRef(null);
  const inputRef = useRef(null);
  const pendingSelectionRef = useRef(null);
  const dragRef = useRef(null);
  const pressRef = useRef(null);
  const tappedRef = useRef(null);
  const tappingRef = useRef(false);
  const goalColumnRef = useRef(null);
  const soundedRef = useRef(false);
  const { operators, operator, files, orders, lastLog, date } = navcom;
  const arrival = orders.find((order) => !order.collectedAt && now >= order.arrivesAt && now - order.arrivesAt < NOTICE_MS);
  const arrivalId = arrival?.id;
  const linker = useMemo(() => createLinker(files), [files]);
  const file = view.name === "doc" ? files.find(({ id }) => id === view.id) : null;
  const intaking = view.name === "login" && view.mode === "new";
  const autoScan = operator?.autoScan !== false;
  const record = file ?? (view.name === "operator" ? operator : intaking ? view.form : null);
  const fieldText = record && view.field ? String(record[view.field] ?? "") : "";
  const caret = selection.backward ? selection.start : selection.end;
  const hasSelection = selection.start !== selection.end;
  const picked = record && hasSelection && !NUMBER_FIELDS.includes(view.field) ? fieldText.slice(selection.start, selection.end) : "";
  const filing = file && view.field === "body" ? picked : "";
  const scrollKey = [view.name, view.kind, view.tab, view.id].join(":");
  const screen = buildScreen({
    powered,
    grid: grid && { ...grid, bare },
    view,
    now,
    elapsed: now - (view.startedAt ?? now),
    operators,
    operator,
    decor: navcom.decor,
    files,
    orders,
    cart,
    remark,
    notice: arrival && "▲ PARCEL IN AIRLOCK · ASTRO-MART",
    file,
    linker,
    selected,
    draft,
    entry,
    selection,
    candidate: filing && nameFrom(filing),
    dialog,
    flash,
    hover: view.name === "chart" ? hover : null,
    scroll: scroll?.key === scrollKey ? scroll : null,
    date,
    lastLog,
    uptime: now - poweredAt,
    storage: view.name === "operator" ? storageUsed() : 0,
  });
  const items = screen.items ?? [];
  const onPrompt = view.name === "list" && items[selected]?.type === "prompt";
  const promptFields = view.name === "list" ? KINDS[view.kind].fields : [];
  const promptField = onPrompt ? (entry.field ?? promptFields[0]) : null;
  const inputTarget = dialog
    ? null
    : record && view.field
      ? "field"
      : onPrompt
        ? "prompt"
        : view.name === "find"
          ? "draft"
          : null;
  const activeField = { field: view.field, prompt: promptField }[inputTarget];
  const isNumber = NUMBER_FIELDS.includes(activeField);
  const isBody = activeField === "body";
  const isProse = PROSE_FIELDS.includes(activeField);
  const inputText = { field: fieldText, prompt: entry[promptField], draft }[inputTarget] ?? "";
  const maxLength = isNumber
    ? NUMBERS[activeField].length
    : isBody
      ? undefined
      : record && !file
        ? operatorLimit(activeField)
        : limitOf(file?.kind ?? view.kind, activeField);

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
        setSelected(welcome && !view.returning ? view.at : 0);
        setView(welcome && view.returning ? { name: "home", startedAt: Date.now() } : { name: "login", mode: "select", startedAt: Date.now() });
      },
      duration - (Date.now() - view.startedAt),
    );
    return () => clearTimeout(timer);
  }, [view]);

  useEffect(() => {
    if (!powered) return;

    const fast = view.name === "boot" || view.mode === "welcome" || view.mode === "new";
    const quick = SHOP_VIEWS.includes(view.name);
    const timer = setInterval(() => setNow(Date.now()), fast ? FAST_TICK_MS : quick ? QUICK_TICK_MS : TICK_MS);
    return () => clearInterval(timer);
  }, [powered, view.name, view.mode]);

  useEffect(() => {
    if (arrivalId) sounds.current?.jingle();
  }, [arrivalId, sounds]);

  useLayoutEffect(() => {
    if (!pendingSelectionRef.current || !inputRef.current) return;
    applySelection(inputRef.current, pendingSelectionRef.current);
    pendingSelectionRef.current = null;
  });

  useEffect(() => {
    if (!powered) return;
    (NATIVE_INPUT && inputTarget ? inputRef : frameRef).current?.focus({ preventScroll: true });
  }, [powered, inputTarget, view.name, view.mode, view.id, promptField]);

  // Handlers:
  const playKey = (kind) => {
    soundedRef.current = true;
    sounds.current?.key(kind);
  };

  const handlePrint = () => sounds.current?.print();

  const handleMouseDown = (event) => {
    if (NATIVE_INPUT) event.preventDefault();
  };

  const handleBlur = () => {
    if (!NATIVE_INPUT && powered) requestAnimationFrame(() => frameRef.current?.focus({ preventScroll: true }));
  };

  const showFlash = (text) => setFlash({ text, until: Date.now() + FLASH_MS });

  const focusInput = () => {
    const input = inputRef.current;
    if (!input) return;
    if (tappingRef.current && document.activeElement === input) input.blur();
    input.focus({ preventScroll: true });
  };

  const select = (range) => {
    pendingSelectionRef.current = range;
    setSelection(range);
  };

  const enter = (next, nextSelected = 0, leaving = { view, selected: tappedRef.current ?? selected }) => {
    if (leaving) setHistory((previous) => [...previous, { ...leaving, selection }]);
    setView({ ...next, startedAt: Date.now() });
    setSelected(nextSelected);
    setDraft("");
    setEntry(BLANK_ENTRY);
    setDialog(null);
    goalColumnRef.current = null;
  };

  const restart = (next) => {
    setFlash(null);
    setHistory([]);
    setView({ ...next, startedAt: Date.now() });
    setSelected(0);
    setDraft("");
    setEntry(BLANK_ENTRY);
    setDialog(null);
    setCart({});
  };

  const enterDoc = (id, field, position) => {
    enter({ name: "doc", id, field });
    select(caretAt(position));
    focusInput();
  };

  const focusField = (field, position, current = record) => {
    settleFacts(current);
    setView((current) => ({ ...current, field }));
    select(caretAt(position));
    focusInput();
  };

  const openFile = (id, { field = "body", at } = {}) => {
    const target = files.find((item) => item.id === id);
    if (!target) return;
    const missing = scanMissing(target, autoScan);

    playKey("enter");
    if (Object.keys(missing).length) navcom.updateFile(id, missing);
    enterDoc(id, field, at ?? String(target[field] ?? "").length);
  };

  const goBack = () => {
    const stack = [...history];
    let previous = stack.pop();

    playKey("enter");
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
    setEntry(BLANK_ENTRY);
    setDialog(null);
    goalColumnRef.current = null;
    if (previous.view.name === "doc") select(previous.selection);
  };

  const jump = ({ view: next, at = 0 }) => {
    const [root = { view: { name: "home" }, selected: 0 }] = history;

    settleFacts();
    playKey("enter");
    setHistory([]);
    if (next.name === "home") enter(root.view, root.selected, null);
    else enter(next, at, root);
  };

  const ask = (next) => {
    playKey("enter");
    setDialog(next);
  };

  const leaveDoc = () => {
    if (view.name === "operator" && !operator.name.trim()) {
      showFlash("NAME REQUIRED");
      return;
    }
    settleFacts();
    goBack();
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

  const showStep = (step, reveal) => {
    const field = intakeFields(step)[0]?.field ?? null;
    setView((current) => ({ ...current, step, field, stepAt: reveal ? Date.now() : 0 }));
    setScroll(null);
    select(caretAt(String(view.form[field] ?? "").length));
  };

  const submitIntake = (form = view.form) => {
    const blank = intakeFields(view.step).some(({ field }) => !String(form[field] ?? "").trim());

    playKey("enter");
    if (blank) {
      showFlash(view.step ? "RESPONSE REQUIRED" : "ALL FIELDS REQUIRED");
      return;
    }
    if (view.step < INTAKE_STEPS - 1) {
      showStep(view.step + 1, true);
      return;
    }

    const created = navcom.addOperator({
      ...Object.fromEntries(OPERATOR_FIELDS.map((field) => [field, String(form[field] ?? "").trim()])),
      autoScan: form.autoScan,
    });
    restart({ name: "login", mode: "welcome", returning: false, id: created.id, at: operators.length });
  };

  const leaveIntake = () => {
    playKey("enter");
    if (view.step === 0) {
      setView({ name: "login", mode: "select", startedAt: view.startedAt });
      setSelected(operators.length);
      return;
    }
    showStep(view.step - 1, false);
  };

  const openOperatorFile = () => {
    playKey("enter");
    enter({ name: "operator", field: "name" });
    select(caretAt(operator.name.length));
    focusInput();
  };

  const blockingField = (field) =>
    promptFields
      .slice(0, promptFields.indexOf(field))
      .find((name) => NUMBER_FIELDS.includes(name) && !(NUMBERS[name].optional && !entry[name]) && !validNumber(name, entry[name]));

  const holdPrompt = (field) => {
    const { label, max } = NUMBERS[field];
    setEntry((current) => ({ ...current, field }));
    showFlash(`${label} MUST BE 01-${max}`);
  };

  const movePrompt = (step) => {
    const next = promptFields[promptFields.indexOf(promptField) + step];
    if (!next) return;
    if (step > 0 && blockingField(next)) {
      holdPrompt(blockingField(next));
      return;
    }
    playKey("key");
    setEntry((current) => ({ ...current, field: next }));
  };

  const createFromPrompt = () => {
    const title = entry.title.trim();
    const blocker = blockingField("title");

    playKey("enter");
    if (blocker) {
      holdPrompt(blocker);
      return;
    }
    if (!title) {
      showFlash(`${view.kind === "log" ? "TITLE" : "NAME"} REQUIRED`);
      return;
    }

    const numbers = promptFields.filter((name) => NUMBER_FIELDS.includes(name)).map((name) => [name, numberValue(entry[name], name)]);
    const created = navcom.createFile(view.kind, { title, ...Object.fromEntries(numbers) });
    enterDoc(created.id, "body", created.body.length);
  };

  const startPrompt = (event) => {
    const { key } = event;
    const field = blockingField("title") ?? "title";
    const numeric = NUMBER_FIELDS.includes(field);
    const typed = numeric ? key.replace(/\D/g, "") : key.toUpperCase();

    event.preventDefault();
    playKey("key");
    setSelected(items.length - 1);
    setEntry((current) => ({ ...current, field, [field]: `${current[field]}${typed}`.slice(0, numeric ? NUMBERS[field].length : limitOf(view.kind, field)) }));
    focusInput();
  };

  const askErase = (target = screen.files?.[selected], onYes = "deleteFile") => {
    if (!target) return;

    const name = target.kind === "log" ? `CYC ${numberValue(target.cycle, "cycle")}` : target.title;
    ask({ type: "confirm", text: `ERASE ${fit(name || "UNTITLED", 24)}?`, onYes: { type: onYes, id: target.id } });
  };

  const importBackup = async () => {
    const picked = await pickFile();
    if (!picked) return;

    const data = await readBackup(picked);
    if (!data) return showFlash("FILE NOT RECOGNISED");
    navcom.importOperator(data);
    setSelected(operators.length);
    showFlash("OPERATOR IMPORTED");
  };

  const askOperatorErase = (target) =>
    ask({
      type: "confirm",
      text: `ERASE ${fit(target.name, 18)} AND ALL FILES?`,
      onYes: { type: "removeOperator", id: target.id },
    });

  const askFileName = () => {
    const name = nameFrom(filing);
    if (!name) {
      showFlash(filing.trim().length < FILED_NAME_MIN_LENGTH ? "SELECTION TOO SHORT" : "SELECTION TOO LONG");
      return;
    }
    if (linker(name).some(({ from, to }) => from === 0 && to === name.length)) {
      showFlash(`${fit(name, 24)} IS ALREADY ON FILE`);
      return;
    }
    ask({
      type: "choose",
      text: "FILE AS",
      name,
      options: FILING_KINDS.map((kind) => ({ key: KINDS[kind].key, label: KINDS[kind].label, value: kind })),
    });
  };

  const fileName = (name, kind) => {
    navcom.createFile(kind, { title: name });
    select(caretAt(selection.end));
    showFlash(`FILED UNDER ${KINDS[kind].folder}`);
  };

  const say = (line) => {
    if (Date.now() - (remark?.at ?? 0) > CHIRP_GAP_MS) sounds.current?.chirp();
    setRemark({ ...(typeof line === "string" ? martyLine(line) : line), at: Date.now() });
  };

  const enterShop = (tab) => {
    const stocked = hourlyStock(Date.now()).map(({ id }) => id);

    playKey("enter");
    setCart((current) => Object.fromEntries(Object.entries(current).filter(([id]) => stocked.includes(id))));
    enter({ name: "shop", tab });
    say(greeting(Date.now()));
  };

  const switchTab = (tab, at = 0) => {
    if (tab === view.tab) return;
    const states = orders.map((order) => parcelState(order, Date.now()));

    playKey("key");
    setView((current) => ({ ...current, tab }));
    setSelected(at);
    if (tab !== "orders") say(tab);
    else if (states.includes("arrived")) say("ordersArrived");
    else say(states.some((state) => state === "flight" || state === "delayed") ? "ordersFlight" : "ordersEmpty");
  };

  const switchDatabase = (kind) => {
    if (kind === view.kind) return;
    playKey("key");
    setView((current) => ({ ...current, kind }));
    setSelected(0);
    setEntry(BLANK_ENTRY);
  };

  const rescanField = () => {
    if (!canScan(file.kind, view.field)) return;
    const changes = rescan(file, view.field);

    playKey("enter");
    navcom.updateFile(file.id, changes);
    select(caretAt(changes[view.field].length));
  };

  const settleFacts = (current = file) => {
    if (!current || !autoScan || !settles(current.kind, view.field)) return;
    const changes = settle(current);
    if (Object.keys(changes).length) navcom.updateFile(current.id, changes);
  };

  const changeCart = (id, step) => {
    const qty = Math.min(CART_MAX, Math.max(0, (cart[id] ?? 0) + step));

    playKey("key");
    if (qty !== (cart[id] ?? 0)) setCart((current) => ({ ...current, [id]: qty }));
  };

  const placeOrder = (deliveryId) => {
    const at = Date.now();
    const lines = cartLines(cart, at);

    playKey(lines.length ? "enter" : "key");
    if (!lines.length) {
      showFlash("STOCK CHANGED");
      return;
    }
    if (inFlight(orders, at).length >= MAX_IN_FLIGHT) {
      showFlash(`${MAX_IN_FLIGHT} PARCELS ALREADY IN FLIGHT`);
      say("full");
      return;
    }
    const order = navcom.placeOrder(lines, deliveryById(deliveryId));
    setCart({});
    enter({ name: "order", id: order.id }, 0, { view: { ...view, tab: "orders" }, selected: 0 });
    say(purchaseLine(order));
  };

  const openUp = (order, paid) => {
    const result = openParcel(order, paid);
    const next = { name: "order", id: order.id, mode: "note" };

    result.files.forEach(({ kind, ...details }) => navcom.createFile(kind, details));
    navcom.updateOrder(order.id, { collectedAt: Date.now(), lost: result.lost, result: result.text });
    playKey("enter");
    if (view.name === "order") setView({ ...next, startedAt: Date.now() });
    else enter(next);
    say(collectLine(order, result));
  };

  const collect = (id) => {
    const order = orders.find((item) => item.id === id);
    if (!order || order.collectedAt) return;
    if (order.mishap?.type !== "customs") {
      openUp(order, true);
      return;
    }
    say("customs");
    ask({
      type: "popup",
      title: "PIRATE CUSTOMS",
      text: [`PIRATES WANT ${order.mishap.fee} SERUM`, "TO RELEASE YOUR PARCEL."],
      options: [
        { label: `PAY ${order.mishap.fee}`, value: "pay" },
        { label: "REFUSE", value: "refuse" },
      ],
      choice: 0,
      onYes: { type: "customs", id },
    });
  };

  const openOrder = (id) => {
    const order = orders.find((item) => item.id === id);
    const state = order && parcelState(order, Date.now());
    if (!order) return;
    if (state === "arrived") {
      collect(id);
      return;
    }
    playKey("enter");
    enter({ name: "order", id, mode: order.collectedAt ? "note" : undefined });
    if (state === "delayed") say("delayed");
    else if (state === "flight") say("waiting");
  };

  const perform = (action) => {
    if (action.type === "deleteFile") {
      navcom.deleteFile(action.id);
      showFlash("ERASED");
    } else if (action.type === "deleteDoc") {
      navcom.deleteFile(action.id);
      goBack();
      showFlash("DELETED");
    } else if (action.type === "removeOperator") {
      navcom.removeOperator(action.id);
      if (action.id === operator?.id) restart({ name: "login", mode: "select" });
      setSelected(0);
      showFlash("OPERATOR ERASED");
    } else if (action.type === "logOff") {
      logOff();
    } else if (action.type === "customs") {
      openUp(
        orders.find(({ id }) => id === action.id),
        action.value === "pay",
      );
    }
  };

  const answer = (value) => {
    const current = dialog;

    playKey("enter");
    setDialog(null);
    if (value && current.onYes) perform({ ...current.onYes, value });
    if (current.type === "choose" && value) fileName(current.name, value);
    focusInput();
  };

  const nextField = (step, quiet = false, current = record) => {
    const order = file ? [...(screen.order ?? KINDS[file.kind].fields), "body"] : screen.order;
    const next = order[(order.indexOf(view.field) + step + order.length) % order.length];

    if (!quiet) playKey("key");
    focusField(next, String(current[next] ?? "").length, current);
  };

  const saveRecord = (changes) => {
    if (file) navcom.updateFile(file.id, changes);
    else if (intaking) setView((current) => ({ ...current, form: { ...current.form, ...changes } }));
    else navcom.updateOperator(changes);
  };

  const writeField = (raw, range, key) => {
    let value = isBody || isProse ? raw : raw.replace(/\n/g, " ");
    if (!isBody && !isNumber) value = (isProse ? value : value.toUpperCase()).slice(0, maxLength);
    if (isNumber) value = capNumber(view.field, value.replace(/\D/g, "").slice(0, maxLength));
    if (value === fieldText && raw !== fieldText && key.length === 1) return;

    if (value !== fieldText) {
      playKey(soundFor(key));
      saveRecord({ [view.field]: value });
    } else playKey("key");
    goalColumnRef.current = null;
    select({ ...range, start: Math.min(range.start, value.length), end: Math.min(range.end, value.length) });
    if (isNumber && validNumber(view.field, value) && fieldText.length < maxLength) nextField(1, true, { ...file, [view.field]: value });
  };

  const writeInput = (raw, key) => {
    if (inputTarget === "prompt" && isNumber && NUMBERS[promptField].optional && !inputText && /^[A-Z]$/i.test(key)) {
      playKey("key");
      setEntry((current) => ({ ...current, field: "title", title: `${current.title}${key.toUpperCase()}`.slice(0, limitOf(view.kind, "title")) }));
      return;
    }
    let value = raw.replace(/\n/g, " ").toUpperCase();
    if (isNumber) value = value.replace(/\D/g, "");
    value = value.slice(0, maxLength);
    if (inputTarget === "prompt" && isNumber) value = capNumber(promptField, value);
    if (value === inputText) return;

    playKey(soundFor(key));
    if (inputTarget === "draft") setDraft(value);
    if (view.name === "find") setSelected(0);
    if (inputTarget === "prompt") {
      const full = isNumber && validNumber(promptField, value) && inputText.length < maxLength;
      const next = full ? (promptFields[promptFields.indexOf(promptField) + 1] ?? promptField) : promptField;
      setEntry((current) => ({ ...current, [promptField]: value, field: next }));
    }
  };

  const typeInto = (event) => {
    if (NATIVE_INPUT || !(isPrintable(event) || event.key === "Backspace")) return;
    event.preventDefault();
    writeInput(editText(inputText, caretAt(inputText.length), event).text, event.key);
  };

  const pressEnter = () => {
    if (view.name === "boot") skipBoot();
    else if (intaking && view.field === null) submitIntake();
    else if (onPrompt) createFromPrompt();
    else if (screen.shortcuts?.Enter) run(screen.shortcuts.Enter);
    else if (items[selected]) run(items[selected]);
  };

  const run = (action) => {
    switch (action?.type) {
      case "open":
        return openFile(action.id, action);
      case "hex":
        return playKey("key");
      case "shipAt":
        playKey("enter");
        return navcom.updateOperator({ shipHex: action.id });
      case "go":
        playKey("enter");
        return enter(action.view);
      case "jump":
        return jump(action);
      case "prompt":
        setSelected(items.length - 1);
        return focusInput();
      case "promptField":
        setSelected(items.length - 1);
        focusInput();
        if (blockingField(action.field)) return holdPrompt(blockingField(action.field));
        playKey("key");
        return setEntry((current) => ({ ...current, field: action.field }));
      case "login":
        return logIn(action.id);
      case "newOperator":
        playKey("enter");
        select(caretAt(0));
        return setView(({ startedAt }) => ({ name: "login", mode: "new", step: 0, field: intakeFields(0)[0].field, form: {}, startedAt, stepAt: Date.now() }));
      case "operatorFile":
        return openOperatorFile();
      case "intakeDone":
        return submitIntake();
      case "scanChoice":
        if (action.submit) return submitIntake({ ...view.form, autoScan: action.value });
        playKey("key");
        return setView((current) => ({ ...current, form: { ...current.form, autoScan: action.value } }));
      case "logOff":
        return logOff();
      case "shop":
        return enterShop(action.tab);
      case "shopTab":
        return switchTab(action.tab, action.at);
      case "databaseTab":
        return switchDatabase(action.kind);
      case "rescan":
        return rescanField();
      case "cart":
        return changeCart(action.id, action.step);
      case "select":
        return selectItem(action.at);
      case "delivery":
        setView((current) => ({ ...current, delivery: action.id }));
        playKey("key");
        if (action.at === undefined || action.at === selected) return undefined;
        setSelected(action.at);
        return screen.remarks?.[action.at] && say(screen.remarks[action.at]);
      case "placeOrder":
        return placeOrder(action.value);
      case "order":
        return openOrder(action.id);
      case "collect":
        return collect(action.id);
      case "decor":
        playKey("key");
        return navcom.updateDecor(placeDecor(navcom.decor, action.slot, action.id));
      case "toggleScan":
        playKey("enter");
        return navcom.updateOperator({ autoScan: !autoScan });
      case "exportData":
        playKey("enter");
        exportData({ operator, files, orders, date });
        return showFlash("DATA EXPORTED");
      case "importOperator":
        playKey("enter");
        return importBackup();
      case "eraseOperator":
        return askOperatorErase(operator);
      case "field":
        return focusField(action.field, String(record?.[action.field] ?? "").length);
      case "back":
        if (intaking) return leaveIntake();
        return record ? leaveDoc() : goBack();
      case "find":
        return openFind();
      case "enter":
        return pressEnter();
      case "erase":
        return view.name === "login" ? operators[selected] && askOperatorErase(operators[selected]) : askErase();
      case "eraseDoc":
        return file && askErase(file, "deleteDoc");
      case "fileName":
        return askFileName();
      case "nextField":
        return nextField(1);
      case "answer":
        return answer(action.value);
      case "confirmPopup":
        return answer(dialog.options[dialog.choice].value);
      default:
        return undefined;
    }
  };

  const openFind = () => {
    if (!operator || view.name === "find") return;

    playKey("enter");
    enter({ name: "find" });
    setDraft(picked.replace(/\s+/g, " ").trim().slice(0, DIALOG_MAX_LENGTH).toUpperCase());
  };

  const selectItem = (next) => {
    playKey("key");
    setSelected(next);
    if (next !== selected && screen.remarks?.[next]) say(screen.remarks[next]);
  };

  const moveSelection = (event, step) => {
    event.preventDefault();
    selectItem(Math.min(Math.max(0, selected + step), Math.max(0, items.length - 1)));
  };

  const moveLine = (event) => {
    const anchor = selection.backward ? selection.end : selection.start;
    const { width, indent } = screen.wraps?.[view.field] ?? { width: grid.cols, indent: 0 };
    const lines = wrapText(`${" ".repeat(indent)}${fieldText}`, width);
    const { line, col } = locateCaret(lines, caret + indent);
    const target = line + (event.key === "ArrowDown" ? 1 : -1);
    const goal = goalColumnRef.current ?? col;
    const { up, down } = (screen.neighbours ?? DOC_NEIGHBOURS)[view.field] ?? {};

    playKey("key");
    if (!event.shiftKey && target < 0 && up) {
      focusField(up, String(record[up] ?? "").length);
      return;
    }
    if (!event.shiftKey && target >= lines.length && down) {
      focusField(down, 0);
      return;
    }

    let position = target < 0 ? 0 : fieldText.length;
    if (lines[target]) position = Math.max(0, lines[target].start + Math.min(goal, lines[target].text.length) - indent);
    goalColumnRef.current = goal;
    select(event.shiftKey ? rangeBetween(anchor, position) : caretAt(position));
  };

  const handleDialogKey = (event) => {
    const { key } = event;
    const letter = key.toUpperCase();

    if (key === "Escape") {
      event.preventDefault();
      playKey("enter");
      setDialog(null);
    } else if (dialog.type === "popup") {
      const option = dialog.options.find(({ label }) => label[0] === letter);
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Tab: event.shiftKey ? -1 : 1 }[key];
      if (step) {
        event.preventDefault();
        playKey("key");
        setDialog((current) => ({ ...current, choice: (current.choice + step + current.options.length) % current.options.length }));
      } else if (key === "Enter") {
        event.preventDefault();
        answer(dialog.options[dialog.choice].value);
      } else if (option) {
        event.preventDefault();
        answer(option.value);
      }
    } else if (dialog.type === "confirm" && (letter === "Y" || letter === "N")) {
      event.preventDefault();
      answer(letter === "Y");
    } else if (dialog.type === "choose") {
      const option = dialog.options.find((item) => item.key === letter);
      event.preventDefault();
      if (option) answer(option.value);
    }
  };

  const handleIntakeKey = (event) => {
    const { key } = event;

    if (key === "Tab") {
      event.preventDefault();
      nextField(event.shiftKey ? -1 : 1);
    } else if (screen.shortcuts?.[key]) {
      event.preventDefault();
      run(screen.shortcuts[key]);
    } else if (key === "Enter" && (event.ctrlKey || event.metaKey || view.field === null)) {
      event.preventDefault();
      submitIntake();
    } else if (key === "Enter" && !isProse) {
      event.preventDefault();
    } else if (key === "Escape") {
      event.preventDefault();
      leaveIntake();
    } else if (view.field) editKey(event);
  };

  const handlePromptKey = (event) => {
    const { key } = event;
    const blank = promptFields.every((field) => !entry[field]);

    if (key === "Escape") {
      event.preventDefault();
      goBack();
    } else if (key === "Tab" && !(blank && screen.shortcuts?.Tab)) {
      event.preventDefault();
      movePrompt(event.shiftKey ? -1 : 1);
    } else if (screen.shortcuts?.[key]) {
      event.preventDefault();
      if (blank) run(screen.shortcuts[key]);
    } else if (key === "ArrowUp") {
      moveSelection(event, -1);
    } else if (key === "Backspace" && !inputText) {
      event.preventDefault();
      movePrompt(-1);
    } else if (key === "Enter") {
      event.preventDefault();
      createFromPrompt();
    } else typeInto(event);
  };

  const handleMenuKey = (event) => {
    const { key } = event;
    const digit = screen.digits?.indexOf(key) ?? -1;

    if (screen.shortcuts?.[key]) {
      event.preventDefault();
      run(screen.shortcuts[key]);
    } else if (screen.moves && key in screen.moves) {
      event.preventDefault();
      if (screen.moves[key] === undefined) return;
      playKey("key");
      setSelected(screen.moves[key]);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      moveSelection(event, key === "ArrowDown" ? 1 : -1);
    } else if ((key === "ArrowRight" || key === "ArrowLeft") && screen.across) {
      const step = screen.across[selected] - selected;
      if ((key === "ArrowRight") === step > 0) moveSelection(event, step);
      else event.preventDefault();
    } else if (key === "Enter") {
      event.preventDefault();
      pressEnter();
    } else if (key === "Escape") {
      event.preventDefault();
      if (view.name !== "login") run({ type: "back" });
    } else if ((key === "Delete" || key === "Backspace") && (view.name === "list" || view.name === "login")) {
      event.preventDefault();
      run({ type: "erase" });
    } else if (digit >= 0) {
      event.preventDefault();
      runAt(digit, items[digit]);
    } else if (view.name === "list" && isPrintable(event) && key !== " ") {
      startPrompt(event);
    } else if (inputTarget === "draft") {
      typeInto(event);
    }
  };

  const handleDocKey = (event) => {
    const { key } = event;

    if (key === "Escape") {
      event.preventDefault();
      leaveDoc();
    } else if (key === "Tab") {
      nextField(event.shiftKey ? -1 : 1);
    } else if (key === "Enter" && filing) {
      event.preventDefault();
      askFileName();
    } else if (key === "Enter" && !isBody && !isProse) {
      event.preventDefault();
    } else editKey(event);
  };

  const editKey = (event) => {
    const { key } = event;
    const atEdge = !hasSelection && ((key === "ArrowRight" && caret === fieldText.length) || (key === "ArrowLeft" && caret === 0));

    if ((key === "ArrowUp" || key === "ArrowDown") && (!isNumber || screen.neighbours)) {
      event.preventDefault();
      moveLine(event);
    } else if (isNumber && atEdge) {
      event.preventDefault();
      nextField(key === "ArrowRight" ? 1 : -1);
    } else if (!NATIVE_INPUT) {
      const result = key === "Enter" ? replaceRange(fieldText, selection, "\n") : editText(fieldText, selection, event);
      if (!result) return;
      event.preventDefault();
      writeField(result.text, result.selection, key);
    }
  };

  const handleKeyDown = (event) => {
    const { key } = event;
    setScroll((current) => (current && !current.follow ? { ...current, follow: true } : current));
    const arrow = !inputTarget && dialog?.type !== "choose" && isPrintable(event) && WASD[key.toLowerCase()];

    if (arrow) return handleKeyDown({ key: arrow, preventDefault: () => event.preventDefault() });

    if (key === "Tab") event.preventDefault();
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
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "f") {
      event.preventDefault();
      openFind();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "s") {
      event.preventDefault();
      if (file) rescanField();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "d") {
      event.preventDefault();
      run({ type: "eraseDoc" });
      return;
    }
    if (intaking) handleIntakeKey(event);
    else if (inputTarget === "field") handleDocKey(event);
    else if (onPrompt) handlePromptKey(event);
    else handleMenuKey(event);
  };

  const handleCopy = (event) => {
    if (NATIVE_INPUT || !picked) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", picked);
  };

  const handleCut = (event) => {
    if (NATIVE_INPUT || !picked) return;
    handleCopy(event);
    const result = replaceRange(fieldText, selection, "");
    writeField(result.text, result.selection, "Backspace");
  };

  const handlePaste = (event) => {
    if (NATIVE_INPUT || !inputTarget) return;
    const pasted = event.clipboardData.getData("text/plain");

    event.preventDefault();
    if (inputTarget !== "field") {
      writeInput(`${inputText}${pasted}`, "v");
      return;
    }
    const result = replaceRange(fieldText, selection, pasted);
    writeField(result.text, result.selection, "v");
  };

  const positionAt = ({ row, col }, field) => {
    const edit = editsOf(screen.lines[row]).find((item) => item.field === field);
    if (edit) return Math.min(edit.start + Math.min(Math.max(col - edit.from, 0), edit.length), fieldText.length);
    if (field === "body" && row >= screen.bodyRow) return file.body.length;
    return null;
  };

  const runAt = (index, action) => {
    setSelected(index);
    tappedRef.current = index;
    run(action);
    tappedRef.current = null;
  };

  const runTapped = (action, rowAction) => {
    const index = [action, rowAction].map((each) => items.findIndex((item) => sameAction(item, each))).find((found) => found >= 0);

    soundedRef.current = false;
    if (index === undefined) run(action);
    else runAt(index, action);
    if (!soundedRef.current) playKey("key");
  };

  const tapAt = (point) => {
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
      pressRef.current = { action, rowAction: line.action, row: point.row, cell: point.cell };
    } else if (action && action.type !== "none") {
      runTapped(action, line.action);
      return;
    }
    if (dialog) return;
    if (!record) {
      if (inputTarget) focusInput();
      return;
    }

    const edit = editAt(line, point.cell);
    const field = edit?.field ?? (point.row >= screen.bodyRow ? "body" : null);
    if (!field) {
      focusInput();
      return;
    }
    if (field !== view.field) {
      const target = edit ? edit.start + Math.min(Math.max(0, point.col - edit.from), edit.length) : String(record[field] ?? "").length;
      dragRef.current = { field, anchor: target };
      focusField(field, target);
      return;
    }
    const position = positionAt(point, field);
    dragRef.current = { field, anchor: position };
    focusField(field, position);
  };

  const handleTap = (point) => {
    tappingRef.current = true;
    tapAt(point);
    tappingRef.current = false;
  };

  const handleDoubleTap = (point) => {
    const edit = editAt(screen.lines[point.row], point.cell);
    if (!record || dialog || !edit) return;

    const text = String(record[edit.field] ?? "");
    const [start, end] = nameBounds(text, Math.min(edit.start + Math.max(0, point.cell - edit.from), text.length));
    if (start === end) return;
    dragRef.current = null;
    setView((current) => ({ ...current, field: edit.field }));
    select({ start, end, backward: false });
  };

  const handleDrag = (point) => {
    const press = pressRef.current;
    if (press && (press.row !== point.row || press.cell !== point.cell)) pressRef.current = null;

    const drag = dragRef.current;
    if (!drag || drag.field !== view.field) return;
    const position = positionAt(point, drag.field);
    if (position === null || position === undefined) return;
    select(rangeBetween(drag.anchor, position));
  };

  const handleRelease = (point) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (press && press.row === point.row && press.cell === point.cell) runTapped(press.action, press.rowAction);
  };

  const handleHover = (point) => setHover(point);

  const handleWheel = (step) => {
    const bar = screen.scrollbar;
    if (!bar || dialog) return;
    const first = Math.min(Math.max(bar.first + step, 0), Math.max(0, bar.total - bar.rows));
    if (first !== bar.first) setScroll({ key: scrollKey, first, follow: false });
  };

  const handleChange = (event) => {
    const raw = event.target.value;
    const position = event.target.selectionStart;
    if (!inputTarget) return;
    if (!isBody && !isProse && raw.includes("\n")) {
      pressEnter();
      return;
    }

    const key = raw.length < inputText.length ? "Backspace" : (raw[position - 1] ?? "");
    if (inputTarget === "field") writeField(raw, caretAt(position), key);
    else writeInput(raw, key);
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
    <Frame
      ref={frameRef}
      tabIndex={-1}
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
      onCopy={handleCopy}
      onCut={handleCut}
      onPaste={handlePaste}
      onBlur={handleBlur}
    >
      <CrtScreen
        lines={screen.lines}
        scrollbar={screen.scrollbar}
        cursor={screen.cursor}
        revealKey={`${view.name}:${view.mode ?? ""}:${view.id ?? (DATABASE_KINDS.includes(view.kind) ? "database" : view.kind) ?? view.index ?? ""}`}
        powered={powered}
        onGridChange={setGrid}
        onTap={handleTap}
        onDoubleTap={handleDoubleTap}
        onDrag={handleDrag}
        onRelease={handleRelease}
        onHover={handleHover}
        onWheel={handleWheel}
        onPrint={handlePrint}
      />
      {NATIVE_INPUT && (
        <HiddenInput
          ref={inputRef}
          value={inputText}
          onChange={handleChange}
          onSelect={handleSelect}
          maxLength={maxLength}
          enterKeyHint={isBody || isProse ? "enter" : view.name === "find" ? "search" : "done"}
          autoCapitalize={isBody || isProse ? "sentences" : "characters"}
          inputMode={isNumber ? "numeric" : "text"}
          spellCheck={false}
          aria-label={isBody ? "Entry text" : "Terminal input"}
        />
      )}
    </Frame>
  );
};

export default Terminal;

import { useMemo, useState } from "react";
import { nextDate, randomEpoch } from "../terminal/calendar";
import { decorFrom } from "../terminal/decor";
import { OPERATOR_FIELDS } from "../terminal/operatorFile";
import { scanMissing } from "../terminal/scan";
import { createOrder, itemById, linesOf } from "../terminal/shop";
import createId from "../utils/createId";
import usePersistentState from "./usePersistentState";

// Constants:
const LEGACY_KEY = "terminal:entries";
const OPERATORS_KEY = "navcom:operators";

const filesKey = (id) => `navcom:files:${id}`;

const ordersKey = (id) => `navcom:orders:${id}`;

const newOperator = (details) => ({
  id: createId(),
  ...Object.fromEntries(OPERATOR_FIELDS.map((field) => [field, details[field] ?? ""])),
  autoScan: details.autoScan !== false,
  epoch: randomEpoch(),
  createdAt: Date.now(),
});

const readList = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? [];
  } catch {
    return [];
  }
};

const migrateLegacy = () => {
  const legacy = readList(LEGACY_KEY);
  if (!legacy.length) return [];

  const operator = newOperator({ name: "CAPTAIN" });
  let date = operator.epoch;
  const files = legacy.map((entry, index) => {
    if (index) date = nextDate(date, false);
    return { id: entry.id, kind: "log", title: entry.title, body: entry.body, cycle: index + 1, hex: "", date, createdAt: entry.createdAt };
  });

  localStorage.setItem(filesKey(operator.id), JSON.stringify(files));
  return [operator];
};

const useNavcom = () => {
  const [operators, setOperators] = usePersistentState(OPERATORS_KEY, migrateLegacy);
  const [decor, setDecor] = usePersistentState("navcom:decor", () => decorFrom(readList(OPERATORS_KEY)));
  const [operatorId, setOperatorId] = useState(null);
  const [files, setFiles] = usePersistentState(operatorId && filesKey(operatorId), []);
  const [orders, setOrders] = usePersistentState(operatorId && ordersKey(operatorId), []);
  const known = useMemo(() => orders.filter((order) => linesOf(order).every(({ itemId }) => itemById(itemId))), [orders]);
  const operator = operators.find(({ id }) => id === operatorId) ?? null;
  const lastLog = operatorId ? files.findLast(({ kind }) => kind === "log") : undefined;
  const date = lastLog?.date ?? operator?.epoch ?? operator?.clock?.at ?? 0;

  const updateOperator = (changes) =>
    setOperators((previous) => previous.map((item) => (item.id === operatorId ? { ...item, ...changes } : item)));

  const updateDecor = (changes) => setDecor((previous) => ({ ...previous, ...changes }));

  const addOperator = (details) => {
    const created = newOperator(details);
    setOperators((previous) => [...previous, created]);
    return created;
  };

  const removeOperator = (id) => {
    localStorage.removeItem(filesKey(id));
    localStorage.removeItem(ordersKey(id));
    setOperators((previous) => previous.filter((item) => item.id !== id));
    if (id === operatorId) setOperatorId(null);
  };

  const createFile = (kind, { title, cycle, body, ...facts }) => {
    const file = {
      id: createId(),
      kind,
      title,
      ...scanMissing({ kind, ...facts }, operator.autoScan !== false),
      ...facts,
      body: body ?? "",
      date,
      createdAt: Date.now(),
    };

    if (kind === "log") {
      file.cycle = cycle;
      if (lastLog) file.date = nextDate(lastLog.date, !cycle || Number(cycle) === Number(lastLog.cycle));
    }
    setFiles((previous) => [...previous, file]);
    return file;
  };

  const updateFile = (id, changes) =>
    setFiles((previous) => previous.map((file) => (file.id === id ? { ...file, ...changes } : file)));

  const deleteFile = (id) => setFiles((previous) => previous.filter((file) => file.id !== id));

  const importOperator = ({ operator, files, orders }) => {
    const imported = { ...operator, id: createId(), createdAt: Date.now() };
    localStorage.setItem(filesKey(imported.id), JSON.stringify(files));
    localStorage.setItem(ordersKey(imported.id), JSON.stringify(orders));
    setOperators((previous) => [...previous, imported]);
  };

  const placeOrder = (lines, delivery) => {
    const order = { ...createOrder(lines, delivery), date };
    setOrders((previous) => [...previous, order]);
    return order;
  };

  const updateOrder = (id, changes) =>
    setOrders((previous) => previous.map((order) => (order.id === id ? { ...order, ...changes } : order)));

  return {
    operators,
    operator,
    files: operatorId ? files : [],
    orders: operatorId ? known : [],
    lastLog,
    date,
    addOperator,
    removeOperator,
    updateOperator,
    decor,
    updateDecor,
    logIn: setOperatorId,
    logOut: () => setOperatorId(null),
    createFile,
    updateFile,
    deleteFile,
    importOperator,
    placeOrder,
    updateOrder,
  };
};

export default useNavcom;

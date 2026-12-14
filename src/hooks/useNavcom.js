import { useCallback, useState } from "react";
import { randomEpoch, randomGap, shipTime } from "../terminal/calendar";
import KINDS from "../terminal/kinds";
import createId from "../utils/createId";
import usePersistentState from "./usePersistentState";

// Constants:
const LEGACY_KEY = "terminal:entries";

const filesKey = (id) => `navcom:files:${id}`;

const newOperator = ({ name, vessel = "", system = "" }, now) => ({
  id: createId(),
  name,
  vessel,
  system,
  cycles: 0,
  clock: { at: randomEpoch(), real: now },
  createdAt: now,
  lastSeen: now,
});

const readLegacy = () => {
  try {
    return JSON.parse(localStorage.getItem(LEGACY_KEY)) ?? [];
  } catch {
    return [];
  }
};

const migrateLegacy = () => {
  const legacy = readLegacy();
  if (!legacy.length) return [];

  const now = Date.now();
  const operator = newOperator({ name: "CAPTAIN" }, now);
  let date = operator.clock.at;
  const files = legacy.map((entry, index) => {
    if (index) date += randomGap();
    return { id: entry.id, kind: "log", title: entry.title, body: entry.body, cycle: index + 1, hex: "", date, createdAt: entry.createdAt };
  });

  localStorage.setItem(filesKey(operator.id), JSON.stringify(files));
  return [{ ...operator, cycles: files.length, clock: { at: date, real: now } }];
};

const useNavcom = () => {
  const [operators, setOperators] = usePersistentState("navcom:operators", migrateLegacy);
  const [operatorId, setOperatorId] = useState(null);
  const [files, setFiles] = usePersistentState(operatorId && filesKey(operatorId), []);
  const operator = operators.find(({ id }) => id === operatorId) ?? null;

  const changeOperator = useCallback(
    (id, changes) =>
      setOperators((previous) =>
        previous.map((item) =>
          item.id === id ? { ...item, ...(typeof changes === "function" ? changes(item) : changes) } : item,
        ),
      ),
    [setOperators],
  );

  const touch = useCallback(() => {
    if (operatorId) changeOperator(operatorId, { lastSeen: Date.now() });
  }, [operatorId, changeOperator]);

  const updateOperator = (changes) => changeOperator(operatorId, changes);

  const addOperator = (details) => {
    const created = newOperator(details, Date.now());
    setOperators((previous) => [...previous, created]);
    return created;
  };

  const removeOperator = (id) => {
    localStorage.removeItem(filesKey(id));
    setOperators((previous) => previous.filter((item) => item.id !== id));
    if (id === operatorId) setOperatorId(null);
  };

  const logIn = (id) => {
    const now = Date.now();
    changeOperator(id, (item) => ({ clock: { at: shipTime(item.clock, item.lastSeen), real: now }, lastSeen: now }));
    setOperatorId(id);
  };

  const logOut = () => {
    touch();
    setOperatorId(null);
  };

  const createFile = (kind, title, body = KINDS[kind].template ?? "") => {
    const now = Date.now();
    const current = shipTime(operator.clock, now);
    const last = files.findLast((file) => file.kind === "log");
    const file = { id: createId(), kind, title, body, date: current, createdAt: now };

    if (kind === "log") {
      file.cycle = (last?.cycle ?? 0) + 1;
      file.hex = last?.hex ?? "";
      file.date = last ? current + randomGap() : current;
      updateOperator({ clock: { at: file.date, real: now }, cycles: file.cycle, lastSeen: now });
    }
    setFiles((previous) => [...previous, file]);
    return file;
  };

  const updateFile = (id, changes) =>
    setFiles((previous) => previous.map((file) => (file.id === id ? { ...file, ...changes } : file)));

  const deleteFile = (id) => setFiles((previous) => previous.filter((file) => file.id !== id));

  const setShipTime = (minutes) => updateOperator({ clock: { at: minutes, real: Date.now() } });

  return {
    operators,
    operator,
    files: operatorId ? files : [],
    touch,
    addOperator,
    removeOperator,
    updateOperator,
    logIn,
    logOut,
    createFile,
    updateFile,
    deleteFile,
    setShipTime,
  };
};

export default useNavcom;

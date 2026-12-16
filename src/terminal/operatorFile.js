export const SHORT_LIMIT = 32;
export const PROSE_LIMIT = 800;

export const SECTIONS = [
  {
    title: "USER",
    fields: [
      { field: "name", label: "NAME" },
      { field: "origin", label: "ORIGIN" },
      { field: "role", label: "ROLE" },
    ],
  },
  {
    title: "SHIP",
    fields: [
      { field: "vessel", label: "NAME" },
      { field: "class", label: "CLASS" },
      { field: "system", label: "SYSTEM" },
    ],
  },
  {
    title: "PROFILE",
    fields: [
      { field: "history", label: "HISTORY", prose: true },
      { field: "resolve", label: "RESOLVE", prose: true },
      { field: "burdens", label: "BURDENS", prose: true },
      { field: "purpose", label: "PURPOSE", prose: true },
    ],
  },
];

const FIELDS = SECTIONS.flatMap(({ fields }) => fields);

const pick = (...names) => names.map((name) => FIELDS.find(({ field }) => field === name));

const shipName = (vessel = "") => {
  const name = vessel.trim();
  return name.startsWith("THE ") ? name : `THE ${name}`;
};

export const STATS = SECTIONS.slice(0, 2);

export const GREETING = ["NEW OPERATOR DETECTED. NO RECORD ON FILE.", "THIS TERMINAL NEEDS TO KNOW WHO IT IS WORKING FOR."];

export const QUESTIONS = [
  {
    field: "history",
    say: ({ vessel }) => [`WELCOME ABOARD ${shipName(vessel)}.`, "MY RECORDS HOLD NOTHING BEFORE TODAY.", "TELL ME YOUR HISTORY, HOW DID YOU GET HERE?"],
  },
  { field: "resolve", say: () => ["HMM. INTERESTING, INTERESTING.", "NOT EVERYONE MAKES IT THIS FAR OUT.", "WHAT HAS KEPT YOU GOING ALL THIS TIME?"] },
  { field: "burdens", say: () => ["AH, I SEE. HOW VERY CURIOUS.", "BUT LIFE OUT HERE TAKES ITS TOLL.", "SO TELL ME, WHAT DO YOU STRUGGLE WITH?"] },
  { field: "purpose", say: ({ system = "" }) => ["FASCINATING. AND NOW THE BIG ONE.", `WHY HAVE YOU COME TO ${system.trim()}?`, "WHAT DO YOU HOPE TO FIND HERE?"] },
];

export const SCAN_QUESTION = ["UNDERSTOOD. FINALLY, A PRACTICAL MATTER.", "SHALL I ENABLE AUTO-SCAN TECHNOLOGY?", "IT FILES HOW THE PLACES AND PEOPLE YOU ENCOUNTER APPEAR."];

export const SCAN_STEP = QUESTIONS.length + 1;

export const INTAKE_STEPS = SCAN_STEP + 1;

export const intakeFields = (step) => {
  if (step === SCAN_STEP) return [];
  return step ? pick(QUESTIONS[step - 1].field) : STATS.flatMap(({ fields }) => fields);
};

export const OPERATOR_FIELDS = FIELDS.map(({ field }) => field);

export const PROSE_FIELDS = FIELDS.filter(({ prose }) => prose).map(({ field }) => field);

export const operatorLimit = (field) => (PROSE_FIELDS.includes(field) ? PROSE_LIMIT : SHORT_LIMIT);

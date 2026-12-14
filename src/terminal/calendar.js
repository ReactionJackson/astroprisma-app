export const MONTHS = ["AUREL", "VESPER", "HALCYON", "CINDER", "MERIDIAN", "TALLOW", "NADIR", "LUMEN", "THRESH", "UMBRA"];

const DAYS_IN_MONTH = 36;
const MINUTES_PER_DAY = 1440;
const MINUTES_PER_MONTH = DAYS_IN_MONTH * MINUTES_PER_DAY;
const MINUTES_PER_YEAR = MONTHS.length * MINUTES_PER_MONTH;
const FIRST_YEAR = 2960;
const YEAR_SPREAD = 420;
const MIN_GAP_HOURS = 3;
const MAX_GAP_HOURS = 216;

const two = (value) => String(value).padStart(2, "0");

export const splitDate = (minutes) => {
  const year = Math.floor(minutes / MINUTES_PER_YEAR);
  const ofYear = minutes - year * MINUTES_PER_YEAR;
  const dayOfYear = Math.floor(ofYear / MINUTES_PER_DAY);
  const ofDay = ofYear % MINUTES_PER_DAY;

  return {
    year,
    month: Math.floor(dayOfYear / DAYS_IN_MONTH),
    day: (dayOfYear % DAYS_IN_MONTH) + 1,
    hour: Math.floor(ofDay / 60),
    minute: ofDay % 60,
  };
};

export const joinDate = ({ year, month, day, hour = 0, minute = 0 }) =>
  year * MINUTES_PER_YEAR + month * MINUTES_PER_MONTH + (day - 1) * MINUTES_PER_DAY + hour * 60 + minute;

export const formatDate = (minutes, short = false) => {
  const { year, month, day } = splitDate(minutes);
  return `${two(day)} ${short ? MONTHS[month].slice(0, 3) : MONTHS[month]} ${year}`;
};

export const formatTime = (minutes) => {
  const { hour, minute } = splitDate(minutes);
  return `${two(hour)}:${two(minute)}`;
};

export const formatSpan = (minutes) => {
  const hours = Math.round(minutes / 60);
  if (hours < 1) return "UNDER AN HOUR";
  if (hours < 48) return `${hours} HOUR${hours === 1 ? "" : "S"}`;
  return `${Math.round(hours / 24)} DAYS`;
};

export const parseDate = (text) => {
  const match = text
    .trim()
    .toUpperCase()
    .match(/^(\d{1,2})\s+([A-Z]{3,})\s+(\d{1,5})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (!match) return null;

  const [, day, name, year, hour = "0", minute = "0"] = match;
  const month = MONTHS.findIndex((candidate) => candidate.startsWith(name));
  const values = { year: Number(year), month, day: Number(day), hour: Number(hour), minute: Number(minute) };
  if (month < 0 || values.day < 1 || values.day > DAYS_IN_MONTH || values.hour > 23 || values.minute > 59) return null;
  return joinDate(values);
};

export const randomEpoch = () =>
  joinDate({
    year: FIRST_YEAR + Math.floor(Math.random() * YEAR_SPREAD),
    month: Math.floor(Math.random() * MONTHS.length),
    day: 1 + Math.floor(Math.random() * DAYS_IN_MONTH),
    hour: Math.floor(Math.random() * 24),
    minute: Math.floor(Math.random() * 60),
  });

export const randomGap = () =>
  Math.round((MIN_GAP_HOURS + (MAX_GAP_HOURS - MIN_GAP_HOURS) * Math.random() ** 2.4) * 60);

export const shipTime = (clock, now) => clock.at + Math.max(0, Math.floor((now - clock.real) / 60000));

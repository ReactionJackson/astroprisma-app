export const MONTHS = ["AUREL", "VESPER", "HALCYON", "CINDER", "MERIDIAN", "TALLOW", "NADIR", "LUMEN", "THRESH", "UMBRA"];

const DAYS_IN_MONTH = 36;
const MINUTES_PER_DAY = 1440;
const DAYS_PER_YEAR = MONTHS.length * DAYS_IN_MONTH;
const FIRST_YEAR = 2960;
const YEAR_SPREAD = 420;
const MAX_DAYS_IN_CYCLE = 2;
const MAX_DAYS_BETWEEN_CYCLES = 14;

const two = (value) => String(value).padStart(2, "0");

const dayOf = (minutes) => Math.floor(minutes / MINUTES_PER_DAY);

export const formatDate = (minutes, short = false) => {
  const days = dayOf(minutes);
  const year = Math.floor(days / DAYS_PER_YEAR);
  const dayOfYear = days - year * DAYS_PER_YEAR;
  const month = MONTHS[Math.floor(dayOfYear / DAYS_IN_MONTH)];
  return `${two((dayOfYear % DAYS_IN_MONTH) + 1)} ${short ? month.slice(0, 3) : month} ${year}`;
};

export const formatTime = (milliseconds) => {
  const time = new Date(milliseconds);
  return `${two(time.getHours())}:${two(time.getMinutes())}`;
};

export const randomEpoch = () =>
  (FIRST_YEAR * DAYS_PER_YEAR + Math.floor(Math.random() * YEAR_SPREAD * DAYS_PER_YEAR)) * MINUTES_PER_DAY;

export const nextDate = (minutes, sameCycle) => {
  const days = sameCycle
    ? Math.floor(Math.random() ** 2 * (MAX_DAYS_IN_CYCLE + 1))
    : 1 + Math.floor(Math.random() ** 1.6 * MAX_DAYS_BETWEEN_CYCLES);
  return (dayOf(minutes) + days) * MINUTES_PER_DAY;
};

// Unit conversions and calendar facts. The one place plain numbers may live in core logic (TP-005 1.4).
export const MS_PER_DAY = 86_400_000;
export const DAYS_PER_WEEK = 7;
export const HOURS_PER_DAY = 24;
export const MINUTES_PER_HOUR = 60;
export const SECONDS_PER_MINUTE = 60;
export const METERS_PER_KM = 1000;
/** Guards float error when flooring (e.g. 1.1 * 30). */
export const FLOAT_EPSILON = 1e-9;
export const MS_PER_SECOND = 1000;
export const PERCENT = 100;
export const RAD_TO_DEG = 180 / Math.PI;
/** Targets (muscle groups, areas) a session title names. A display length, not a plan number. */
export const TITLE_TARGETS = 2;

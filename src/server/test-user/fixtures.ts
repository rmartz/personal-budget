/**
 * Days to build the sample data on, by their local calendar. Its months follow
 * the day it is built and a weekly Budget's amounts differ by month, so these
 * cover both sides of a year's end, a month's last days and an ordinary day.
 */
export const SEED_DAYS = [
  { day: "December 16", now: new Date(2026, 11, 16, 12) },
  { day: "December 31", now: new Date(2026, 11, 31, 23, 59) },
  { day: "January 1", now: new Date(2027, 0, 1) },
  { day: "January 31", now: new Date(2027, 0, 31, 12) },
  { day: "February 28", now: new Date(2027, 1, 28, 12) },
  { day: "March 1", now: new Date(2027, 2, 1) },
];

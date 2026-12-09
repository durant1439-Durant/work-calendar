"use strict";
const DAY = 86400000;
const today = () => dateKey(new Date());
function dateKey(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
const atDay = (k) => new Date(k + "T12:00:00");
function shift(k, n) {
  let d = atDay(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
const days = (a, b) => Math.round((atDay(b) - atDay(a)) / DAY);
const uid = () => crypto.randomUUID();
const initialCategories = [
  ["work", "업무"],
  ["personal", "개인"],
  ["basketball", "운동"],
  ["relationship", "가족"],
  ["study", "공부"],
  ["development", "취미"],
  ["health", "건강"],
  ["uncategorized", "미분류"],
].map(([id, name], i) => ({
  id,
  name,
  color: [
    "#5660bf",
    "#b46a39",
    "#aa782b",
    "#ad637c",
    "#427aaa",
    "#895da5",
    "#388163",
    "#747474",
  ][i],
  emoji: "",
}));
const defaults = {
  alerts: false,
  defaultLead: "",
  hideDone: false,
  features: {},
  privateAlerts: false,
};
const newState = () => ({
  schema: 2,
  items: [],
  categories: structuredClone(initialCategories),
  projects: [],
  templates: [],
  prefs: structuredClone(defaults),
  sent: {},
  snoozes: {},
});
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("employee-planner-v2")
    : null;
let database;
function openDB() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const r = indexedDB.open("moaru-pc-local", 1);
    r.onupgradeneeded = () => {
      for (const name of ["data", "files", "settings"])
        r.result.createObjectStore(name);
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return database;
}
async function readStore(store, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function change(fn, { files = [], silent = false } = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let next, error;
    const tx = db.transaction(["data", "files"], "readwrite");
    const data = tx.objectStore("data");
    const req = data.get("planner");
    req.onsuccess = () => {
      try {
        next = req.result || newState();
        fn(next);
        if (!silent) next.revision = uid();
        for (const [key, blob] of files) tx.objectStore("files").put(blob, key);
        data.put(next, "planner");
      } catch (e) {
        error = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      if (!silent) channel?.postMessage("updated");
      resolve(next);
    };
    tx.onabort = () => reject(error || tx.error);
    tx.onerror = () => {};
  });
}
const lunarCache = new Map();
function solarFor(year, month, day, leap = false) {
  const id = [year, month, day, leap].join("/");
  if (lunarCache.has(id)) return lunarCache.get(id);
  const c = new KoreanLunarCalendar();
  let value = null;
  if (
    c.setLunarDate(year, month, day, leap) &&
    !!c.getLunarCalendar().intercalation === leap
  ) {
    const s = c.getSolarCalendar();
    value = dateKey(new Date(s.year, s.month - 1, s.day, 12));
  }
  lunarCache.set(id, value);
  return value;
}
function occurs(i, k) {
  if (!i.date || k < i.date || (i.until && k > i.until)) return false;
  if (k === i.date) return true;
  const d = atDay(k),
    weekday = d.getDay();
  switch (i.repeat) {
    case "daily":
      return true;
    case "weekdays":
      return weekday > 0 && weekday < 6;
    case "weekly":
      return weekday === atDay(i.date).getDay();
    case "custom":
      return (i.weekdays || []).includes(weekday);
    case "monthly":
      return k.slice(8) === i.date.slice(8);
    case "yearly":
      if (i.lunar)
        return [d.getFullYear() - 1, d.getFullYear()].some(
          (y) => solarFor(y, i.lunar.month, i.lunar.day, i.lunar.leap) === k,
        );
      return k.slice(5) === i.date.slice(5);
    default:
      return false;
  }
}
function normalize(i) {
  return {
    ...i,
    id: i.id || uid(),
    title: String(i.title || "제목 없음"),
    detail: String(i.detail || ""),
    type: i.type || "event",
    category: i.category || "uncategorized",
    date: i.date || "",
    endDate: i.endDate || i.date || "",
    repeat: i.repeat || "none",
    completedDates: i.completedDates || [],
    exceptions: i.exceptions || {},
    attachments: i.attachments || [],
    updatedAt: i.updatedAt || new Date().toISOString(),
  };
}
function occurrence(i, key) {
  const e = i.exceptions?.[key];
  if (e?.cancelled) return null;
  const span = i.date && i.endDate ? Math.max(0, days(i.date, i.endDate)) : 0;
  return {
    ...i,
    date: key,
    endDate: shift(key, span),
    ...e,
    origin: key,
    done:
      (i.completedDates || []).includes(key) ||
      ((!i.repeat || i.repeat === "none") && !!i.completed),
  };
}
function range(items, start, end) {
  const out = [];
  for (const i of items) {
    if (i.deletedAt || !i.date) continue;
    const append = (k) => {
      const o = occurrence(i, k);
      if (o && o.date <= end && o.endDate >= start) out.push(o);
    };
    if (i.repeat === "none" || !i.repeat) {
      append(i.date);
      continue;
    }
    const first = shift(start, -Math.max(0, days(i.date, i.endDate || i.date)));
    for (let k = first < i.date ? i.date : first; k <= end; k = shift(k, 1))
      if (occurs(i, k) && !Object.hasOwn(i.exceptions || {}, k)) append(k);
    for (const k of Object.keys(i.exceptions || {})) append(k);
  }
  return out.sort((a, b) =>
    (a.date + a.startTime).localeCompare(b.date + b.startTime),
  );
}
function setDone(i, key, yes) {
  if (i.repeat === "none" || !i.repeat) i.completed = yes;
  const keys = new Set(i.completedDates || []);
  if (yes) keys.add(key);
  else keys.delete(key);
  i.completedDates = [...keys];
  i.updatedAt = new Date().toISOString();
}
function dueAt(o) {
  if (
    o.type === "note" ||
    o.done ||
    o.reminderMinutes == null ||
    o.reminderMinutes === "" ||
    (!o.startTime && !o.allDay)
  )
    return NaN;
  return (
    new Date(o.date + "T" + (o.allDay ? "09:00" : o.startTime)).getTime() -
    Number(o.reminderMinutes) * 60000
  );
}
function alarmKey(o) {
  return o.id + "|" + o.origin + "|" + dueAt(o);
}

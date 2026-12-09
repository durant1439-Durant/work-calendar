"use strict";
let S,
  view = "calendar",
  selected = today(),
  month = selected.slice(0, 7),
  filter = "",
  needle = "",
  phase = "all",
  kind = "",
  from = "",
  to = "",
  installEvent,
  folderHandle;
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const names = {
  calendar: "달력",
  today: "오늘",
  tasks: "할 일",
  notes: "메모",
  list: "통합 목록",
  projects: "프로젝트",
  trash: "휴지통",
  settings: "설정",
};
const features = {
  projects: "프로젝트·실적",
  templates: "복사·양식",
  bulk: "사진·텍스트 일괄 등록",
  files: "첨부파일",
  advanced: "기간·음력·반복 상세",
  widget: "작은 일정 창",
};
const on = (k) => S.prefs.features?.[k] !== false;
const types = { event: "일정", task: "할 일", note: "메모" };
const cat = (id) =>
  S.categories.find((c) => c.id === id) || {
    name: "미분류",
    color: "#777777",
    emoji: "",
  };
const idItem = (id) => S.items.find((i) => i.id === id);
const live = () => S.items.filter((i) => !i.deletedAt);
const opt = (value, label, current) =>
  `<option value="${esc(value)}" ${String(value) === String(current) ? "selected" : ""}>${esc(label)}</option>`;
const btn = (label, action, id = "", key = "", cls = "") =>
  `<button type="button" class="${cls}" data-act="${action}" data-id="${esc(id)}" data-key="${esc(key)}">${esc(label)}</button>`;
const field = (label, content) =>
  `<label class="field">${label}${content}</label>`;
const input = (name, type, value = "", extra = "") =>
  `<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>`;
const select = (name, choices, current) =>
  `<select name="${name}">${choices.map(([v, l]) => opt(v, l, current)).join("")}</select>`;
const section = (title, content) =>
  `<details><summary>${title}</summary>${content}</details>`;
const checked = (v) => (v ? "checked" : "");
const check = (name, label, v) =>
  `<label class="check"><input type="checkbox" name="${name}" ${checked(v)}>${label}</label>`;
const catSelect = (name, current, all = false) =>
  select(
    name,
    [
      ...(all ? [["", "모든 분류"]] : []),
      ...S.categories.map((c) => [c.id, c.emoji + " " + c.name]),
    ],
    current,
  );
const empty = (s) => `<p class="muted">${s}</p>`;
let flashTimer;
function flash(msg) {
  $("#status").textContent = msg;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => ($("#status").textContent = ""), 5500);
}
function modal(title, body) {
  const d = $("#dialog");
  if (d.open) d.close();
  d.innerHTML = `<header><h2>${esc(title)}</h2>${btn("닫기", "close")}</header>${body}`;
  d.showModal();
}
function closeDialog() {
  $("#dialog").close();
}
async function save(fn, options) {
  S = await change(fn, options);
  render();
}
const stamp = () => new Date().toISOString();
const widget = new URLSearchParams(location.search).has("compact");
const validColor = (s) => (/^#[a-f0-9]{6}$/i.test(s) ? s : "#777777");
function row(o) {
  const key = o.origin || o.date || "",
    done = o.done ?? o.completed;
  return `<div class="row ${done ? "done" : ""}">${btn(done ? "☑" : "☐", "done", o.id, key)}<i class="dot" style="background:${validColor(cat(o.category).color)}"></i><button type="button" class="row-title" data-act="detail" data-id="${esc(o.id)}" data-key="${esc(key)}">${esc(o.emoji || cat(o.category).emoji)} ${esc(o.title)}</button><small>${esc(o.allDay ? "종일" : o.startTime || types[o.type])}</small></div>`;
}
function rows(arr) {
  return arr.length ? arr.map(row).join("") : empty("표시할 항목이 없습니다.");
}
function calendar() {
  const first = month + "-01",
    start = shift(first, -atDay(first).getDay()),
    end = shift(start, 41);
  const entries = range(
    live().filter((i) => !i.projectOnly && (!filter || i.category === filter)),
    start,
    end,
  );
  function dayItems(k) {
    return entries.filter(
      (o) =>
        o.date <= k &&
        o.endDate >= k &&
        !(S.prefs.hideDone && o.done && o.endDate < today()),
    );
  }
  const grid = Array.from({ length: 42 }, (_, i) => {
    const k = shift(start, i),
      hol = YHKoreanHolidays.label(k),
      items = dayItems(k);
    return `<button data-act="date" data-id="${k}" class="day ${k === today() ? "today" : ""} ${k === selected ? "selected" : ""} ${k.slice(0, 7) !== month ? "other" : ""}"><b class="${hol ? "holiday" : ""}">${Number(k.slice(8))} ${esc(hol || "")}</b>${items
      .slice(0, 3)
      .map((o) => `<small>${esc(o.title)}</small>`)
      .join(
        "",
      )}${items.length > 3 ? `<small>+${items.length - 3}</small>` : ""}</button>`;
  }).join("");
  return `<div class="bar">${btn("‹", "month", "-1")}${input("month", "month", month)}${btn("›", "month", "1")}${btn("오늘", "date", today())}${catSelect("filter", filter, true)}${btn("분류 관리", "categories")}</div><div class="split"><section class="card"><div class="grid">${[..."일월화수목금토"].map((d) => `<b class="weekday">${d}</b>`).join("")}${grid}</div></section><section class="card"><h2>${selected}</h2>${rows(dayItems(selected))}${btn("이 날짜에 일정 추가", "new", "event", selected)}</section></div>`;
}
function listing() {
  const filters = `<div class="bar">${input("needle", "search", needle, 'placeholder="제목·본문·분류 검색" aria-label="검색"')}${catSelect("filter", filter, true)}${select(
    "phase",
    [
      ["all", "전체 상태"],
      ["open", "미완료"],
      ["done", "완료"],
    ],
    phase,
  )}${view === "list" ? select("kind", [["", "모든 종류"], ...Object.entries(types)], kind) : ""}</div>`;
  const items = live().filter(
    (i) =>
      (!filter || filter === i.category) &&
      (!needle ||
        [i.title, i.detail, cat(i.category).name]
          .join(" ")
          .toLowerCase()
          .includes(needle.toLowerCase())),
  );
  if (view === "notes")
    return (
      filters +
      rows(
        items
          .filter(
            (i) =>
              i.type === "note" &&
              (phase === "all" || (phase === "done") === !!i.completed),
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      )
    );
  if (view === "today") {
    const a = range(items, today(), today()),
      tasks = a.filter((o) => o.type === "task");
    return (
      `<h2>${today()}</h2><p>오늘 할 일 ${tasks.filter((o) => o.done).length} / ${tasks.length} 완료</p>` +
      rows(a) +
      `<h2>앞으로 일주일</h2>` +
      range(items, shift(today(), 1), shift(today(), 7))
        .map((o) => `<small>${o.date}</small>${row(o)}`)
        .join("")
    );
  }
  let a = [];
  if (view === "list" && (from || to)) {
    if (from && to && from > to)
      return (
        filters + dateFilters() + empty("종료일을 시작일 이후로 설정하세요.")
      );
    a = range(items, from || shift(to, -365), to || shift(from, 365));
  } else
    for (const i of items) {
      if (i.repeat === "none" || !i.date) {
        a.push(i.date ? occurrence(i, i.date) : i);
        continue;
      }
      const upcoming = range([i], today(), shift(today(), 400)).find(
        (o) => !o.done,
      );
      if (upcoming) a.push(upcoming);
      for (const k of i.completedDates || []) {
        const o = occurrence(i, k);
        if (o) a.push(o);
      }
      if (!upcoming && !i.completedDates?.length) a.push(occurrence(i, i.date));
    }
  a = a
    .filter(Boolean)
    .filter(
      (o) =>
        (!kind || view !== "list" || kind === o.type) &&
        (phase === "all" || (phase === "done") === !!(o.done ?? o.completed)),
    );
  if (view === "tasks") {
    const tasks = a
      .filter((o) => o.type === "task")
      .sort(
        (a, b) =>
          (({ high: 0, normal: 1, low: 2 })[a.priority] ?? 1) -
          ({ high: 0, normal: 1, low: 2 }[b.priority] ?? 1),
      );
    return (
      filters +
      [
        ["오늘·지연", (o) => !o.done && o.date <= today()],
        ["예정", (o) => !o.done && o.date > today()],
        ["완료", (o) => o.done],
      ]
        .map(
          ([l, p]) =>
            `<section class="card"><h2>${l}</h2>${rows(tasks.filter(p))}</section>`,
        )
        .join("")
    );
  }
  const history =
    phase === "open"
      ? ""
      : items
          .flatMap((i) =>
            Object.entries(i.history || {})
              .filter(
                ([k, h]) =>
                  (!from || h.date >= from) &&
                  (!to || h.date <= to) &&
                  (!kind || kind === i.type),
              )
              .map(([k, h]) =>
                btn(
                  h.date + " · " + h.title + " · 이전 규칙 완료 이력",
                  "history",
                  i.id,
                  k,
                ),
              ),
          )
          .join("");
  return (
    filters +
    dateFilters() +
    history +
    a
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .map((o) => `<small>${esc(o.date || "날짜 없는 메모")}</small>${row(o)}`)
      .join("")
  );
}
function dateFilters() {
  return `<div class="bar">${field("조회 시작일", input("from", "date", from))}${field("조회 종료일", input("to", "date", to))}${btn("기간 해제", "clear-range")}</div>`;
}
function render() {
  document.documentElement.style.colorScheme = S.prefs.theme || "light dark";
  $("#nav").innerHTML = Object.entries(names)
    .filter(([k]) => k !== "projects" || on(k) || S.projects.length)
    .map(([k, n]) => btn(n, "nav", k, "", view === k ? "primary" : ""))
    .join("");
  $("#tools").innerHTML =
    btn("＋ 새 일정", "new", "event", "", "primary") +
    btn("할 일", "new", "task") +
    btn("메모", "new", "note") +
    btn("문장 입력", "quick") +
    (on("bulk") ? btn("사진·텍스트", "bulk") : "") +
    (on("templates") ? btn("양식", "templates") : "");
  const el = $("#main");
  if (widget) {
    $("#mast").hidden = true;
    $("#mast").style.display = "none";
    el.innerHTML = `<div class="bar"><strong>작은 일정 창</strong>${input("selected", "date", selected)}${catSelect("filter", filter, true)}${btn("새 일정", "new", "event", selected)}${btn("새 메모", "new", "note")}</div><h2>일정</h2>${rows(range(live(), selected, selected).filter((i) => !filter || i.category === filter))}<h2>메모</h2>${rows(live().filter((i) => i.type === "note" && (!filter || i.category === filter)))}`;
    return;
  }
  el.innerHTML =
    `<h1>${names[view]}</h1>` +
    (view === "calendar"
      ? calendar()
      : view === "settings"
        ? settings()
        : view === "trash"
          ? trash()
          : view === "projects"
            ? projectPage()
            : listing());
}
function go(v) {
  view = v;
  filter = "";
  phase = "all";
  kind = "";
  needle = "";
  render();
}
function detail(id, key) {
  const i = idItem(id);
  if (!i) return;
  const o = key ? occurrence(i, key) : i;
  if (!o) return;
  const files = o.attachments || [];
  modal(
    o.title,
    `<p>${esc(types[i.type])} · ${esc(cat(o.category).name)} · ${esc(o.date || "날짜 없음")} ${o.endDate && o.endDate !== o.date ? "~ " + esc(o.endDate) : ""} ${esc(o.startTime || "")} ${esc(o.endTime || "")}</p><p class="note">${esc(o.detail)}</p><div id="media"></div><div class="actions">${btn("수정", "edit", id)}${i.repeat !== "none" ? btn("이 회차만 수정", "edit-one", id, key) + btn("이 회차 취소", "cancel-one", id, key) : ""}${on("templates") ? btn("복사", "copy", id, key) + btn("양식으로 저장", "template", id, key) : ""}${btn("휴지통으로", "trash-item", id)}</div>`,
  );
  showFiles(files, $("#media")).catch((e) => flash(e.message));
}
const imgUrls = [];
async function showFiles(files, el) {
  for (const f of files) {
    const blob = await readStore("files", f.id);
    if (!blob || !el.isConnected) continue;
    const url = URL.createObjectURL(blob);
    imgUrls.push(url);
    let tag =
      blob.type.startsWith("image/") && blob.type !== "image/svg+xml"
        ? "img"
        : blob.type.startsWith("audio/")
          ? "audio"
          : blob.type.startsWith("video/")
            ? "video"
            : null;
    if (tag) {
      const p = document.createElement(tag);
      p.className = "preview";
      p.src = url;
      p.controls = true;
      el.append(p);
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    a.textContent = "↓ " + f.name;
    el.append(a, document.createElement("br"));
  }
}
function trash() {
  return (
    S.items
      .flatMap((i) =>
        i.deletedAt
          ? [
              `<div class="row">${esc(i.title)} ${btn("복원", "restore", i.id)}</div>`,
            ]
          : Object.entries(i.exceptions || {})
              .filter(([, e]) => e.cancelled)
              .map(
                ([k]) =>
                  `<div class="row">${k} ${esc(i.title)} ${btn("취소한 회차 복원", "restore-one", i.id, k)}</div>`,
              ),
      )
      .join("") || empty("휴지통이 비어 있습니다.")
  );
}

let editing;
const repeats = {
  none: "반복 없음",
  daily: "매일",
  weekdays: "평일",
  weekly: "매주",
  custom: "선택 요일",
  monthly: "매월",
  yearly: "매년",
};
function editor(value = {}, original = null, one = "") {
  const i = normalize({
    type: "event",
    date: selected,
    category: S.categories[0].id,
    reminderMinutes: S.prefs.defaultLead,
    ...value,
  });
  editing = { original, one, base: i, revision: original?.updatedAt };
  const advanced =
    on("advanced") || i.repeat !== "none" || i.lunar || i.endDate !== i.date;
  modal(
    one ? "이 회차만 수정" : original ? "항목 수정" : "새 항목",
    `<form id="editor">
 <div class="type-tabs">${["task", "event", "note"].map((k) => `<label class="type-tab ${k === i.type ? "active" : ""}"><input type="radio" name="type" value="${k}" ${k === i.type ? "checked" : ""}>${{ task: "작업", event: "일정", note: "기록" }[k]}</label>`).join("")}</div>${field("제목", input("title", "text", i.title === "제목 없음" ? "" : i.title, 'required maxlength="240" autofocus'))}
 <div class="fields">${field("분류", catSelect("category", i.category))}${field(
   "중요도",
   select(
     "priority",
     [
       ["high", "높음"],
       ["normal", "보통"],
       ["low", "낮음"],
     ],
     i.priority || "normal",
   ),
 )}</div>
 ${field("내용", `<textarea name="detail" rows="3">${esc(i.detail)}</textarea>`)}
 <div class="fields">${field("날짜 · 메모는 비워도 됩니다", input("date", "date", i.date))}${field("시작 시간", input("startTime", "time", i.startTime))}${field("종료 시간", input("endTime", "time", i.endTime))}</div>
 ${
   advanced
     ? `<details ${i.repeat !== "none" || i.allDay || i.lunar || i.endDate !== i.date ? "open" : ""}><summary>기간·종일·반복·음력</summary>${check("allDay", "종일", i.allDay)}${field("마지막 날짜", input("endDate", "date", i.endDate === i.date ? "" : i.endDate))}
 ${
   one
     ? ""
     : field("반복", select("repeat", Object.entries(repeats), i.repeat)) +
       field("반복 종료일", input("until", "date", i.until)) +
       `<div>선택 요일 ${[..."일월화수목금토"].map((l, j) => check("week" + j, l, i.weekdays?.includes(j))).join("")}</div>
 ${check("useLunar", "음력 사용", i.lunar)}<div class="fields">${field("음력 연도", input("ly", "number", i.lunar?.year || atDay(i.date || today()).getFullYear(), 'min="1900" max="2050"'))}${field("음력 월", input("lm", "number", i.lunar?.month || 1, 'min="1" max="12"'))}${field("음력 일", input("ld", "number", i.lunar?.day || 1, 'min="1" max="30"'))}</div>${check("leap", "윤달", i.lunar?.leap)}${btn("양력 확인", "lunar-preview")}`
 }</details>`
     : ""
 }
 <div class="fields">${field("미리알림 · 몇 분 전", input("lead", "number", i.reminderMinutes || "", 'placeholder="시작 시각에 알림" min="0" max="10080"'))}${check("reminderOff", "이 일정 알림 끄기", i.reminderOff)}${field("표시 이모지", input("emoji", "text", i.emoji, 'maxlength="20"'))}${on("projects") || i.project ? field("연결 프로젝트", select("project", [["", "없음"], ...S.projects.filter((p) => !p.archived || p.id === i.project).map((p) => [p.id, p.name])], i.project)) : ""}</div>
 ${on("files") || i.attachments.length ? section("첨부파일", i.attachments.map((f) => check("keep-" + esc(f.id), esc(f.name), true)).join("") + `<input name="files" type="file" multiple>`) : ""}
 <div class="actions"><button class="primary">저장</button></div></form>`,
  );
  attachTitleRecognition(document.querySelector("#editor"));

}
// Keep the sentence in place while typing, including during Korean IME composition.
function attachTitleRecognition(form) {
  const f = form.elements;
  const fieldNames = ["date", "startTime", "endTime", "repeat", "lead", "priority"];
  const baseline = Object.fromEntries(fieldNames.filter(k => f[k]).map(k => [k, f[k].value]));
  const manual = new Set();
  const initialOff = f.reminderOff.checked;
  const preview = document.createElement("div");
  preview.className = "natural-title-preview";
  preview.setAttribute("aria-live", "polite");
  preview.hidden = true;
  f.title.closest("label").after(preview);
  f.title.placeholder = "예: 내일 오후 3시 회의";
  let parsed = null, inputTime, lastText, composing = false;
  const sync = () => {
    const text = f.title.value.trim();
    if (text !== lastText) { inputTime = new Date(); lastText = text; }
    parsed = text && f.type.value !== "note" ? YHNaturalInput.parse(text, {now:inputTime}) : null;
    if (parsed && !parsed.recognized.length && !parsed.warnings.length) parsed = null;
    const values = {...baseline};
    if (parsed) {
      if (parsed.hasExplicitDate && !f.useLunar?.checked) values.date = parsed.date;
      if (parsed.startTime || parsed.invalidTime) values.startTime = parsed.startTime || "";
      if (parsed.endTime) values.endTime = parsed.endTime;
      if (parsed.repeat !== "none") values.repeat = parsed.repeat;
      if (parsed.reminderMinutes !== undefined) values.lead = parsed.reminderMinutes ?? "";
      if (parsed.priority === "high") values.priority = parsed.priority;
    }
    if (!manual.has("reminderOff")) f.reminderOff.checked = parsed?.reminderOff ?? initialOff;
    for (const k of Object.keys(baseline)) if (!manual.has(k)) f[k].value = values[k] ?? "";
    preview.hidden = !parsed;
    preview.textContent = parsed ? ["인식 결과", parsed.title, f.date.value, f.startTime.value, f.endTime.value && "~ "+f.endTime.value, f.repeat && f.repeat.value!=="none" && repeats[f.repeat.value], f.lead.value!=="" && f.lead.value+"분 전 알림", ...parsed.warnings].filter(Boolean).join(" · ") : "";
  };
  f.title.addEventListener("compositionstart", () => { composing = true; });
  f.title.addEventListener("compositionend", () => { composing = false; sync(); });
  form.addEventListener("input", e => {
    if (e.target === f.reminderOff) manual.add("reminderOff");
    if (e.target === f.title) { if (!composing && !e.isComposing) sync(); }
    else if (fieldNames.includes(e.target.name)) { manual.add(e.target.name); baseline[e.target.name] = e.target.value; if(parsed)sync(); }
    else if(e.target.name==="type" && lastText!==undefined)sync();
  });
  editing.confirmTitle = () => {
    if (composing) return false;
    if (!parsed) return true;
    if (parsed.warnings.length) {
      // A second save after review is explicit; do not silently store an ambiguous time.
      if (editing.reviewed !== f.title.value) { editing.reviewed=f.title.value; flash(parsed.warnings.join(" ")); return false; }
    }
    if (!parsed.title.trim()) { f.title.focus(); throw Error("일정 제목도 입력하세요."); }
    f.title.value = parsed.title;
    parsed=null; preview.hidden=true;
    return true;
  };
}
function parseLunar(f) {
  const lunar = {
    year: +f.ly.value,
    month: +f.lm.value,
    day: +f.ld.value,
    leap: f.leap.checked,
  };
  const date = solarFor(lunar.year, lunar.month, lunar.day, lunar.leap);
  if (!date) throw Error("해당 음력 날짜 또는 윤달이 없습니다.");
  return { date, lunar };
}
async function saveEditor(form) {
  if (!editing.confirmTitle()) return;
  const f = form.elements,
    d = new FormData(form),
    get = (k) => String(d.get(k) || "");
  const { base, original, one, revision } = editing;
  const i = {
    ...base,
    type: get("type"),
    title: get("title").trim(),
    detail: get("detail"),
    date: get("date"),
    endDate: get("endDate"),
    startTime: get("startTime"),
    endTime: get("endTime"),
    allDay: d.has("allDay"),
    repeat: get("repeat") || "none",
    until: get("until"),
    weekdays: [0, 1, 2, 3, 4, 5, 6].filter((n) => d.has("week" + n)),
    category: get("category"),
    priority: get("priority"),
    emoji: get("emoji"),
    project: get("project"),
    projectOnly: !!get("project") && base.projectOnly,
    reminderOff: d.has("reminderOff"),
    reminderMinutes: get("lead") === "" ? null : +get("lead"),
    lunar: null,
    updatedAt: stamp(),
  };
  if (!i.title) throw Error("제목을 입력하세요.");
  if (d.has("useLunar")) {
    Object.assign(i, parseLunar(f));
    if (!["none", "yearly"].includes(i.repeat))
      throw Error("음력은 매년 반복 또는 반복 없음으로 설정하세요.");
  }
  if (i.type === "note") {
    i.reminderMinutes = null;
    i.repeat = "none";
    i.startTime = "";
    i.endTime = "";
    i.endDate = i.date;
  } else if (!i.date) throw Error("일정 날짜를 선택하세요.");
  if (i.allDay) {
    i.startTime = "";
    i.endTime = "";
  }
  i.endDate = i.endDate || i.date;
  if (
    i.endDate < i.date ||
    (i.endTime &&
      (!i.startTime || (i.endDate === i.date && i.endTime <= i.startTime)))
  )
    throw Error(
      "종료 일시를 확인하세요. 자정을 넘으면 마지막 날짜를 지정하세요.",
    );
  if (
    (i.until && i.until < i.date) ||
    (i.repeat === "custom" && !i.weekdays.length)
  )
    throw Error("반복 종료일 또는 요일을 확인하세요.");
  if (!i.reminderOff && i.reminderMinutes !== null && !i.startTime && !i.allDay)
    throw Error("미리알림에 사용할 시작 시간 또는 종일을 지정하세요.");
  const files = [...(f.files?.files || [])];
  if (files.some((x) => x.size > 20 * 1024 ** 2))
    throw Error("파일 한 개는 최대 20MB입니다.");
  const added = files.map((file) => ({
    id: uid(),
    name: file.name,
    size: file.size,
    mime: file.type,
  }));
  i.attachments = base.attachments
    .filter((a) => !f.files || d.has("keep-" + a.id))
    .concat(added);
  if (i.attachments.length > 20)
    throw Error("첨부파일은 항목당 최대 20개입니다.");
  await save(
    (s) => {
      const index = s.items.findIndex((x) => x.id === original?.id);
      if (original && (index < 0 || s.items[index].updatedAt !== revision))
        throw Error("다른 창에서 바뀐 항목입니다. 다시 열어 주세요.");
      if (one) {
        const target = s.items[index];
        target.exceptions[one] = Object.fromEntries(
          [
            "title",
            "detail",
            "date",
            "endDate",
            "allDay",
            "startTime",
            "endTime",
            "category",
            "emoji",
            "project",
            "priority",
            "attachments",
            "reminderMinutes",
            "reminderOff",
          ].map((k) => [k, i[k]]),
        );
        target.updatedAt = i.updatedAt;
      } else if (index >= 0) {
        const old = s.items[index];
        if (
          old.repeat !== "none" &&
          (old.repeat !== i.repeat ||
            old.date !== i.date ||
            old.until !== i.until ||
            String(old.weekdays) !== String(i.weekdays))
        ) {
          i.history = { ...old.history };
          for (const k of old.completedDates) {
            const o = occurrence(old, k);
            if (o)
              i.history[k] = {
                title: o.title,
                date: o.date,
                detail: o.detail,
                attachments: o.attachments,
                startTime: o.startTime,
                category: o.category,
              };
          }
          i.completedDates = i.completedDates.filter((k) => occurs(i, k));
        }
        s.items[index] = i;
      } else s.items.push(i);
    },
    { files: added.map((a, j) => [a.id, files[j]]) },
  );
  closeDialog();
  const when = dueAt({ ...i, done: false });
  flash(
    Number.isFinite(when)
      ? `저장됨 · 알림 ${new Date(when).toLocaleString("ko-KR")}`
      : i.type === "note" ? "저장했습니다." : "저장됨 · 이 항목의 미리알림은 꺼져 있습니다.",
  );
  tick().catch(report);
}
function copyItem(o) {
  const {
    id,
    origin,
    done,
    completed,
    completedDates,
    exceptions,
    history,
    deletedAt,
    updatedAt,
    ...rest
  } = o;
  return {
    ...rest,
    id: uid(),
    completed: false,
    completedDates: [],
    exceptions: {},
    deletedAt: null,
  };
}
function categories() {
  modal(
    "카테고리 관리",
    `<div>${S.categories.map((c, i) => `<div class="row"><i class="dot" style="background:${validColor(c.color)}"></i>${esc(c.emoji)} ${esc(c.name)} ${btn("수정", "category-edit", c.id)}${i ? btn("↑", "category-up", c.id) : ""}${c.id !== "uncategorized" ? btn("제거", "category-remove", c.id) : ""}</div>`).join("")}</div>${btn("＋ 카테고리 추가", "category-edit")}`,
  );
}
function categoryEdit(id) {
  const c = cat(id);
  modal(
    id ? "분류 수정" : "분류 추가",
    `<form id="category" data-id="${esc(id)}">${field("이름", input("name", "text", id ? c.name : "", 'required maxlength="40"'))}${field("색상", input("color", "color", c.color))}${field("대표 이모지", input("emoji", "text", c.emoji, 'maxlength="20"'))}<button>저장</button></form>`,
  );
}
function categoryRemove(id) {
  modal(
    "분류 제거",
    `<form id="remove-cat" data-id="${esc(id)}">${field(
      "이 분류의 기존 항목을 옮길 곳",
      select(
        "dest",
        S.categories.filter((c) => c.id !== id).map((c) => [c.id, c.name]),
        "uncategorized",
      ),
    )}<button>항목 이동 후 제거</button></form>`,
  );
}
let projectScale = "month",
  projectAnchor = today();
function projectTimeline() {
  const date = atDay(projectAnchor),
    year = date.getFullYear(),
    m = date.getMonth();
  const first =
    projectScale === "year"
      ? year + "-01-01"
      : projectScale === "month"
        ? dateKey(new Date(year, m, 1))
        : shift(projectAnchor, -((date.getDay() + 6) % 7));
  const last =
    projectScale === "year"
      ? year + "-12-31"
      : projectScale === "month"
        ? dateKey(new Date(year, m + 1, 0))
        : shift(first, 6);
  const length = days(first, last) + 1;
  const spans = S.projects
    .filter(
      (p) =>
        !p.archived && p.start && p.start <= last && (!p.end || p.end >= first),
    )
    .map((p) => {
      const left = Math.max(0, days(first, p.start)),
        right = p.end ? Math.min(length, 1 + days(first, p.end)) : length;
      return (
        "<div>" +
        esc(p.name) +
        '<div style="background:var(--line);height:8px;margin-bottom:8px"><div style="height:100%;background:var(--accent);margin-left:' +
        (100 * left) / length +
        "%;width:" +
        (100 * Math.max(0, right - left)) / length +
        '%"></div></div></div>'
      );
    });
  return (
    '<section class="card"><div class="bar">' +
    select(
      "projectScale",
      [
        ["week", "주간"],
        ["month", "월간"],
        ["year", "연간"],
      ],
      projectScale,
    ) +
    input("projectAnchor", "date", projectAnchor) +
    "</div><small>" +
    first +
    " ~ " +
    last +
    "</small>" +
    spans.join("") +
    "</section>"
  );
}
function projectPage() {
  return (
    projectTimeline() +
    btn("프로젝트 만들기", "project-edit") +
    S.projects
      .map((p) => {
        const tasks = live().filter(
            (i) => i.project === p.id && i.type === "task",
          ),
          done = tasks.filter(
            (i) => i.completed || i.completedDates.length,
          ).length;
        const percent =
          p.manual === "" || p.manual == null
            ? tasks.length
              ? Math.round((100 * done) / tasks.length)
              : 0
            : p.manual;
        return `<section class="card"><h2>${esc(p.name)} ${p.archived ? "· 보관됨" : ""}</h2><p class="note">${esc(p.goal)} · ${esc(cat(p.category).name)}</p><small>${esc(p.start)} ~ ${esc(p.end)} · 작업 ${done}/${tasks.length} · ${percent}%</small><progress max="100" value="${Number(percent) || 0}"></progress><div class="bar">${btn("수정", "project-edit", p.id)}${btn("할 일 추가", "project-task", p.id)}${btn("실적 기록", "project-log", p.id)}${btn(p.archived ? "보관 해제" : "보관", "project-archive", p.id)}</div>${rows(live().filter((i) => i.project === p.id))}</section>`;
      })
      .join("")
  );
}
function projectEdit(id) {
  const p = S.projects.find((x) => x.id === id) || {};
  modal(
    "프로젝트",
    `<form id="project" data-id="${esc(id)}">${field("이름", input("name", "text", p.name, "required"))}${field("목표", input("goal", "text", p.goal))}${catSelect("category", p.category)}<div class="fields">${field("시작", input("start", "date", p.start || today()))}${field("종료", input("end", "date", p.end))}${field("진행률 직접 입력 · 빈칸은 자동", input("manual", "number", p.manual, 'min="0" max="100"'))}</div><button>저장</button></form>`,
  );
}
function settings() {
  const perm=alertPermission();
  const stateLabel=alertReady()?"켜짐":S.prefs.alertIssue||S.prefs.alerts?"연결 확인 필요":"꺼짐";
  const permissionLabel=({granted:"허용",default:"미결정",denied:"차단",unsupported:"미지원"})[perm];
  const needsHelp=!!S.prefs.alertIssue || perm==="denied" || (S.prefs.alerts && perm!=="granted");
  return `<section class="card"><h2>업무 도구</h2><div class="classic-tools">${btn("통합 목록", "nav", "list")}${on("projects") || S.projects.length ? btn("프로젝트", "nav", "projects") : ""}${btn("휴지통", "nav", "trash")}${on("bulk") ? btn("사진·텍스트", "bulk") : ""}${on("templates") ? btn("자주 쓰는 양식", "templates") : ""}${btn("문장 입력", "quick")}</div></section><section class="card"><h2>이 PC의 알림</h2><p>일정 창을 열거나 최소화해 두세요. 절전에서 돌아오면 최근 24시간의 놓친 알림을 확인합니다.</p><p>앱 알림 ${stateLabel} · 브라우저 권한 ${permissionLabel} · ${esc(S.prefs.lastAlarm || "발송 기록 없음")}</p>${needsHelp?`<p role="status"><strong>${esc(S.prefs.alertIssue||"사이트 알림 권한을 확인하세요.")}</strong><br>${esc(alertHelp)}</p>`:""}<div class="bar">${btn(alertReady() ? "알림 끄기" : needsHelp ? "알림 연결 확인" : "알림 허용·켜기", "alerts")}${btn("즉시 테스트", "test")}${btn("1분 뒤 테스트", "test-later")}</div></section>
 <form id="prefs" class="card"><h2>사용할 기능</h2>${Object.entries(features)
   .map(([k, l]) => check(k, l, on(k)))
   .join(
     "",
   )}<p>${check("hideDone", "지난 완료 항목 달력에서 숨기기", S.prefs.hideDone)}${check("privateAlerts", "알림에서 제목 숨기기", S.prefs.privateAlerts)}</p><div class="fields">${field("새 항목 기본 알림 · 몇 분 전", input("defaultLead", "number", S.prefs.defaultLead, 'placeholder="시작 시각에 알림" min="0" max="10080"'))}${field(
   "화면",
   select(
     "theme",
     [
       ["light dark", "시스템"],
       ["light", "밝게"],
       ["dark", "어둡게"],
     ],
     S.prefs.theme,
   ),
 )}</div><button>선택 저장</button></form>
 <section class="card"><h2>분류·백업</h2><div class="bar">${btn("분류 관리", "categories")}${btn("ZIP 백업", "backup")}${btn("백업 가져오기", "import")}${btn("자동 백업 폴더 선택", "folder")}${btn("자동 백업 해제", "unfolder")}</div><p>${esc(S.prefs.backupStatus || "자동 백업 폴더 미지정")} · 변경 후 창이 열려 있을 때 하루 한 파일에 보관합니다.</p></section>
 <section class="card"><h2>Windows 앱 창</h2><p>Edge에서 설치 후 edge://apps → 세부 정보 → 장치 로그인 시 자동 시작을 켜세요.</p>${btn("앱 설치", "install")}${on("widget") ? btn("작은 일정 창 열기", "widget") : ""}</section>`;
}

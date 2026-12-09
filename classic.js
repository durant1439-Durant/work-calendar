let classicSearch = false,
  classicQuery = "";
function renderClassic() {
  const state = {
    view,
    calendarCursor: atDay(month + "-01"),
    selectedDate: selected,
    calendarCategoryFilter: filter || "all",
    categoryFilter: filter || "all",
    quickDraft: "",
    quickParsed: null,
  };
  const escapeHtml = esc,
    activeItems = live,
    Holidays = YHKoreanHolidays,
    holidayLabel = (k) => Holidays.label(k);
  const cloud = { enabled: false },
    syncLabel = "로컬 저장";
  const CATEGORIES = Object.fromEntries(
    S.categories.map((c) => [
      c.id,
      {
        label: c.name,
        color: validColor(c.color),
        wash:
          "color-mix(in srgb, " + validColor(c.color) + " 12%, var(--surface))",
        text: validColor(c.color),
      },
    ]),
  );
  const categoryOf = (k) =>
    CATEGORIES[k] || {
      label: "미분류",
      color: "#888888",
      wash: "var(--surface-soft)",
      text: "var(--text)",
    };
  const itemsForDate = (k) => range(live(), k, k);
  const calendarItemsForDate = (k) =>
    itemsForDate(k).filter(
      (o) =>
        !o.projectOnly &&
        (!filter || o.category === filter) &&
        !(S.prefs.hideDone && o.done && o.endDate < today()),
    );
  const isItemCompleted = (i, k) =>
    i.done ??
    (i.repeat === "none" ? !!i.completed : i.completedDates?.includes(k));
  const itemOccursOn = (i, k) => !!range([i], k, k).length;
  const activeTaskCount = live().filter(
    (i) => i.type === "task" && !isItemCompleted(i, today()),
  ).length;
  const PRIORITIES = {
    high: {
      label: "높음",
      color: "#db5d54",
      wash: "#fff0ee",
      text: "#aa3d36",
      weight: 0,
    },
    normal: {
      label: "보통",
      color: "#daa042",
      wash: "#fff7e7",
      text: "#95651b",
      weight: 1,
    },
    low: {
      label: "낮음",
      color: "#89918c",
      wash: "#f1f3f1",
      text: "#626963",
      weight: 2,
    },
  };

  const REPEATS = {
    none: "반복 없음",
    daily: "매일",
    weekdays: "평일",
    weekly: "매주",
    monthly: "매월",
    yearly: "매년",
    custom: "선택 요일",
  };

  const ICONS = {
    home: '<path d="M3 10.8 12 3l9 7.8"/><path d="M5.5 9.6V21h13V9.6"/><path d="M9 21v-7h6v7"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    checkSquare:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 2.7 2.7L16.5 9"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.1A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.1A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.1A1.7 1.7 0 0 0 15.4 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.2.36.53.7 1 .9.33.14.7.2 1.1.2h.1v4h-.1c-.4 0-.77.06-1.1.2-.47.2-.8.54-1 .9Z"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    repeat:
      '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    cloud:
      '<path d="M17.5 19H7a5 5 0 1 1 1.6-9.74A6 6 0 0 1 20 12a3.5 3.5 0 0 1-2.5 7Z"/><path d="m9 15 3-3 3 3M12 12v7"/>',
    cloudOff:
      '<path d="M5 5 19 19"/><path d="M6.7 6.7A5 5 0 0 0 7 19h10.3M8.6 9.3A6 6 0 0 1 20 12c0 .8-.27 1.55-.72 2.15"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
    logIn:
      '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>',
    logOut:
      '<path d="m14 17 5-5-5-5M19 12H7"/><path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    rotate: '<path d="M20 6v5h-5"/><path d="M18.7 15a8 8 0 1 1-.9-7.8L20 11"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r=".5"/><circle cx="3.5" cy="12" r=".5"/><circle cx="3.5" cy="18" r=".5"/>',
    sparkle:
      '<path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2Z"/><path d="m18 14 .8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8Z"/>',
    moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/>',
    monitor:
      '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    arrowUp: '<path d="m6 15 6-6 6 6"/>',
    arrowRight: '<path d="M5 12h14M14 7l5 5-5 5"/>',
    inbox: '<path d="M4 4h16v16H4z"/><path d="M4 14h4l2 3h4l2-3h4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  };

  function svg(name, className = "") {
    const paths = ICONS[name] || ICONS.info;
    return `<svg${className ? ` class="${className}"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateToKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function keyToDate(key) {
    const [year, month, day] = String(key).split("-").map(Number);
    return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
  }

  function todayKey() {
    return dateToKey(new Date());
  }

  function monthKey(key) {
    const date = keyToDate(key);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-01`;
  }

  function addDays(keyOrDate, amount) {
    const date =
      keyOrDate instanceof Date ? new Date(keyOrDate) : keyToDate(keyOrDate);
    date.setDate(date.getDate() + amount);
    return date;
  }

  function addMonths(date, amount) {
    const next = new Date(date.getFullYear(), date.getMonth() + amount, 1, 12);
    return next;
  }

  function startOfWeek(date, monday = true) {
    const next = new Date(date);
    const day = next.getDay();
    const shift = monday ? (day === 0 ? -6 : 1 - day) : -day;
    next.setDate(next.getDate() + shift);
    next.setHours(12, 0, 0, 0);
    return next;
  }

  function compareKeys(a, b) {
    return String(a).localeCompare(String(b));
  }

  function daysBetween(aKey, bKey) {
    const a = keyToDate(aKey);
    const b = keyToDate(bKey);
    return Math.round((b - a) / 86400000);
  }

  function formatDate(key, options) {
    return new Intl.DateTimeFormat("ko-KR", options).format(keyToDate(key));
  }

  function formatTopDate(key) {
    return formatDate(key, { month: "long", day: "numeric", weekday: "long" });
  }

  function formatFullDate(key) {
    return formatDate(key, {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "short",
    });
  }

  function formatShortDate(key) {
    const date = keyToDate(key);
    if (date.getFullYear() === new Date().getFullYear()) {
      return formatDate(key, { month: "short", day: "numeric" });
    }
    return formatDate(key, { year: "2-digit", month: "short", day: "numeric" });
  }

  function formatMonth(date) {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "long",
    }).format(date);
  }

  function formatWeekday(key, long = false) {
    return formatDate(key, { weekday: long ? "long" : "short" });
  }

  function priorityOf(key) {
    return PRIORITIES[key] || PRIORITIES.normal;
  }

  function categoryStyle(key) {
    const category = categoryOf(key);
    return `--item-color:${category.color};--pill-bg:${category.wash};--pill-text:${category.text};--pill-line:${category.color}33`;
  }

  function monthCellStyle(key) {
    const category = categoryOf(key);
    return `--item-color:${category.color};--item-bg:${category.wash};--item-text:${category.text}`;
  }

  function brandMark() {
    return '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M7 8.5 13.2 16 7 23.5M25 8.5 18.8 16l6.2 7.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.3" fill="currentColor"/></svg>';
  }

  function navButton(view, icon, label, count = null) {
    return `<button class="nav-button ${state.view === view ? "active" : ""}" type="button" data-action="navigate" data-view="${view}">
      ${svg(icon)}<span>${label}</span>${count ? `<b class="nav-count">${count}</b>` : ""}
    </button>`;
  }

  function renderTopbar() {
    const labels = {
      today: "오늘",
      calendar: "달력",
      tasks: "작업",
      notes: "기록",
    };
    const linked = Boolean(cloud.enabled && cloud.session);
    const syncIcon = linked ? "cloud" : "cloudOff";
    const syncDotClass =
      state.syncStatus === "syncing"
        ? "busy"
        : cloud.error || state.syncStatus === "pending"
          ? "warning"
          : linked
            ? "online"
            : "";
    return `<header class="topbar">
      <div class="topbar-title"><h1>${labels[state.view] || names[view]}</h1><span>${formatTopDate(todayKey())}</span></div>
      <div class="topbar-actions">
        <button class="search-trigger" type="button" data-action="open-search">${svg("search")}<span>일정, 작업, 기록 검색</span><kbd>/</kbd></button>
        <button class="icon-button" type="button" aria-label="검색" data-action="open-search">${svg("search")}</button>
        <button class="icon-button" type="button" aria-label="동기화 및 설정" data-action="open-settings">${svg(syncIcon)}<i class="sync-dot ${syncDotClass}"></i></button>
      </div>
    </header>`;
  }

  function renderMobileNav() {
    const navItem = (view, icon, label) =>
      `<button class="mobile-nav-button ${state.view === view ? "active" : ""}" type="button" data-action="navigate" data-view="${view}">${svg(icon)}<span>${label}</span></button>`;
    return `<nav class="mobile-nav" aria-label="모바일 메뉴">
      ${navItem("today", "home", "오늘")}
      ${navItem("calendar", "calendar", "달력")}
      <button class="mobile-nav-add" type="button" aria-label="새 항목" data-action="open-new" data-type="task">${svg("plus")}<span>추가</span></button>
      ${navItem("tasks", "checkSquare", "작업")}
      ${navItem("notes", "file", "기록")}
    </nav>`;
  }

  function renderQuickPreview(parsed, hint = "Enter로 확인") {
    if (!parsed) return "";
    const labels = [{ task: "작업", event: "일정", note: "기록" }[parsed.type]];
    if (parsed.type !== "note") {
      if (parsed.date)
        labels.push(
          formatShortDate(parsed.date) + ` (${formatWeekday(parsed.date)})`,
        );
      if (parsed.startTime)
        labels.push(
          parsed.endTime
            ? `${parsed.startTime}–${parsed.endTime}`
            : parsed.startTime,
        );
      if (parsed.repeat !== "none") labels.push(REPEATS[parsed.repeat]);
      if (
        parsed.reminderMinutes !== undefined &&
        parsed.reminderMinutes !== null
      )
        labels.push(
          parsed.reminderMinutes
            ? `${parsed.reminderMinutes}분 전 알림`
            : "시작 시간 알림",
        );
    }
    if (parsed.category !== "personal")
      labels.push(CATEGORIES[parsed.category]?.label);
    if (parsed.priority === "high") labels.push("중요");
    const warnings = [...new Set(parsed.warnings)];
    if (!parsed.title) warnings.push("제목을 입력하세요");
    return `<div class="quick-preview-chips">${labels
      .filter(Boolean)
      .map(
        (label) =>
          `<span class="quick-preview-chip">${escapeHtml(label)}</span>`,
      )
      .join(
        "",
      )}${hint ? `<span class="quick-preview-action">${escapeHtml(hint)}</span>` : ""}</div>
      ${warnings.length ? `<p class="quick-warning">${escapeHtml(warnings.join(" · "))}</p>` : ""}`;
  }

  function renderToday() {
    const today = todayKey();
    const items = itemsForDate(today);
    const events = items.filter((item) => item.type === "event");
    const tasks = items.filter((item) => item.type === "task");
    const completed = tasks.filter((item) =>
      isItemCompleted(item, today),
    ).length;
    const percentage = tasks.length
      ? Math.round((completed / tasks.length) * 100)
      : 0;
    const day = keyToDate(today).getDate();
    const month = formatDate(today, { month: "long" });
    const heroStatus =
      tasks.length === 0
        ? "비어 있는 하루"
        : completed === tasks.length
          ? "오늘 작업 완료"
          : `${tasks.length - completed}개 작업 남음`;
    const heroSub = events.length
      ? `${events.length}개 일정이 잡혀 있음`
      : "잡힌 일정 없음";

    return `
      <section class="page-heading">
        <div><h2>${day}일, ${formatWeekday(today, true)}</h2></div>
        <div class="page-heading-actions"><button class="primary-button" type="button" data-action="open-new" data-type="event">${svg("plus")}<span>새 일정</span></button></div>
      </section>
      <form class="quick-capture" id="quick">
        <input name="text" value="${escapeHtml(state.quickDraft)}" autocomplete="off" maxlength="500" placeholder="내일 오후 3시 회의" aria-label="자연어로 빠른 등록" aria-describedby="quick-preview" />
        <button type="submit" aria-label="등록 내용 확인" title="등록 내용 확인">${svg("arrowRight")}</button>
        <div id="quick-preview" class="quick-preview" aria-live="polite" aria-atomic="true" ${state.quickParsed ? "" : "hidden"}>${renderQuickPreview(state.quickParsed)}</div>
      </form>
      <div class="today-layout">
        <div class="stack">
          <section class="day-hero">
            <div class="hero-top">
              <div><div class="hero-date-label">${month}</div><div class="hero-date">${day} ${formatWeekday(today, true)}</div></div>
              <div class="hero-weatherless">${svg("sparkle")} 오늘의 흐름</div>
            </div>
            <div class="hero-bottom">
              <div class="hero-status"><strong>${heroStatus}</strong><span>${heroSub}</span></div>
              <div class="progress-ring" style="--progress:${percentage * 3.6}deg"><span>${percentage}%</span></div>
            </div>
          </section>
          <section class="panel">
            <div class="panel-header"><h3>일정</h3><span class="panel-header-meta">${events.length}</span></div>
            ${events.length ? `<div class="timeline-list">${events.map((item) => renderTimelineItem(item, today)).join("")}</div>` : emptyState("clock", "잡힌 일정 없음", "필요할 때 바로 추가")}
          </section>
        </div>
        <div class="stack">
          <section class="panel">
            <div class="panel-header"><h3>오늘 작업</h3><button class="text-button" type="button" data-action="navigate" data-view="tasks">전체 보기</button></div>
            ${
              tasks.length
                ? `<div class="task-list">${tasks
                    .slice(0, 7)
                    .map((item) => renderTaskRow(item, today))
                    .join("")}</div>`
                : emptyState("checkSquare", "오늘 작업 없음", "깔끔한 하루")
            }
          </section>
          <section class="panel">
            <div class="panel-header"><h3>이번 주</h3><span class="panel-header-meta">7일</span></div>
            ${renderWeekStrip(today)}
          </section>
        </div>
      </div>`;
  }

  function renderTimelineItem(item, occurrenceDate) {
    const category = categoryOf(item.category);
    const time = item.startTime || "종일";
    const duration = item.endTime
      ? `${item.startTime} - ${item.endTime}`
      : time;
    return `<article class="timeline-item" data-action="edit-item" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.origin || occurrenceDate)}">
      <div class="timeline-time">${escapeHtml(time)}</div>
      <div class="timeline-rail"><i class="timeline-dot" style="--item-color:${category.color}"></i></div>
      <div class="timeline-content"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(category.label)} · ${escapeHtml(duration)}</span></div>
      ${svg("chevronRight")}
    </article>`;
  }

  function renderTaskRow(item, occurrenceDate) {
    const done = isItemCompleted(item, occurrenceDate);
    const category = categoryOf(item.category);
    const repeat = item.repeat !== "none" ? ` · ${REPEATS[item.repeat]}` : "";
    return `<article class="task-row ${done ? "completed" : ""}">
      <button class="task-check ${done ? "done" : ""}" type="button" aria-label="${done ? "완료 취소" : "완료"}" data-action="toggle-task" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.origin || occurrenceDate)}">${svg("check")}</button>
      <div class="task-copy" data-action="edit-item" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.origin || occurrenceDate)}"><strong>${escapeHtml(item.title)}</strong><span>${item.startTime ? escapeHtml(item.startTime) : "시간 없음"}${repeat}</span></div>
      <span class="category-pill" style="${categoryStyle(item.category)}">${escapeHtml(category.label)}</span>
    </article>`;
  }

  function renderWeekStrip(referenceKey) {
    const start = startOfWeek(keyToDate(referenceKey));
    return `<div class="week-strip">${Array.from({ length: 7 }, (_, index) => {
      const date = addDays(start, index);
      const key = dateToKey(date);
      const count = itemsForDate(key).length;
      const holiday = holidayLabel(key);
      return `<button title="${escapeHtml(holiday)}" aria-label="${escapeHtml(formatDate(key) + (holiday ? `, ${holiday}` : ""))}" class="week-day ${holiday ? "holiday" : ""} ${key === referenceKey ? "active" : ""} ${key === todayKey() ? "today" : ""}" type="button" data-action="jump-date" data-date="${key}">
        <span>${formatWeekday(key)}</span><strong>${date.getDate()}</strong><i>${Array.from({ length: Math.min(count, 3) }, () => "<b></b>").join("")}</i>
      </button>`;
    }).join("")}</div>`;
  }

  function renderCalendar() {
    const cursor = state.calendarCursor;
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 12);
    const gridStart = startOfWeek(first);
    const selectedItems = calendarItemsForDate(state.selectedDate);
    const selectedHoliday = holidayLabel(state.selectedDate);
    const supportedHolidays = Holidays?.isSupportedYear(cursor.getFullYear());
    const cells = Array.from({ length: 42 }, (_, index) => {
      const date = addDays(gridStart, index);
      const key = dateToKey(date);
      const dayItems = calendarItemsForDate(key);
      const holiday = holidayLabel(key);
      const outside = date.getMonth() !== cursor.getMonth();
      return `<button aria-label="${escapeHtml(formatDate(key) + (holiday ? `, ${holiday}` : "") + `, 등록한 일정 ${dayItems.length}개`)}" class="month-day ${holiday ? "holiday" : ""} ${outside ? "outside" : ""} ${key === todayKey() ? "today" : ""} ${key === state.selectedDate ? "selected" : ""}" type="button" data-action="select-date" data-date="${key}">
        <span class="month-day-number">${date.getDate()}</span>
        ${holiday ? `<span class="month-holiday" title="${escapeHtml(holiday)}">${escapeHtml(holiday)}</span>` : ""}
        <span class="month-items">${dayItems
          .slice(0, holiday ? 2 : 3)
          .map(
            (item) =>
              `<i class="month-item" style="${monthCellStyle(item.category)}">${escapeHtml(item.startTime ? `${item.startTime} ${item.title}` : item.title)}</i>`,
          )
          .join("")}</span>
        ${dayItems.length > (holiday ? 2 : 3) ? `<span class="month-more">+${dayItems.length - (holiday ? 2 : 3)}</span>` : ""}
      </button>`;
    }).join("");

    return `
      <section class="page-heading">
        <div><h2>달력</h2></div>
        <div class="page-heading-actions"><button class="primary-button" type="button" data-action="open-new" data-type="event">${svg("plus")}<span>새 일정</span></button></div>
      </section>
      <div class="filters-bar calendar-filters" role="group" aria-label="달력 분류">
        <button class="filter-chip ${state.calendarCategoryFilter === "all" ? "active" : ""}" type="button" data-action="filter-calendar-category" data-category="all" aria-pressed="${state.calendarCategoryFilter === "all"}">전체</button>
        ${Object.entries(CATEGORIES)
          .map(
            ([key, category]) =>
              `<button class="filter-chip ${state.calendarCategoryFilter === key ? "active" : ""}" type="button" data-action="filter-calendar-category" data-category="${escapeHtml(key)}" aria-pressed="${state.calendarCategoryFilter === key}" style="--calendar-category-color:${category.color}"><i aria-hidden="true"></i>${escapeHtml(category.label)}</button>`,
          )
          .join("")}
      </div>
      <section class="calendar-shell">
        <div class="calendar-main">
          <div class="calendar-toolbar">
            <label class="classic-month"><h3>${formatMonth(cursor)}</h3><input aria-label="연월 선택" type="month" name="month" value="${month}"></label>
            <div class="calendar-toolbar-actions">
              <button class="mini-button" type="button" data-action="calendar-today">오늘</button>
              <button class="mini-button" type="button" aria-label="이전 달" data-action="calendar-prev">${svg("chevronLeft")}</button>
              <button class="mini-button" type="button" aria-label="다음 달" data-action="calendar-next">${svg("chevronRight")}</button>
            </div>
          </div>
          <div class="calendar-weekdays">${["월", "화", "수", "목", "금", "토", "일"].map((day) => `<span>${day}</span>`).join("")}</div>
          <div class="month-grid">${cells}</div>
          <p class="holiday-coverage">${supportedHolidays ? "대한민국 공휴일 · 모든 카테고리에 표시" : Holidays ? `${Holidays.FIRST_YEAR}~${Holidays.LAST_YEAR}년 공휴일 자료 제공 · 이 연도는 공휴일 자료가 없습니다` : "공휴일 자료를 불러오지 못했습니다. 페이지를 다시 열어 주세요."}</p>
        </div>
        <aside class="calendar-side">
          <div class="calendar-side-header">
            <div class="calendar-side-date"><strong>${formatDate(state.selectedDate, { month: "long", day: "numeric" })}</strong><span>${formatWeekday(state.selectedDate, true)}</span></div>
            <button class="mini-button" type="button" aria-label="선택한 날짜에 추가" data-action="open-new-on-date" data-type="event" data-date="${state.selectedDate}">${svg("plus")}</button>
          </div>
          ${selectedHoliday ? `<div class="holiday-banner"><strong>${escapeHtml(selectedHoliday)}</strong><span>대한민국 공휴일 · 종일</span></div>` : ""}
          <div class="agenda-list">${selectedItems.length ? selectedItems.map((item) => renderAgendaItem(item, state.selectedDate)).join("") : emptyState("calendar", "비어 있음", "일정이나 작업을 추가")}</div>
        </aside>
      </section>`;
  }

  function renderAgendaItem(item, occurrenceDate) {
    const category = categoryOf(item.category);
    const meta =
      item.type === "task"
        ? `${isItemCompleted(item, occurrenceDate) ? "완료" : "작업"} · ${category.label}`
        : `${item.startTime || "종일"}${item.endTime ? ` - ${item.endTime}` : ""} · ${category.label}`;
    return `<article class="agenda-item" data-action="edit-item" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.origin || occurrenceDate)}">
      <i class="agenda-color" style="--item-color:${category.color}"></i>
      <div class="agenda-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(meta)}</span></div>
    </article>`;
  }

  function renderTasks() {
    const allTasks = activeItems().filter((item) => item.type === "task");
    const filtered =
      state.categoryFilter === "all"
        ? allTasks
        : allTasks.filter((item) => item.category === state.categoryFilter);
    const today = todayKey();
    const columns = { today: [], upcoming: [], completed: [] };

    filtered.forEach((item) => {
      if (item.repeat === "none") {
        if (item.completed)
          columns.completed.push({ item, occurrence: item.date });
        else if (compareKeys(item.date, today) <= 0)
          columns.today.push({ item, occurrence: item.date });
        else columns.upcoming.push({ item, occurrence: item.date });
        return;
      }
      if (itemOccursOn(item, today) && isItemCompleted(item, today)) {
        columns.completed.push({ item, occurrence: today });
        return;
      }
      const next = range([item], today, shift(today, 400)).find((o) => !o.done);
      const occurrence = next?.date;
      if (!occurrence) return;
      if (occurrence === today) columns.today.push({ item: next, occurrence });
      else columns.upcoming.push({ item: next, occurrence });
    });

    Object.values(columns).forEach((list) =>
      list.sort((a, b) => {
        const priority =
          priorityOf(a.item.priority).weight -
          priorityOf(b.item.priority).weight;
        return priority || compareKeys(a.occurrence, b.occurrence);
      }),
    );

    return `
      <section class="page-heading">
        <div><h2>작업</h2><p>${allTasks.filter((item) => !isItemCompleted(item, today)).length}개가 흐름 안에 있습니다.</p></div>
        <div class="page-heading-actions"><button class="primary-button" type="button" data-action="open-new" data-type="task">${svg("plus")}<span>새 작업</span></button></div>
      </section>
      <div class="filters-bar">
        <button class="filter-chip ${state.categoryFilter === "all" ? "active" : ""}" type="button" data-action="filter-category" data-category="all">전체</button>
        ${Object.entries(CATEGORIES)
          .map(
            ([key, category]) =>
              `<button class="filter-chip ${state.categoryFilter === key ? "active" : ""}" type="button" data-action="filter-category" data-category="${escapeHtml(key)}">${escapeHtml(category.label)}</button>`,
          )
          .join("")}
      </div>
      <section class="board">
        ${renderTaskColumn("오늘 · 지연", "#db5d54", columns.today)}
        ${renderTaskColumn("예정", "#5d5fef", columns.upcoming)}
        ${renderTaskColumn("완료", "#3b9a72", columns.completed, true)}
      </section>`;
  }

  function renderTaskColumn(label, color, entries, completed = false) {
    return `<div class="board-column">
      <div class="board-column-header"><strong style="--column-color:${color}">${label}</strong><span>${entries.length}</span></div>
      <div class="board-cards">${entries.length ? entries.map(({ item, occurrence }) => renderTaskCard(item, occurrence, completed)).join("") : emptyState("inbox", "비어 있음", "", true)}</div>
    </div>`;
  }

  function renderTaskCard(item, occurrenceDate, completed) {
    const category = categoryOf(item.category);
    const priority = priorityOf(item.priority);
    const dateLabel =
      occurrenceDate === todayKey()
        ? "오늘"
        : compareKeys(occurrenceDate, todayKey()) < 0
          ? `${Math.abs(daysBetween(occurrenceDate, todayKey()))}일 지남`
          : formatShortDate(occurrenceDate);
    return `<article class="task-card" data-action="edit-item" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.origin || occurrenceDate)}">
      <div class="task-card-top"><h4>${escapeHtml(item.title)}</h4><i class="priority-dot" style="--priority-color:${priority.color}"></i></div>
      ${item.detail ? `<p>${escapeHtml(item.detail)}</p>` : ""}
      <div class="task-card-footer">
        <span class="category-pill" style="${categoryStyle(item.category)}">${escapeHtml(category.label)}</span>
        <span class="task-card-date">${completed ? svg("check") : svg("calendar")} ${escapeHtml(dateLabel)}</span>
      </div>
    </article>`;
  }

  function renderNotes() {
    const notes = activeItems()
      .filter((item) => item.type === "note")
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return `
      <section class="page-heading">
        <div><h2>기록</h2></div>
        <div class="page-heading-actions"><button class="primary-button" type="button" data-action="open-new" data-type="note">${svg("plus")}<span>새 기록</span></button></div>
      </section>
      ${notes.length ? `<section class="notes-grid">${notes.map(renderNoteCard).join("")}</section>` : `<section class="panel">${emptyState("note", "기록 없음", "첫 메모를 남겨보세요")}</section>`}`;
  }

  function renderNoteCard(item) {
    const category = categoryOf(item.category);
    return `<article class="note-card" style="--note-wash:${category.wash}" data-action="edit-item" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.date)}">
      <div class="note-card-meta"><span>${escapeHtml(category.label)} · ${item.date ? formatShortDate(item.date) : "날짜 없음"}</span>${svg("note")}</div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.detail || "내용 없음")}</p>
    </article>`;
  }

  function emptyState(icon, title, subtitle = "", compact = false) {
    return `<div class="empty-state ${compact ? "compact" : ""}"><div>${svg(icon)}<strong>${escapeHtml(title)}</strong>${subtitle ? `<span>${escapeHtml(subtitle)}</span>` : ""}</div></div>`;
  }

  window.updateQuickPreview = (raw) => {
    const el = document.getElementById("quick-preview");
    if (el) {
      el.hidden = !raw.trim();
      el.innerHTML = raw.trim()
        ? renderQuickPreview(YHNaturalInput.parse(raw))
        : "";
    }
  };
  function renderSearch() {
    return `<div class="command-backdrop" data-action="close-search-backdrop">
      <section class="command-card" role="dialog" aria-modal="true" aria-label="전체 검색" data-stop="true">
        <div class="command-input-wrap">${svg("search")}<input id="global-search" autocomplete="off" value="${escapeHtml(classicQuery)}" placeholder="검색" /></div>
        <div id="command-results" class="command-results">${renderSearchResults(classicQuery)}</div>
      </section>
    </div>`;
  }

  function renderSearchResults(query) {
    const normalized = String(query || "")
      .trim()
      .toLowerCase();
    const results = activeItems()
      .filter(
        (item) =>
          !normalized ||
          `${item.title} ${item.detail} ${categoryOf(item.category).label}`
            .toLowerCase()
            .includes(normalized),
      )
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, 12);
    if (!results.length)
      return emptyState("search", "검색 결과 없음", "", true);
    const typeIcon = { task: "checkSquare", event: "calendar", note: "note" };
    const typeLabel = { task: "작업", event: "일정", note: "기록" };
    return results
      .map(
        (
          item,
        ) => `<article class="command-result" data-action="search-result" data-id="${escapeHtml(item.id)}" data-date="${escapeHtml(item.date)}">
      <span class="command-result-icon">${svg(typeIcon[item.type])}</span>
      <div class="command-result-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(categoryOf(item.category).label)} · ${item.date ? formatShortDate(item.date) : "날짜 없음"}</span></div>
      <span>${typeLabel[item.type]}</span>
    </article>`,
      )
      .join("");
  }

  window.paintSearch = () => {
    const el = $("#command-results");
    if (el) el.innerHTML = renderSearchResults(classicQuery);
  };
  const content =
    view === "calendar"
      ? renderCalendar()
      : view === "today"
        ? renderToday()
        : view === "tasks"
          ? renderTasks()
          : view === "notes"
            ? renderNotes()
            : '<section class="extras"><h2>' +
              esc(names[view]) +
              "</h2>" +
              (view === "list"
                ? listing()
                : view === "projects"
                  ? projectPage()
                  : view === "trash"
                    ? trash()
                    : settings()) +
              "</section>";
  return `      <div class="app-shell">
        <aside class="sidebar">
          <div class="brand">
            <div class="brand-mark">${brandMark()}</div>
            <div class="brand-copy"><strong>업무 캘린더</strong><span>PC 스케줄러</span></div>
          </div>
          <nav class="primary-nav" aria-label="주요 메뉴">
            ${navButton("today", "home", "오늘")}
            ${navButton("calendar", "calendar", "달력")}
            ${navButton("tasks", "checkSquare", "작업", activeTaskCount)}
            ${navButton("notes", "file", "기록")}
          </nav>
          <div class="sidebar-spacer"></div>
          <div class="sidebar-action">
            <button class="sidebar-new" type="button" data-action="open-new" data-type="task">${svg("plus")} 새 항목</button>
          </div>
          <button class="sidebar-footer" type="button" data-action="open-settings">
            <span class="avatar">M</span>
            <span class="profile-copy"><strong>설정</strong><span>${escapeHtml(syncLabel)}</span></span>
            ${svg("settings")}
          </button>
        </aside>
        <main class="main-shell">
          ${renderTopbar()}
          <div class="view-root view-enter" id="main">${content}</div>
        </main>
        ${renderMobileNav()}
        <button class="floating-add" type="button" aria-label="새 항목" data-action="open-new" data-type="task">${svg("plus")}</button>
      </div>
      ${classicSearch ? renderSearch() : ""}
      ${drawerOpen ? `<div class="drawer-backdrop"><aside class="settings-drawer" role="dialog" aria-label="설정"><header class="drawer-header"><h2>설정</h2><button class="modal-close" aria-label="닫기" data-action="close-settings">${svg("x")}</button></header><div class="extras drawer-tools">${settings()}</div></aside></div>` : ""}
`;
}

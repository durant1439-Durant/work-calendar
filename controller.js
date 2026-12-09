function report(e) {
  if (e.name === "AbortError") return;
  flash(e.message || String(e));
  if ($("#dialog").open) {
    let el = $("#dialog .error");
    if (!el) {
      el = document.createElement("p");
      el.className = "error";
      el.setAttribute("role", "alert");
      $("#dialog").append(el);
    }
    el.textContent = e.message || String(e);
  }
}
async function act(a, id, key, button) {
  switch (a) {
    case "nav":
      go(id);
      break;
    case "close":
      closeDialog();
      break;
    case "date":
      selected = id;
      month = id.slice(0, 7);
      render();
      break;
    case "month": {
      const d = atDay(month + "-01");
      d.setMonth(d.getMonth() + Number(id));
      selected = dateKey(d);
      month = selected.slice(0, 7);
      render();
      break;
    }
    case "clear-range":
      from = to = "";
      render();
      break;
    case "new":
      editor({ type: id, date: id === "note" ? "" : key || selected });
      break;
    case "quick":
      modal(
        "문장으로 등록",
        `<form id="quick">${field("입력 후 인식 결과를 확인하세요", input("text", "text", "", "required placeholder='내일 오후 3시 회의' autofocus"))}<button>인식 결과 확인</button></form>`,
      );
      break;
    case "history": {
      const h = idItem(id).history[key];
      modal(
        "지난 완료 회차",
        esc(h.date) +
          " · " +
          esc(h.title) +
          "<p class=note>" +
          esc(h.detail) +
          "</p><div id=media></div>",
      );
      await showFiles(h.attachments || [], $("#media"));
      break;
    }
    case "detail":
      detail(id, key);
      break;
    case "edit":
      editor(idItem(id), idItem(id));
      break;
    case "edit-one":
      editor(occurrence(idItem(id), key), idItem(id), key);
      break;
    case "detail-done":
      await act("done", id, key);
      detail(id, key);
      break;
    case "done":
      await save((s) => {
        const i = s.items.find((i) => i.id === id);
        if (i) {
          const o = key ? occurrence(i, key) : i;
          setDone(i, key, !(o.done ?? o.completed));
        }
      });
      break;
    case "cancel-one":
    case "restore-one":
      await save((s) => {
        const i = s.items.find((i) => i.id === id);
        i.exceptions[key] = {
          ...i.exceptions[key],
          cancelled: a === "cancel-one",
        };
        i.updatedAt = stamp();
      });
      if ($("#dialog").open) closeDialog();
      break;
    case "trash-item":
    case "restore":
      await save((s) => {
        const i = s.items.find((i) => i.id === id);
        i.deletedAt = a === "restore" ? null : stamp();
        i.updatedAt = stamp();
      });
      if ($("#dialog").open) closeDialog();
      break;
    case "copy":
      editor(copyItem(key ? occurrence(idItem(id), key) : idItem(id)));
      break;
    case "template":
      await save((s) =>
        s.templates.push(
          copyItem(key ? occurrence(idItem(id), key) : idItem(id)),
        ),
      );
      flash("양식을 저장했습니다.");
      break;
    case "templates":
      modal(
        "자주 쓰는 양식",
        S.templates
          .map(
            (t) =>
              `<div class="row">${btn(t.title, "use-template", t.id)}${btn("제거", "del-template", t.id)}</div>`,
          )
          .join("") || empty("항목 상세에서 ‘양식으로 저장’을 선택하세요."),
      );
      break;
    case "use-template": {
      const t = S.templates.find((t) => t.id === id);
      editor({
        ...copyItem(t),
        date: selected,
        endDate: shift(
          selected,
          Math.max(0, days(t.date || selected, t.endDate || selected)),
        ),
      });
      break;
    }
    case "del-template":
      await save((s) => {
        s.templates = s.templates.filter((t) => t.id !== id);
      });
      await act("templates");
      break;
    case "categories":
      categories();
      break;
    case "category-edit":
      categoryEdit(id);
      break;
    case "category-remove":
      categoryRemove(id);
      break;
    case "category-up":
      await save((s) => {
        const j = s.categories.findIndex((c) => c.id === id);
        if (j > 0)
          [s.categories[j - 1], s.categories[j]] = [
            s.categories[j],
            s.categories[j - 1],
          ];
      });
      categories();
      break;
    case "project-edit":
      projectEdit(id);
      break;
    case "project-task":
      editor({ type: "task", project: id, projectOnly: true, date: selected });
      break;
    case "project-log":
      editor({
        type: "note",
        project: id,
        date: today(),
        title: "",
        category: S.projects.find((p) => p.id === id).category,
      });
      break;
    case "project-archive":
      await save((s) => {
        const p = s.projects.find((p) => p.id === id);
        p.archived = !p.archived;
      });
      break;
    case "lunar-preview": {
      const { date } = parseLunar($("#editor").elements);
      $("#editor").elements.date.value = date;
      flash("양력 " + date);
      break;
    }
    case "alerts":
      await toggleAlerts();
      break;
    case "test":
    case "test-later":
      if (a === "test") await verifyAlerts();
      else {
        if (!alertReady()) await verifyAlerts();
        await save((s) => {
          s.snoozes["test-" + uid()] = { at: Date.now() + 60000, test: true };
        });
        flash("1분 뒤 발송합니다. 지금 창을 최소화해 보세요.");
      }
      break;
    case "backup":
      download(await archive(), "스케줄러-" + today() + ".zip");
      break;
    case "import":
      $("#backup-file").click();
      break;
    case "import-confirm":
      await acceptImport();
      break;
    case "folder":
      if (!window.showDirectoryPicker)
        throw Error("Edge에서 폴더 선택을 지원하는 HTTPS 주소로 접속하세요.");
      await folderSet(await showDirectoryPicker({ mode: "readwrite" }));
      await autoBackup();
      break;
    case "unfolder":
      await folderSet(null);
      break;
    case "bulk":
      capture();
      break;
    case "ocr":
      await recognize(button);
      break;
    case "widget":
      window.open(
        "./?compact=1",
        "planner-compact",
        "popup,width=440,height=640",
      );
      break;
    case "install":
      if (installEvent) {
        await installEvent.prompt();
        await installEvent.userChoice;
        installEvent = null;
      } else
        modal(
          "독립 앱 설치",
          `<p>회사 HTTPS 주소를 Edge에서 열고 메뉴 → 앱 → 이 사이트를 앱으로 설치를 선택하세요. 이미 설치했다면 edge://apps에서 열 수 있습니다.</p>`,
        );
      break;
  }
}
async function submit(form) {
  const d = new FormData(form),
    v = (k) => String(d.get(k) || "");
  switch (form.id) {
    case "editor":
      await saveEditor(form);
      break;
    case "quick": {
      const p = YHNaturalInput.parse(v("text"));
      if (!S.categories.some((c) => c.id === p.category))
        p.category = "uncategorized";
      editor(p);
      if (p.warnings?.length) flash(p.warnings.join(" "));
      break;
    }
    case "category": {
      const id = form.dataset.id || uid(),
        name = v("name").trim();
      if (!name) throw Error("이름을 입력하세요.");
      await save((s) => {
        if (s.categories.some((c) => c.name === name && c.id !== id))
          throw Error("이미 사용하는 이름입니다.");
        const c = { id, name, color: v("color"), emoji: v("emoji") },
          j = s.categories.findIndex((x) => x.id === id);
        if (j < 0) s.categories.push(c);
        else s.categories[j] = c;
      });
      categories();
      break;
    }
    case "remove-cat": {
      const id = form.dataset.id,
        dest = v("dest");
      await save((s) => {
        if (!s.categories.some((c) => c.id === dest))
          throw Error("대상 분류가 없습니다.");
        for (const o of [...s.items, ...s.templates, ...s.projects]) {
          if (o.category === id) {
            o.category = dest;
            o.updatedAt = stamp();
          }
          for (const e of Object.values(o.exceptions || {}))
            if (e.category === id) e.category = dest;
        }
        s.categories = s.categories.filter((c) => c.id !== id);
      });
      if (filter === id) filter = dest;
      categories();
      break;
    }
    case "project": {
      const id = form.dataset.id || uid();
      if (v("end") && v("end") < v("start")) throw Error("기간을 확인하세요.");
      await save((s) => {
        const p = {
          id,
          name: v("name"),
          goal: v("goal"),
          start: v("start"),
          end: v("end"),
          manual: v("manual"),
          category: v("category"),
        };
        const old = s.projects.find((x) => x.id === id);
        if (old) Object.assign(old, p);
        else s.projects.push(p);
      });
      closeDialog();
      break;
    }
    case "prefs":
      await save((s) => {
        s.prefs.features = Object.fromEntries(
          Object.keys(features).map((k) => [k, d.has(k)]),
        );
        Object.assign(s.prefs, {
          theme: v("theme"),
          hideDone: d.has("hideDone"),
          privateAlerts: d.has("privateAlerts"),
          defaultLead: v("defaultLead"),
        });
      });
      flash("이 브라우저에 저장했습니다.");
      break;
    case "capture":
      bulkReview(form);
      break;
    case "bulk-review": {
      const list = candidates.flatMap((c, j) => {
        if (!d.has("use" + j)) return [];
        const title = v("title" + j).trim(),
          date = v("date" + j);
        if (!title || !date)
          throw Error("선택한 항목의 제목과 날짜를 확인하세요.");
        return [
          normalize({
            ...c,
            type: "event",
            title,
            date,
            startTime: v("time" + j),
            reminderMinutes: v("time" + j)
              ? (c.reminderMinutes === undefined ? S.prefs.defaultLead : c.reminderMinutes)
              : null,
            detail: "가져온 원문 · " + c.raw,
          }),
        ];
      });
      if (!list.length) throw Error("등록할 후보를 선택하세요.");
      let added = 0;
      await save((s) => {
        for (const i of list) {
          if (
            s.items.some(
              (x) =>
                !x.deletedAt &&
                x.title === i.title &&
                x.date === i.date &&
                x.startTime === i.startTime,
            )
          )
            continue;
          s.items.push(i);
          added++;
        }
      });
      closeDialog();
      flash(`${added}건 등록 · 중복 ${list.length - added}건 제외`);
      break;
    }
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const d = b.dataset;
  const action = async () => {
    switch (d.action) {
      case "navigate":
        go(d.view);
        break;
      case "open-settings":
        drawerOpen = true;
        render();
        break;
      case "close-settings":
        drawerOpen = false;
        render();
        break;
      case "open-search":
        openClassicSearch();
        break;
      case "close-search-backdrop":
        if (!e.target.closest(".command-card")) {
          classicSearch = false;
          render();
        }
        break;
      case "search-result":
        classicSearch = false;
        render();
        detail(d.id, d.date);
        break;
      case "open-new":
      case "open-new-on-date":
        await act("new", d.type, d.date || selected);
        break;
      case "edit-item":
        detail(d.id, d.date || "");
        break;
      case "toggle-task":
        await act("done", d.id, d.date);
        break;
      case "jump-date":
        view = "calendar";
      case "select-date":
        await act("date", d.date);
        break;
      case "calendar-today":
        await act("date", today());
        break;
      case "calendar-prev":
      case "calendar-next":
        await act("month", d.action === "calendar-prev" ? "-1" : "1");
        break;
      case "filter-category":
      case "filter-calendar-category":
        filter = d.category === "all" ? "" : d.category;
        render();
        break;
    }
  };
  action().catch(report);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) act(b.dataset.act, b.dataset.id, b.dataset.key, b).catch(report);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.busy) return;
  e.target.dataset.busy = "1";
  submit(e.target)
    .catch(report)
    .finally(() => delete e.target.dataset.busy);
});
document.addEventListener("change", (e) => {
  if (e.target.closest("dialog") || e.target.closest("#prefs")) return;
  const n = e.target.name,
    v = e.target.value;
  if (n === "projectScale") projectScale = v;
  else if (n === "projectAnchor" && v) projectAnchor = v;
  else if (n === "month" && v) {
    month = v;
    selected = v + "-01";
  } else if (n === "filter") filter = v;
  else if (n === "selected" && v) selected = v;
  else if (n === "phase") phase = v;
  else if (n === "kind") kind = v;
  else if (n === "from") from = v;
  else if (n === "to") to = v;
  else return;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "global-search") {
    classicQuery = e.target.value;
    window.paintSearch();
    return;
  }
  if (e.target.closest(".quick-capture") && e.target.name === "text")
    window.updateQuickPreview?.(e.target.value);
  if (e.target.name === "needle") {
    needle = e.target.value;
    render();
    const f = $("[name=needle]");
    f.focus();
    f.setSelectionRange(needle.length, needle.length);
  }
});
$("#backup-file").onchange = async (e) => {
  try {
    await inspectBackup(e.target.files[0]);
  } catch (err) {
    report(err);
  } finally {
    e.target.value = "";
  }
};
function openClassicSearch() {
  classicSearch = true;
  classicQuery = "";
  render();
  $("#global-search").focus();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && classicSearch) {
    classicSearch = false;
    render();
    return;
  }
  if (
    e.isComposing ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    $("#dialog").open ||
    e.target.matches("input,textarea,select")
  )
    return;
  if (e.key === "Escape" && drawerOpen) {
    drawerOpen = false;
    render();
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    openClassicSearch();
  }
  if (e.key.toLowerCase() === "n") editor({ type: "task" });
});
$("#dialog").addEventListener("close", () => {
  while (imgUrls.length) URL.revokeObjectURL(imgUrls.pop());
});
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
});
async function refresh() {
  S = await readStore("data", "planner");
  render();
}
channel?.addEventListener("message", () => refresh().catch(report));
async function start() {
  if (!window.isSecureContext || !navigator.serviceWorker || !navigator.locks)
    throw Error(
      "이 앱은 회사에서 허용한 HTTPS 사이트 또는 localhost에서 열어야 합니다.",
    );
  await change(
    (s) => {
      if (!s.migrated) {
        const old = JSON.parse(
          localStorage.getItem("moaru-pc:items:v2") || "[]",
        );
        if (Array.isArray(old) && old.length) {
          s.items = old.map(normalize);
          [
            "회사",
            "개인",
            "농구동호회",
            "여자친구",
            "자격증",
            "개발",
            "건강",
          ].forEach((l, j) => (s.categories[j].name = l));
        }
        s.migrated = true;
      }
    },
    { silent: true },
  );
  await refresh();
  watchAlertPermission();
  await navigator.serviceWorker.register("./sw.js");
  folderHandle = await readStore("settings", "folder");
  navigator.serviceWorker.addEventListener("message", async (e) => {
    await refresh();
    if (e.data?.openId && idItem(e.data.openId))
      detail(e.data.openId, e.data.origin);
  });
  const q = new URLSearchParams(location.search);
  if (types[q.get("new")]) editor({ type: q.get("new") });
  if (q.get("item") && idItem(q.get("item")))
    detail(q.get("item"), q.get("origin"));
  setInterval(() => tick().catch(report), 10000);
  setInterval(() => autoBackup().catch(report), 120000);
  window.addEventListener("focus", () => {
    refresh().then(tick).catch(report);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick().catch(report);
  });
  await tick();
}
start().catch((e) => {
  $("#main").textContent = e.message;
});

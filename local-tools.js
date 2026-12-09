let lastTick = Date.now(),
  busyTick = false,
  lastBackup = 0;
let savedRevision = "";
let retryAlertsAt = 0;
const alertPermission = () => globalThis.Notification?.permission || "unsupported";
const alertHelp = "같은 Edge 프로필에서 이 사이트를 연 뒤 주소 왼쪽의 사이트 정보 → 사이트 권한 → 알림을 ‘허용’으로 설정하세요. 앱으로 돌아와 ‘알림 연결 확인’을 누르세요.";
function alertReady(){
  return !!S.prefs.alerts && alertPermission()==="granted" && !S.prefs.alertIssue;
}
async function alertProblem(message){
  if (S.prefs.alertIssue !== message) {
    S=await change(s=>{s.prefs.alertIssue=message});
    if(drawerOpen || view==="settings") render();
  }
  throw new Error(message);
}
async function notification(title, body, tag, data = {}, actions = []) {
  if(alertPermission()!=="granted") return alertProblem("사이트 알림 권한이 필요합니다.");
  const reg=await navigator.serviceWorker.getRegistration(location.href);
  if(!reg?.active) throw Error("앱을 준비 중입니다. 잠시 뒤 다시 시도하세요.");
  const panel = document.querySelector("#reminder-banners");
  if (tag !== "planner-reconnected") {
    for (const old of panel.children) if (old.dataset.tag === tag) old.remove();
    const card = document.createElement("section");
    card.dataset.tag = tag;
    const heading = document.createElement("strong");
    heading.textContent = title;
    const message = document.createElement("p");
    message.textContent = body;
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "확인";
    close.onclick = () => card.remove();
    card.append(heading, message, close);
    panel.append(card);
  }
  try {
    await reg.showNotification(title,{body,tag,renotify:true,data,actions,icon:new URL("./icons/icon-192.png", location.href).href});
  } catch(e) {
    if(e.name==="NotAllowedError" || /permission|not allowed/i.test(e.message))
      return alertProblem("Edge가 이 사이트의 알림 표시를 거부했습니다.");
    return alertProblem("Windows 알림 요청에 실패했습니다. 앱을 다시 열고 연결을 확인하세요.");
  }
}
async function verifyAlerts(){
  // Ask from the button's user gesture, before database or worker operations.
  if (!globalThis.Notification || !navigator.serviceWorker) throw Error("Edge의 HTTPS 주소에서 열어 주세요.");
  const perm=alertPermission()==="default" ? await Notification.requestPermission() : alertPermission();
  if(perm!=="granted")return alertProblem(perm==="denied"?"Edge에서 사이트 알림이 차단되어 있습니다.":"사이트 알림 권한을 아직 허용하지 않았습니다.");
  await navigator.serviceWorker.ready;
  await notification("업무 캘린더 테스트","캘린더 안에 표시되는 테스트 알림입니다. Windows 배너도 요청합니다.","planner-test");
  await save(s=>{
    if(!s.prefs.alerts)s.prefs.pollAt=Date.now();
    s.prefs.alerts=true; delete s.prefs.alertIssue;
    s.prefs.lastAlarm=new Date().toLocaleString("ko-KR")+" · Windows 배너 요청함";
  });

}
function watchAlertPermission(){
  navigator.permissions?.query({name:"notifications"}).then(status=>{
    status.addEventListener("change",()=>{
      retryAlertsAt = 0;
      if (status.state === "granted") tick().catch(report);
      if(drawerOpen || view==="settings")render();
    });
  }).catch(()=>{});
}
async function tick() {
  if (!S || busyTick) return;
  busyTick = true;
  try {
    await navigator.locks.request(
      "moaru-reminder-dispatch",
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return;
        let s = await readStore("data", "planner");
        if (!s || alertPermission() !== "granted") return;
        if (s.prefs.alertIssue) {
          if (Date.now() < retryAlertsAt) return;
          retryAlertsAt = Date.now() + 60000;
          await notification("업무 캘린더", "일정 알림 연결을 복구했습니다.", "planner-reconnected");
          s = await change(x => {
            if (!x.prefs.alertIssue) return;
            x.prefs.alerts = true;
            delete x.prefs.alertIssue;
          });
          S = s;
          if (drawerOpen || view === "settings") render();
        }
        if (!s.prefs.alerts) return;
        const now = Date.now(),
          lower = Math.max(
            now - DAY,
            Math.min(lastTick, s.prefs.pollAt || lastTick) - 90000,
          );
        const start = dateKey(new Date(lower)),
          end = dateKey(new Date(now + 8 * DAY));
        let altered = false;
        const pending = [];
        for (const o of range(s.items, start, end)) {
          const t = dueAt(o),
            key = alarmKey(o);
          if (t >= lower && t <= now && !s.sent[key])
            pending.push({ o, key, t });
        }
        for (const [key, sn] of Object.entries(s.snoozes)) {
          if (sn.at > now) continue;
          const i = s.items.find((i) => i.id === sn.id && !i.deletedAt);
          const o = i && occurrence(i, sn.origin);
          if (sn.test || (o && !o.done))
            pending.push({ key, t: sn.at, o, test: sn.test, snooze: true });
          else pending.push({ key, skip: true, snooze: true });
        }
        for (const p of pending) {
          const o = p.o;
          if (!p.skip) {
            const title = p.test
              ? "스케줄러 테스트 알림"
              : s.prefs.privateAlerts
                ? "일정 미리알림"
                : o.title;
            await notification(
              title,
              p.test
                ? "최소화 상태 알림을 확인하세요."
                : s.prefs.privateAlerts
                  ? "일정 창에서 확인하세요."
                  : `${o.date} ${o.startTime || "종일"}`,
              p.key,
              p.test ? {} : { id: o.id, origin: o.origin },
              p.test
                ? []
                : [
                    { action: "snooze", title: "10분 미루기" },
                    { action: "done", title: "완료" },
                  ],
            );
          }
          await change(
            (x) => {
              x.sent[p.key] = now;
              if (p.snooze) delete x.snoozes[p.key];
              if (!p.skip)
                x.prefs.lastAlarm =
                  new Date(now).toLocaleString("ko-KR") + " 발송";
            },
            { silent: true },
          );
          altered = true;
        }
        if (altered || !s.prefs.pollAt || now - s.prefs.pollAt > 60000)
          await change(
            (x) => {
              x.prefs.pollAt = now;
              for (const [k, v] of Object.entries(x.sent))
                if (v < now - 3 * DAY) delete x.sent[k];
            },
            { silent: true },
          );
        lastTick = now;
        if (altered) {
          S = await readStore("data", "planner");
          if (drawerOpen || view === "settings") render();
        }
      },
    );
  } finally {
    busyTick = false;
  }
}
async function toggleAlerts() {
  if (!alertReady()) return verifyAlerts();
  await save(s=>{s.prefs.alerts=false;delete s.prefs.alertIssue;});
  flash("알림을 껐습니다.");
}
async function archive() {
  const s = await readStore("data", "planner");
  const data = {
    ...s,
    prefs: { ...s.prefs, alerts: false },
    sent: {},
    snoozes: {},
  };
  delete data.prefs.pollAt;
  delete data.prefs.alertIssue;
  delete data.prefs.backupStatus;
  const entries = { "planner.json": fflate.strToU8(JSON.stringify(data)) };
  let size = 0;
  for (const a of refs(data)) {
    if (entries["files/" + a.id]) continue;
    const b = await readStore("files", a.id);
    if (!b) throw Error("첨부 누락: " + a.name);
    size += b.size;
    if (size > 250 * 1024 ** 2)
      throw Error("한 백업의 첨부 한도는 250 MB입니다.");
    entries["files/" + a.id] = new Uint8Array(await b.arrayBuffer());
  }
  return new Blob([fflate.zipSync(entries, { level: 0 })], {
    type: "application/zip",
  });
}
function refs(s) {
  const arr = [...s.items, ...s.templates];
  return arr.flatMap((i) => [
    ...(i.attachments || []),
    ...Object.values(i.history || {}).flatMap((h) => h.attachments || []),
    ...Object.values(i.exceptions || {}).flatMap((e) => e.attachments || []),
  ]);
}
function download(blob, name) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function folderSet(h) {
  const db = await openDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("settings", "readwrite");
    if (h) tx.objectStore("settings").put(h, "folder");
    else tx.objectStore("settings").delete("folder");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  folderHandle = h;
  lastBackup = 0;
  savedRevision = "";
  await save((s) => {
    s.prefs.backupStatus = h ? "자동 백업 폴더 · " + h.name : "자동 백업 해제";
  });
}
async function autoBackup() {
  if (!folderHandle || Date.now() - lastBackup < 60000) return;
  lastBackup = Date.now();
  await navigator.locks.request(
    "moaru-backup",
    { ifAvailable: true },
    async (lock) => {
      if (!lock) return;
      if (
        (await folderHandle.queryPermission({ mode: "readwrite" })) !==
        "granted"
      ) {
        await change(
          (s) => {
            s.prefs.backupStatus = "폴더 권한 필요 · 폴더를 다시 선택하세요.";
          },
          { silent: true },
        );
        return;
      }
      const version =
        (await readStore("data", "planner")).revision + "|" + today();
      if (version === savedRevision) return;
      const file = await folderHandle.getFileHandle(
          "스케줄러-" + today() + ".zip",
          { create: true },
        ),
        blob = await archive(),
        writer = await file.createWritable();
      await writer.write(blob);
      await writer.close();
      savedRevision = version;
    },
  );
}
let pendingImport = null;
async function inspectBackup(file) {
  if (!file) return;
  if (file.size > 260 * 1024 ** 2) throw Error("백업 파일이 너무 큽니다.");
  const raw = new Uint8Array(await file.arrayBuffer());
  let data,
    entries = {};
  if (raw[0] === 80 && raw[1] === 75) {
    let total = 0;
    entries = fflate.unzipSync(raw, {
      filter: (f) => {
        total += f.originalSize;
        if (total > 260 * 1024 ** 2) throw Error("백업 크기 초과");
        return f.name === "planner.json" || f.name.startsWith("files/");
      },
    });
    if (!entries["planner.json"])
      throw Error("이 PC 웹앱의 ZIP 백업을 선택하세요.");
    data = JSON.parse(fflate.strFromU8(entries["planner.json"]));
  } else data = JSON.parse(fflate.strFromU8(raw));
  if (Array.isArray(data)) data = { items: data };
  if (
    !Array.isArray(data.items) ||
    data.items.some((i) => !i || typeof i.id !== "string" || !i.title)
  )
    throw Error("항목 형식을 확인할 수 없습니다.");
  if (data.schema && data.schema !== 2)
    throw Error("지원하지 않는 백업 버전입니다.");
  const validDate = (v) => !v || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && dateKey(atDay(v)) === v);
  const validFiles = (v) => !v || (Array.isArray(v) && v.every(a => a && typeof a.id === "string" && typeof a.name === "string"));
  for (const k of ["templates", "projects", "categories"]) {
    if (data[k] != null && (!Array.isArray(data[k]) || data[k].some(x => !x || typeof x.id !== "string"))) throw Error("잘못된 백업 목록: " + k);
  }
  for (const i of [...data.items,...(data.templates || [])]) {
    if (![i.date,i.endDate,i.until].every(validDate) || !validFiles(i.attachments) ||
        (i.completedDates && (!Array.isArray(i.completedDates) || !i.completedDates.every(validDate))) ||
        (i.weekdays && !Array.isArray(i.weekdays)) ||
        Object.entries(i.exceptions || {}).some(([key,x])=>!validDate(key)||!x||!validDate(x.date)||!validDate(x.endDate)||!validFiles(x.attachments))) {
      throw Error("날짜·첨부 형식이 잘못된 항목이 있습니다. 가져오기를 중단했습니다.");
    }
  }
  const records = data.items.map(normalize),
    templates = (data.templates || []).map(normalize),
    files = [];
  for (const a of refs({ items: records, templates })) {
    if (!entries["files/" + a.id] && !(await readStore("files", a.id)))
      throw Error("첨부 누락: " + a.name);
    if (entries["files/" + a.id])
      files.push([
        a.id,
        new Blob([entries["files/" + a.id]], {
          type: a.mime || "application/octet-stream",
        }),
      ]);
  }
  pendingImport = { data, records, templates, files };
  modal(
    "백업 가져오기 미리보기",
    `<p>항목 ${records.length}개 · 프로젝트 ${data.projects?.length || 0}개 · 양식 ${templates.length}개 · 첨부 ${new Set(files.map((f) => f[0])).size}개</p><p>같은 항목은 최근 수정본을 유지합니다. 분류·프로젝트·양식은 같은 ID가 없을 때 추가합니다.</p>${data.schema === 2 ? check("restoreOptions", "이 백업의 분류 설정·양식·프로젝트·사용 기능도 적용", false) : ""}${btn("확인하고 병합", "import-confirm")}`,
  );
}
async function acceptImport() {
  const b = pendingImport;
  if (!b) return;
  const options = !!document.querySelector("[name=restoreOptions]")?.checked;
  await save(
    (s) => {
      const map = new Map(s.items.map((i) => [i.id, i]));
      for (const i of b.records) {
        const old = map.get(i.id);
        if (!old || old.updatedAt < i.updatedAt) map.set(i.id, i);
      }
      s.items = [...map.values()];
      for (const [k, incoming] of [
        ["categories", b.data.categories],
        ["projects", b.data.projects],
        ["templates", b.templates],
      ])
        for (const x of incoming || []) {
          const n = s[k].findIndex((y) => y.id === x.id);
          if (n < 0) s[k].push(x);
          else if (options) s[k][n] = x;
        }
      if (options) {
        const p = b.data.prefs || {};
        for (const k of [
          "defaultLead",
          "hideDone",
          "privateAlerts",
          "features",
          "theme",
        ])
          if (Object.hasOwn(p, k)) s.prefs[k] = p[k];
      }
    },
    { files: b.files },
  );
  pendingImport = null;
  closeDialog();
  flash("백업을 병합했습니다.");
}
function capture() {
  modal(
    "사진·텍스트로 일정 담기",
    `<form id="capture">${field("기준 날짜", input("base", "date", selected, "required"))}${field("기본 분류", catSelect("category", S.categories[0].id))}${field("일정표 사진", '<input type="file" name="photo" accept="image/*">')}${btn("사진 글자 읽기", "ocr")}<div id="source-photo"></div>${field("원문 · 한 줄에 일정 하나", '<textarea name="text" rows="7" required></textarea>')}<button>일정 후보 검토</button></form>`,
  );
}
async function recognize(button) {
  const f = $("#capture");
  const file = f.photo.files[0];
  if (!file) throw Error("사진을 선택하세요.");
  button.disabled = true;
  button.textContent = "이 PC에서 인식 중…";
  let worker;
  try {
    const preview = document.createElement("img");
    preview.className = "preview";
    preview.src = URL.createObjectURL(file);
    imgUrls.push(preview.src);
    $("#source-photo").replaceChildren(preview);
    const asset = (n) => new URL("./vendor/" + n, location.href).href;
    worker = await Tesseract.createWorker("kor+eng", 1, {
      workerPath: asset("worker.min.js"),
      corePath: asset("tesseract-core-lstm.wasm.js"),
      langPath: asset(""),
      workerBlobURL: false,
    });
    const { data } = await worker.recognize(
      file,
      {},
      { text: true, blocks: true },
    );
    f.text.value = calendarOCR(data, f.base.value) || data.text.trim();
    if (!f.text.value)
      throw Error("읽을 수 있는 글자가 없습니다. 원문을 직접 입력하세요.");
  } finally {
    await worker?.terminate();
    button.disabled = false;
    button.textContent = "사진 글자 읽기";
  }
}
function calendarOCR(data, base) {
  const lines = (data.blocks || []).flatMap((b) =>
    b.paragraphs.flatMap((p) => p.lines),
  );
  const words = lines.flatMap((l) => l.words);
  const anchors = words.filter(
    (w) =>
      /^\d{1,2}일?$/.test(w.text.trim()) &&
      +w.text.replace("일", "") >= 1 &&
      +w.text.replace("일", "") <= 31,
  );
  if (anchors.length < 14) return "";
  const rows = [];
  for (const a of anchors.sort((a, b) => a.bbox.y0 - b.bbox.y0)) {
    let r = rows.find(
      (r) =>
        Math.abs(r[0].bbox.y0 - a.bbox.y0) <
        Math.max(8, (a.bbox.y1 - a.bbox.y0) * 0.8),
    );
    if (!r) rows.push((r = []));
    r.push(a);
  }
  const weeks = rows
    .filter((r) => r.length >= 4)
    .map((r) => r.sort((a, b) => a.bbox.x0 - b.bbox.x0));
  if (weeks.length < 3) return "";
  const out = [];
  weeks.forEach((week, w) =>
    week.forEach((a, j) => {
      const next = week[j + 1];
      const step = (week.at(-1).bbox.x0 - week[0].bbox.x0) / (week.length - 1);
      const contents = words.filter(
        (k) =>
          !anchors.includes(k) &&
          k.bbox.y0 >= a.bbox.y1 &&
          k.bbox.y0 < (weeks[w + 1]?.[0].bbox.y0 ?? Infinity) &&
          k.bbox.x0 >= a.bbox.x0 - step * 0.12 &&
          k.bbox.x0 < (next?.bbox.x0 ?? a.bbox.x0 + step) - step * 0.12,
      );
      if (contents.length)
        out.push(
          base.slice(0, 7) +
            "-" +
            String(parseInt(a.text)).padStart(2, "0") +
            " " +
            contents.map((v) => v.text).join(" "),
        );
    }),
  );
  return out.join("\n");
}
let candidates = [];
function bulkReview(f) {
  candidates = f.text.value
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((raw) => {
      const match = raw.match(/^(\d{4}-\d\d-\d\d)\s+/);
      const p = YHNaturalInput.parse(match ? raw.slice(match[0].length) : raw, {
        now: atDay(f.base.value),
      });
      return {
        ...p,
        date: match?.[1] || p.date,
        raw,
        category: f.category.value,
      };
    });
  if (!candidates.length) throw Error("원문을 입력하세요.");
  modal(
    "일정 후보 검토",
    `<form id="bulk-review">${candidates.map((c, j) => `<section class="card"><small>원문 · ${esc(c.raw)}</small><p>${check("use" + j, "등록", false)}</p>${field("제목", input("title" + j, "text", c.title))}<div class="fields">${field("날짜", input("date" + j, "date", c.date))}${field("시간", input("time" + j, "time", c.startTime))}</div></section>`).join("")}<button>선택한 일정 등록</button></form>`,
  );
}

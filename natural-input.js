/* Offline Korean schedule recognition. Dates always use the device's local calendar. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.YHNaturalInput = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DAYS = "일월화수목금토";
  const pad = (n) => String(n).padStart(2, "0");
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const add = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
  function calendar(year, month, day) {
    const d = new Date(year, month - 1, day, 12);
    return year >= 100 && d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
  }
  function nextMonthDay(now, month, day) {
    // Search a full leap-year cycle, without letting Date normalize impossible days.
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    for (let year = now.getFullYear(); year <= now.getFullYear() + 8; year++) {
      const date = calendar(year, month, day);
      if (date && date >= now) return date;
    }
    return null;
  }
  function nextMonthly(now, day) {
    if (day < 1 || day > 31) return null;
    for (let offset = 0; offset < 13; offset++) {
      const month = new Date(now.getFullYear(), now.getMonth() + offset, 1, 12);
      const date = calendar(month.getFullYear(), month.getMonth() + 1, day);
      if (date && date >= now) return date;
    }
    return null;
  }
  function weekday(now, name, week, includeToday) {
    const target = DAYS.indexOf(name);
    if (week) {
      const monday = add(now, -((now.getDay() + 6) % 7));
      const offset = week === "다다음" ? 14 : week === "다음" ? 7 : 0;
      return add(monday, offset + (target + 6) % 7);
    }
    const delta = (target - now.getDay() + 7) % 7;
    return add(now, delta === 0 && !includeToday ? 7 : delta);
  }

  const PERIOD = "(?:오전|오후|아침|점심|저녁|밤|새벽)";
  const FULL_TIME = `(?:${PERIOD}\\s*)?\\d{1,2}(?::\\d{1,2}|\\s*시(?:\\s*(?:반|\\d+\\s*분(?!\\s*(?:동안|간)(?=\\s|$))))?)`;
  const SHORT_TIME = `(?:${PERIOD}\\s*)?\\d{1,2}`;
  function readTime(token, inheritedPeriod) {
    const match = token.trim().match(/^(?:(오전|오후|아침|점심|저녁|밤|새벽)\s*)?(\d{1,2})(?::(\d{1,2})|\s*시(?:\s*(반|\d+\s*분))?)?$/);
    if (!match) return null;
    const explicitPeriod = match[1] || "";
    const period = explicitPeriod || inheritedPeriod || "";
    let hour = Number(match[2]);
    const minute = match[3] !== undefined ? Number(match[3]) : match[4] === "반" ? 30 : parseInt(match[4] || "0", 10);
    if (minute > 59 || hour > 23 || (period && (hour < 1 || hour > 12))) return null;
    if (period) {
      hour %= 12;
      if (["오후", "점심", "저녁"].includes(period)) hour += 12;
      // 밤 12시는 자정, 밤 1~5시는 새벽으로 해석한다.
      if (period === "밤" && hour >= 6) hour += 12;
    }
    return { value: `${pad(hour)}:${pad(minute)}`, minutes: hour * 60 + minute, period, explicitPeriod };
  }

  function parse(raw, options = {}) {
    const source = String(raw || "").trim();
    const supplied = options instanceof Date ? options : options.now;
    const instant = supplied instanceof Date ? supplied : new Date();
    if (Number.isNaN(instant.getTime())) throw new TypeError("now must be a valid Date");
    const today = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate(), 12);
    // Preserve match offsets so the title retains the user's original wording.
    const hours = {"한":1,"두":2,"세":3,"네":4,"다섯":5,"여섯":6,"일곱":7,"여덟":8,"아홉":9,"열":10,"열한":11,"열두":12};
    let working = source.replace(/(^|\s|오전|오후|아침|점심|저녁|밤|새벽)(열\s*[한두]|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(?=\s*시(?:간|반|에|부터|까지|\s|$))/g,
      (_, prefix, word) => prefix + String(hours[word.replace(/\s/g,"")]).padStart(word.length," "));
    const removed = [];
    const result = { title: source, type: "task", date: key(today), startTime: "", endTime: "", repeat: "none", category: "personal", priority: "normal", recognized: [], warnings: [] };
    const warn = (message) => { if (!result.warnings.includes(message)) result.warnings.push(message); };
    function mask(match, remove, label) {
      const start = match.index;
      const length = match[0].length;
      working = working.slice(0, start) + " ".repeat(length) + working.slice(start + length);
      if (remove) removed.push([start, length]);
      if (label) result.recognized.push(label);
    }
    function all(regex) { return [...working.matchAll(regex)]; }
    const prefix = working.match(/^(메모|일정|할\s*일|작업)\s*[:：]\s*/);
    let explicitType = false;
    if (prefix) {
      result.type = prefix[1] === "메모" ? "note" : prefix[1] === "일정" ? "event" : "task";
      explicitType = true;
      mask(prefix, true, result.type === "note" ? "메모" : result.type === "event" ? "일정" : "할 일");
    }

    if (result.type !== "note") {
      // Unsupported cadence is kept intact rather than reduced to a different repeat rule.
      const unsupportedRepeat = all(/(?:격주(?:\s*[월화수목금토일]요일)?|매년(?:\s*\d{1,2}월\s*\d{1,2}일)?|매월\s*(?:마지막|첫째?|둘째|셋째|넷째)(?:\s*[월화수목금토일]요일)?|매주\s*[월화수목금토일]요일\s*(?:[,·/]|과|와|및)\s*[월화수목금토일]요일(?:\s*[,·/]\s*[월화수목금토일]요일)*|매주\s*[월화수목금토일](?:\s*[,·/]\s*[월화수목금토일])+(?:요일)?|\d+\s*(?:일|주|달|개월)\s*마다)/g);
      unsupportedRepeat.forEach((match) => mask(match, false));
      if (unsupportedRepeat.length) warn("이 반복 방식은 자동 설정할 수 없어요. 반복 항목을 확인해 주세요.");

      let repeatDate = null;
      let repeatHasDate = false;
      const repeatMatches = all(/(?:^|\s)(매일|매\s*평일|평일마다|평일|매주\s*([월화수목금토일])요일|매주|매월\s*(\d{1,2})일|매월)(?:에)?(?=\s|$|오전|오후|아침|저녁|밤|새벽|\d)/g);
      if (repeatMatches.length > 1) {
        warn("반복 조건이 여러 개예요. 한 가지를 선택해 주세요.");
        repeatMatches.forEach((match) => mask(match, false));
      } else if (repeatMatches.length === 1 && !unsupportedRepeat.length) {
        const match = repeatMatches[0];
        if (match[1].startsWith("매주")) {
          result.repeat = "weekly";
          if (match[2]) { repeatDate = weekday(today, match[2], "", true); repeatHasDate = true; }
        } else if (match[1].startsWith("매월")) {
          result.repeat = "monthly";
          if (match[3]) { repeatDate = nextMonthly(today, Number(match[3])); repeatHasDate = true; }
        } else if (match[1] === "매일") result.repeat = "daily";
        else {
          result.repeat = "weekdays";
          repeatDate = add(today, today.getDay() === 6 ? 2 : today.getDay() === 0 ? 1 : 0);
        }
        if (repeatHasDate && !repeatDate) {
          result.date = "";
          result.repeat = "none";
          warn("반복 날짜가 올바르지 않아요. 날짜를 직접 선택해 주세요.");
          mask(match, false);
        } else mask(match, true, { daily: "매일", weekdays: "평일 반복", weekly: "매주", monthly: "매월" }[result.repeat]);
      }

      const dates = [];
      function collect(regex, resolve) {
        all(regex).forEach((match) => {
          dates.push({ match, date: resolve(match) });
          mask(match, false);
        });
      }
      collect(/(?:^|\s)(\d{4})-(\d{1,2})-(\d{1,2})(?:에|부터)?(?=\s|$|오전|오후|\d)/g, (m) => calendar(+m[1], +m[2], +m[3]));
      collect(/(?:^|\s)(?:(\d{4})\/)?(\d{1,2})\/(\d{1,2})(?:에|부터)?(?=\s|$|오전|오후)/g, (m) => m[1] ? calendar(+m[1], +m[2], +m[3]) : nextMonthDay(today, +m[2], +m[3]));
      collect(/(?:^|\s)(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일(?:에|부터)?(?=\s|$|오전|오후|아침|저녁|밤|새벽|\d)/g, (m) => m[1] ? calendar(+m[1], +m[2], +m[3]) : nextMonthDay(today, +m[2], +m[3]));
      collect(/(?:^|\s)(오늘|내일|모레|글피)(?:에|부터)?(?=\s|$|오전|오후|아침|저녁|밤|새벽|\d)/g, (m) => add(today, ["오늘", "내일", "모레", "글피"].indexOf(m[1])));
      collect(/(?:^|\s)(?:(이번|다다음|다음)\s*주\s*)?([월화수목금토일])요일(?:에|부터)?(?=\s|$|오전|오후|아침|저녁|밤|새벽|\d)/g, (m) => weekday(today, m[2], m[1], false));
      if (dates.length || repeatHasDate || repeatDate) result.hasExplicitDate = true;
      if (dates.length > 1) {
        result.date = "";
        warn("날짜가 여러 개예요. 저장할 날짜 하나를 선택해 주세요.");
      } else if (dates.length === 1) {
        const entry = dates[0];
        if (!entry.date) {
          result.date = "";
          warn("존재하지 않는 날짜예요. 날짜를 직접 선택해 주세요.");
        } else if (repeatHasDate && repeatDate && (result.repeat === "weekly" ? entry.date.getDay() !== repeatDate.getDay() : entry.date.getDate() !== repeatDate.getDate())) {
          result.date = "";
          warn("날짜와 반복 조건이 서로 달라요. 시작일과 반복을 확인해 주세요.");
        } else {
          result.date = key(entry.date);
          removed.push([entry.match.index, entry.match[0].length]);
          result.recognized.push(entry.match[0].trim());
        }
      } else if (repeatDate) result.date = key(repeatDate);

      // Consume explicit reminders before interpreting event times or durations.
      const alarms = all(/(?:(?:(\d+)\s*일|(\d+)\s*시간(?:\s*(\d+)\s*분)?|(\d+)\s*분|(하루))\s*전(?:에)?\s*(?:알림|알람|알려\s*줘)|(?:정시|시작\s*시간)(?:에)?\s*알림|알림\s*(?:없음|끄기))/g);
      if (alarms.length > 1) {
        alarms.forEach(m => mask(m, false));
        warn("미리알림은 한 가지 시각을 선택해 주세요.");
      } else if (alarms.length === 1) {
        const m = alarms[0];
        const lead = /없음|끄기/.test(m[0]) ? null : Number(m[1] || 0) * 1440 + Number(m[2] || 0) * 60 + Number(m[3] || m[4] || 0) + (m[5] ? 1440 : 0);
        if (lead === null || (Number.isInteger(lead) && lead >= 0 && lead <= 10080)) {
          result.reminderMinutes = lead;
          result.reminderOff = lead === null;
          mask(m, true, lead === null ? "알림 없음" : lead ? `${lead}분 전 알림` : "시작 시간 알림");
        } else { mask(m, false); warn("미리알림은 일주일 전까지 설정할 수 있어요."); }
      }
      // Resolve a single relative start from the injected clock. Keep unresolved tokens
      // in the title and block conflicting absolute dates/times rather than dropping minutes.
      const relativeTimes = all(/(?:^|\s)(?:(\d+)\s*시간(?:\s*(\d+)\s*분)?|(\d+)\s*분)\s*(?:뒤|후)(?:에(?=\s|$|[가-힣])|(?=\s|$))/g);
      relativeTimes.forEach(m => mask(m, false));
      // Unsupported relative expressions must not become a duration.
      all(/(?:(?:\d+\s*시간\s*)?\d+\s*분|\d+\s*시간)\s*(?:전|후)(?:에)?(?=\s|$)(?:\s*(?:알림|알람|알려\s*줘))?/g).forEach((match) => { mask(match, false); warn("상대 시간이나 알림은 자동 설정하지 않았어요. 시간과 알림을 확인해 주세요."); });
      if (/(알림|알람|알려\s*줘|깨워\s*줘)/.test(working)) warn("알림 시각을 인식하지 못했어요. 미리알림 항목에서 선택해 주세요.");

      const approximate = all(new RegExp("(?:^|\\s)(" + FULL_TIME + ")(?:쯤|경)(?=\\s|$)", "g"));
      if (approximate.length) {
        approximate.forEach(m => mask(m, false));
        result.invalidTime = true;
        warn("대략적인 시각은 자동 설정하지 않았어요. 정확한 시간을 확인해 주세요.");
      }
      const rangeRegex = new RegExp(`(?:^|\\s)(${FULL_TIME}|${SHORT_TIME})\\s*(?:~|～|〜|–|-|부터)\\s*(${FULL_TIME}|${SHORT_TIME})(?:\\s*까지)?(?:에)?(?=\\s|$|(?<=[분0-9에지])[가-힣])`, "g");
      const ranges = all(rangeRegex).filter((m) => /시|:|오전|오후|아침|점심|저녁|밤|새벽/.test(m[1] + m[2]));
      let rangeHandled = false;
      let acceptedRange = null;
      if (ranges.length > 1) {
        ranges.forEach((m) => mask(m, false));
        warn("시간대가 여러 개예요. 시작·종료 시간을 선택해 주세요.");
      } else if (ranges.length === 1) {
        rangeHandled = true;
        const match = ranges[0];
        const start = readTime(match[1]);
        const end = readTime(match[2], start?.period);
        if (!start || !end) warn("시간 형식이 올바르지 않아요. 시간을 직접 입력해 주세요.");
        else if (end.minutes <= start.minutes) warn("종료 시간이 시작 시간보다 이르거나 같아요. 날짜를 넘기는 일정은 직접 확인해 주세요.");
        else {
          result.startTime = start.value;
          result.endTime = end.value;
          acceptedRange = match;
        }
        mask(match, false);
      }

      let isDeadline = false;
      const timeRegex = new RegExp(`(?:^|\\s)(${FULL_TIME}|${PERIOD}\\s*\\d{1,2}(?![0-9시:]))(에|부터|까지)?(?=\\s|$|(?<=[분0-9에터지])[가-힣])`, "g");
      const times = all(timeRegex);
      if (relativeTimes.length && (times.length || ranges.length || dates.length || result.repeat !== "none")) {
        result.date = "";
        result.startTime = "";
        result.endTime = "";
        result.hasExplicitDate = true;
        result.invalidTime = true;
        acceptedRange = null;
        times.forEach(m => mask(m, false));
        warn("상대 시간과 다른 날짜·시간이 함께 있어요. 사용할 시각 하나를 선택해 주세요.");
      } else if (times.length > 1 || (rangeHandled && times.length)) {
        result.startTime = "";
        result.endTime = "";
        acceptedRange = null;
        warn("시간이 여러 개예요. 사용할 시간을 선택해 주세요.");
        times.forEach((m) => mask(m, false));
      } else if (times.length === 1) {
        const match = times[0];
        const time = readTime(match[1]);
        if (!time) { warn("시간 형식이 올바르지 않아요. 시간을 직접 입력해 주세요."); mask(match, false); }
        else {
          result.startTime = time.value;
          isDeadline = match[2] === "까지";
          mask(match, true, isDeadline ? `마감 ${time.value}` : time.value);
        }
      }
      if (acceptedRange) mask(acceptedRange, true, `${result.startTime}–${result.endTime}`);

      if (relativeTimes.length && !result.invalidTime) {
        const m = relativeTimes[0];
        const minutes = Number(m[1] || 0) * 60 + Number(m[2] || m[3] || 0);
        if (relativeTimes.length !== 1 || !Number.isSafeInteger(minutes) || minutes <= 0 || minutes > 10080) {
          result.invalidTime = true;
          warn("상대 시간은 1분부터 일주일 이내의 시각 하나로 입력해 주세요.");
        } else {
          const future = new Date(Math.ceil((instant.getTime() + minutes * 60000) / 60000) * 60000);
          result.date = key(future);
          result.hasExplicitDate = true;
          result.startTime = pad(future.getHours()) + ":" + pad(future.getMinutes());
          mask(m, true, result.date + " " + result.startTime + " (" + minutes + "분 뒤)");
        }
      }
      // An unhandled clock token must not silently retain the form's default time.
      if (/\d+\s*시|\d+:\d+/.test(working) && !result.startTime) {
        result.invalidTime = true;
        warn("시간 형식을 끝까지 인식하지 못했어요. 시간을 확인해 주세요.");
      }
      const durationMatches = all(/(?:^|\s)(?:(\d+(?:\.\d+)?)\s*시간(?:\s*(반))?(?:\s*(\d+)\s*분)?|(\d+)\s*분)(?:\s*(동안|간))?(?=\s|$)/g);
      if (durationMatches.length > 1) warn("소요 시간이 여러 개예요. 종료 시간을 직접 확인해 주세요.");
      else if (durationMatches.length === 1) {
        const match = durationMatches[0];
        const minutes = (Number(match[1] || 0) * 60) + (match[2] ? 30 : 0) + Number(match[3] || match[4] || 0);
        if (!result.startTime) warn("소요 시간은 인식했지만 시작 시간이 없어요. 시간을 입력해 주세요.");
        else if (isDeadline) warn("마감 시간과 소요 시간이 함께 있어요. 시작·종료 시간은 직접 확인해 주세요.");
        else if (result.endTime) warn("종료 시간과 소요 시간이 함께 있어요. 둘 중 하나를 확인해 주세요.");
        else {
          const [h, m] = result.startTime.split(":").map(Number);
          const end = h * 60 + m + minutes;
          if (minutes <= 0 || !Number.isInteger(minutes) || end >= 1440) warn("소요 시간이 올바르지 않거나 자정을 넘겨요. 종료 시간을 직접 확인해 주세요.");
          else { result.endTime = `${pad(Math.floor(end / 60))}:${pad(end % 60)}`; mask(match, true, `${minutes}분`); }
        }
      }
      if (result.startTime && !explicitType) result.type = isDeadline ? "task" : "event";
      if (result.reminderMinutes !== undefined && result.reminderMinutes !== null && !result.startTime) warn("미리알림을 받을 시작 시간을 입력해 주세요.");

      const important = working.match(/(?:^|\s)(중요|긴급)(?=\s|$)/);
      if (important) { result.priority = "high"; mask(important, true, "중요"); }
      if (/(다음\s*달|이번\s*달|다음\s*주|이번\s*주|다다음\s*주|주말|연말|월말|까지|이후|이전)(?=\s|$)|\d{1,2}\s*(?:시|분)?\s*(?:쯤|경)(?=\s|$)|\d{1,2}[/.]\d{1,2}|(?:오전|오후|아침|저녁|밤|새벽)(?=\s|$)/.test(working)) {
        warn("날짜·시간 표현 중 자동 설정하지 못한 부분이 있어요. 내용을 확인해 주세요.");
      }
    }

    let title = source;
    removed.sort((a, b) => b[0] - a[0]).forEach(([start, length]) => { title = title.slice(0, start) + " ".repeat(length) + title.slice(start + length); });
    result.title = title.replace(/\s+/g, " ").trim();
    if (!result.title) warn("일정이나 할 일의 제목을 입력해 주세요.");
    const categories = [
      ["work", /회사|업무|회의|점검|보고서?|제출|미팅/],
      ["study", /기사\s*(?:시험|공부|자격)|자격증|공부|시험|원서|강의|수업/],
      ["relationship", /가족|돌봄|기념일/],
      ["development", /취미|동호회/],
      ["health", /병원|운동|건강|헬스|진료|치과|복약|(?:^|\s)약(?:\s|$)/],
      ["basketball", /농구/]
    ];
    categories.forEach(([category, pattern]) => { if (pattern.test(result.title)) result.category = category; });
    return result;
  }
  return { parse };
});

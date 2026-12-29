export const sum = (values) => values.reduce((a, b) => a + b, 0);
export const peak = values => values.indexOf(Math.max(...values));
export const percent = (n, total) => total ? Math.round(1000 * n / total) / 10 : 0;
export const pad = n => String(n).padStart(2, '0');
export const calendar = year => {
  const days = [];
  for (let t = Date.UTC(year, 0); t < Date.UTC(year + 1, 0); t += 86400000) {
    days.push(new Date(t).toISOString().slice(0, 10));
  }
  return days;
};

export function createStats(year, timeZone, unknownModel='Unknown model') {
  const dates = calendar(year);
  const days = dates.map(() => 0);
  const months = Array(12).fill(0);
  const hours = Array(24).fill(0);
  const dailyPrompts = dates.map(() => 0);
  const monthly = months.map(() => ({ prompts: 0, active: 0, hours: Array(24).fill(0), topics: new Map() }));
  const sessions = new Map(), models = new Map(), labels = new Map();
  const usage = { input: 0, cached: 0, output: 0, reasoning: 0, total: 0 };
  const diagnostics = { files: 0, background: 0, duplicates: 0, unreadable: 0, invalid: 0, partial: 0 };
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', timeZone, hourCycle: 'h23',
  });
  const dayIndex = new Map(dates.map((date, i) => [date, i]));
  const instants = new Map();

  function local(timestamp) {
    const t = Date.parse(timestamp);
    if (!Number.isFinite(t)) return;
    const minute = Math.floor(t / 60000);
    if (instants.has(minute)) return instants.get(minute);
    const date = fmt.format(t);
    const day = dayIndex.get(date.slice(0, 10));
    const value = day == null ? null : { day, month: Number(date.slice(5, 7)) - 1, hour: Number(date.slice(-2)) };
    instants.set(minute, value);
    return value;
  }

  function session(id) {
    if (!sessions.has(id)) sessions.set(id, { requests: 0, promptDates: new Set(), labels: new Set() });
    return sessions.get(id);
  }

  function tokens(id, timestamp, model, delta) {
    const when = local(timestamp);
    if (!when || !delta.total) return;
    session(id);
    days[when.day] += delta.total;
    months[when.month] += delta.total;
    for (const key in usage) usage[key] += delta[key] || 0;
    // Discard path-like names and arbitrary free text from custom providers.
    const name = typeof model === 'string' && /^[a-z0-9][a-z0-9._:-]{0,79}$/i.test(model) ? model : unknownModel;
    if (!models.has(name)) models.set(name, { name, total: 0, months: Array(12).fill(0) });
    const row = models.get(name);
    row.total += delta.total;
    row.months[when.month] += delta.total;
  }

  function prompt(id, timestamp, tags) {
    const when = local(timestamp);
    if (!when) return;
    const s = session(id);
    s.promptDates.add(when.day);
    s.requests++;
    hours[when.hour]++;
    const period = monthly[when.month];
    period.prompts++;
    period.hours[when.hour]++;
    dailyPrompts[when.day]++;
    for (const name of tags) {
      period.topics.set(name, (period.topics.get(name) || 0) + 1);
      if (!labels.has(name)) labels.set(name, { name, count: 0, quarters: [0, 0, 0, 0] });
      const row = labels.get(name);
      row.count++;
      row.quarters[Math.floor(when.month / 3)]++;
      s.labels.add(name);
    }
  }

  function finish() {
    let first, last, active = 0, streak = 0, run = 0, streakEnd;
    days.forEach((d, i) => {
      if (d || dailyPrompts[i]) {
        active++;
        monthly[Number(dates[i].slice(5,7)) - 1].active++;
        first ??= dates[i];
        last = dates[i];
        if (++run > streak) { streak = run; streakEnd = i; }
      } else run = 0;
    });
    const returning = [...sessions.values()].filter(s => s.promptDates.size > 1).length;
    const dialogue = [...sessions.values()].filter(s => s.requests >= 2).length;
    // A thread may span several files. Group by local prompt dates, never by
    // elapsed runtime. Only anonymous group sizes leave the accumulator.
    const depth = [0, 0, 0, 0].map(() => ({ sessions: 0, messages: 0 }));
    let longest = 0, maxPrompts = 0, maxSpan = 0;
    for (const s of sessions.values()) {
      if (!s.requests) continue;
      const n = s.promptDates.size;
      const group = depth[n === 1 ? 0 : n === 2 ? 1 : n < 7 ? 2 : 3];
      group.sessions++;
      group.messages += s.requests;
      longest = Math.max(longest, n);
      maxPrompts = Math.max(maxPrompts, s.requests);
      maxSpan = Math.max(maxSpan, Math.max(...s.promptDates) - Math.min(...s.promptDates));
    }
    const behavior = { depth, longest, maxPrompts, maxSpan };
    const trends = monthly.map(({ prompts, active, hours, topics }) => ({
      prompts, active, peakHour: prompts ? peak(hours) : null,
      evening: sum(hours.slice(18)), late: sum(hours.slice(0, 6)),
      topics: [...topics.entries()].sort((a,b) => b[1] - a[1]).slice(0, 3),
    }));
    const pairs = new Map();
    for (const { labels: seen } of sessions.values()) {
      for (const a of seen) for (const b of seen) {
        if (a >= b) continue;
        const name = JSON.stringify([a,b]);
        pairs.set(name, (pairs.get(name) || 0) + 1);
      }
    }
    const pair = [...pairs].sort((a, b) => b[1] - a[1])[0];
    const commonPair = pair && [...JSON.parse(pair[0]), pair[1]];
    return {
      year, timeZone: fmt.resolvedOptions().timeZone, usage, days, months, hours, dailyPrompts,
      sessions: sessions.size, prompts: sum(hours), returning, dialogue, active, first, last, streak,
      streakStart: dates[streakEnd - streak + 1], streakEnd: dates[streakEnd],
      peakDay: usage.total ? dates[peak(days)] : null,
      peakMonth: usage.total ? peak(months) + 1 : null, peakHour: sum(hours) ? peak(hours) : null,
      models: [...models.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
      topics: [...labels.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      commonPair, behavior, trends, diagnostics,
    };
  }
  return { prompt, tokens, finish, diagnostics };
}

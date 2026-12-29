import { createReadStream } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createZstdDecompress } from 'node:zlib';
import { classifier } from './language.mjs';
import { createStats } from './statistics.mjs';

async function findFiles(dir, files) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (e) {
    if (e.code === 'ENOENT') return;
    throw e;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await findFiles(path, files);
    else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(entry.name)) files.push(path);
  }
}

const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
function counters(raw) {
  if (!raw) return null;
  const input = count(raw.input_tokens), output = count(raw.output_tokens);
  return {
    total: count(raw.total_tokens) || input + output, input, output,
    cached: count(raw.cached_input_tokens ?? raw.cache_read_input_tokens),
    reasoning: count(raw.reasoning_output_tokens),
  };
}

// Rollouts repeat snapshots (e.g. at rate-limit updates). A paginated fork
// can start with the entire parent's running total and only one new response.
export function increment(info, state) {
  const current = counters(info?.total_token_usage);
  const last = counters(info?.last_token_usage);
  const previous = state.previous;
  if (!current) return last;
  state.previous = current;
  if (!previous) return state.inherited ? last : current;
  if (current.total === previous.total) return null;
  if (current.total < previous.total) return last || current;
  const delta = {};
  for (const key in current) delta[key] = Math.max(0, current[key] - previous[key]);
  return delta;
}

const maxLine = 512 * 1024;
const maxMessage = 4000;
const ignored = /^\s*(?:# AGENTS\.md instructions|<(?:environment_context|turn_aborted|permissions instructions|app-context|instructions|subagent_notification|collaboration_mode|skill|system-reminder|developer_message|user_shell_command|local-command|image |\/image|ide_opened_file|ide_selection)\b)/i;
function userText(p, truncated) {
  const parts = typeof p.message === 'string' ? [p.message]
    : (Array.isArray(p.content) ? p.content : []).map(c => c?.text).filter(t => typeof t === 'string');
  let text = parts.filter(t => !ignored.test(t)).map(t => t.split(/## My request(?: for Codex)?:/i).at(-1)).join(' ').trim();
  if (!text && !truncated && !p.content?.some?.(c => c?.type === 'input_image') && !p.images?.length) return;
  text = text.slice(0, maxMessage).replace(/`{3}[\s\S]*?(?:`{3}|$)|https?:\/\/\S+/g, ' ');
  return text;
}

function reader(path, stats, seen, classify, onPrompt) {
  const d = stats.diagnostics;
  const state = { id: path, inherited: false };
  const requests = [], messages = [];
  let skip = false;
  function handle(line, truncated) {
    // Avoid decoding large tool outputs, embedded images and assistant text.
    const head = line.toString('utf8', 0, 400);
    if (!head.trim()) return;
    if (!/"(?:session_meta|turn_context|token_count|user_message|user)"/.test(head)) {
      if (!head.trimStart().startsWith('{')) d.invalid++;
      return;
    }
    let row;
    try {
      if (truncated && /"role"\s*:\s*"user"/.test(head)) {
        // A single image may be tens of MB. Only keep complete input texts
        // before it. The request still counts even when the image came first.
        const text = line.toString('utf8');
        const content = [...text.matchAll(/"text"\s*:\s*("(?:[^"\\]|\\.)*")/g)].map(m => ({ text: JSON.parse(m[1]) }));
        row = { timestamp: head.match(/"timestamp"\s*:\s*"([^"]+)"/)?.[1], type: 'response_item', payload: { role: 'user', content } };
        d.partial++;
      } else {
        if (truncated) { d.partial++; return; }
        row = JSON.parse(line);
      }
    } catch { d.invalid++; return; }
    const { type, payload: p, timestamp } = row || {};
    if (!p || typeof p !== 'object') return;
    if (type === 'session_meta') {
      if (p.source?.subagent || p.source === 'subagent' || p.thread_source === 'subagent' || p.parent_thread_id) {
        d.background++;
        skip = true;
        return;
      }
      state.id = p.id || p.session_id || path;
      const key = JSON.stringify([state.id, p.timestamp || timestamp, p.history_base?.end_ordinal_exclusive || 0]);
      if (seen.has(key)) { d.duplicates++; skip = true; return; }
      seen.add(key);
      state.inherited = Boolean(p.history_base || p.forked_from_id);
      state.start = Date.parse(p.timestamp);
      state.model = p.model;
      return;
    }
    if (type === 'turn_context') { state.model = p.model || state.model; return; }
    // Older forks copy the original events, retaining their original times.
    const copied = state.inherited && Date.parse(timestamp) < state.start;
    if (type === 'event_msg' && p.type === 'token_count' && p.info) {
      const delta = increment(p.info, state);
      if (!copied && delta?.total) stats.tokens(state.id, timestamp, p.model || state.model, delta);
    } else if (!copied && ((type === 'event_msg' && p.type === 'user_message') ||
                          (type === 'response_item' && p.role === 'user'))) {
      const text = userText(p, truncated);
      if (text !== undefined) (type === 'event_msg' ? messages : requests).push([
        timestamp, classify(text), onPrompt && !truncated ? text : undefined
      ]);
    }
  }
  return {
    handle,
    get skip() { return skip; },
    finish() {
      // Legacy CLI logs mirror each user message in two event formats.
      const source = messages.length >= requests.length ? messages : requests;
      for (const [timestamp, tags, text] of source) {
        stats.prompt(state.id, timestamp, tags);
        if (text) onPrompt(state.id, timestamp, text);
      }
    },
  };
}

async function scanFile(path, stats, seen, classify, onPrompt) {
  const input = createReadStream(path, { highWaterMark: 256 * 1024 });
  const stream = path.endsWith('.zst') ? input.pipe(createZstdDecompress({ chunkSize: 256 * 1024 })) : input;
  if (stream !== input) input.on('error', err => stream.destroy(err));
  const file = reader(path, stats, seen, classify, onPrompt);
  let pending = [], length = 0;
  try {
    for await (const chunk of stream) {
      let start = 0;
      while (start < chunk.length) {
        const end = chunk.indexOf(10, start);
        const limit = end === -1 ? chunk.length : end;
        const part = chunk.subarray(start, start + Math.min(limit - start, Math.max(0, maxLine - length)));
        if (end === -1) {
          if (part.length) pending.push(part);
          length += limit - start;
          break;
        }
        file.handle(pending.length ? Buffer.concat([...pending, part]) : part, length + limit - start > maxLine);
        if (file.skip) return;
        if (pending.length) pending = [];
        length = 0;
        start = end + 1;
      }
    }
    if (pending.length) file.handle(Buffer.concat(pending), length > maxLine);
  } catch (e) {
    if (!e.code || !/^(?:EACCES|ENOENT|EPERM|EIO|ERR_ZSTD|Z_|ERR_STREAM_PREMATURE_CLOSE)/.test(e.code)) throw e;
    stats.diagnostics.unreadable++;
  } finally {
    input.destroy();
    stream.destroy();
    file.finish();
  }
}

export async function scan({ home, year, timeZone, language, onProgress, onPrompt }) {
  const files = [];
  for (const dir of ['sessions', 'archived_sessions']) await findFiles(join(home, dir), files);
  const stats = createStats(year, timeZone, language?.strings.unknown);
  const classify = classifier(language);
  stats.diagnostics.files = files.length;
  files.sort((a, b) => Number(a.endsWith('.zst')) - Number(b.endsWith('.zst')) || a.localeCompare(b));
  const seen = new Set();
  let next = 0, done = 0;
  async function worker() {
    while (next < files.length) {
      await scanFile(files[next++], stats, seen, classify, onPrompt);
      onProgress?.(++done, files.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return stats.finish();
}

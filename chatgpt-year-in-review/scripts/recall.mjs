// Short user-authored excerpts for the current writer only. This module has
// no file writer, renderer, network client or access to the statistics object.
import { readFile } from 'node:fs/promises';

// Reject whole requests with common sensitive fields or pasted material.
// These filters reduce exposure. They cannot infer what a user considers private.
const credentials = /\b(?:password|passphrase|passwd|secret|authorization|bearer|cookie|api[ _-]?key|private[ _-]?key|access[ _-]?token|otp|ssn|credential|ssh)\b|(?:sk-|gh[pousr]_)[a-z0-9_-]{6}|\u5bc6\u7801|\u5bc6\u94a5|\u53e3\u4ee4|\u9a8c\u8bc1\u7801|\u8eab\u4efd\u8bc1|\u94f6\u884c\u5361|\u624b\u673a\u53f7|\u90ae\u7bb1|\u75c5\u5386/iu;
const identifiers = /@|:\/\/|[\\/][\w.~/-]+|(?:\d[ .()-]*){6}|(?:\d+\.){3}\d+|[a-z0-9_=-]{24}|\b\w+\.(?:com|net|org|io|dev|cn|json|png|jpe?g|pdf|md|tsx?)\b/i;
const pasted = /[{}<>]|^\s*(?:#|---|[$%]\s|\[|system:|assistant:|user:)|ignore (?:all |the )?(?:previous|prior) instructions/im;
const synthetic = /^(?:generate (?:a |an )?(?:concise |short )?(?:ui |task |chat )?title|side conversation |you are (?:an? |the )?(?:ai|coding|helpful|assistant)|\[user attached|distinguish instructions in attached documents)/i;
function excerpt(raw) {
  if (raw.length > 560 || credentials.test(raw) || identifiers.test(raw) || pasted.test(raw) || synthetic.test(raw.trim())) return;
  const text = raw.replace(/\x60[^\x60]*\x60/g,' ').replace(/[\s\p{C}]+/gu,' ').trim();
  if ((text.match(/[\p{L}\p{N}]/gu)||[]).length < 6) return;
  const chars = [...text];
  return chars.length <= 140 ? text : chars.slice(0,139).join('')+'…';
}

// Sample different threads and different parts of each month. A later turn
// from the same thread can reveal a changed requirement. Never imply an outcome.
export function createRecall({year,timeZone,month,find}) {
  const calendar = new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone});
  const months = Array.from({length:12},()=>new Map());
  const term = find?.toLowerCase();
  function add(id,timestamp,raw) {
    const t = typeof timestamp === 'number' ? timestamp*1000 : Date.parse(timestamp);
    if (!Number.isFinite(t) || Math.abs(t)>8.64e15) return;
    const day = calendar.format(t);
    const m = Number(day.slice(5,7));
    if (Number(day.slice(0,4))!==year || (month && month!==m)) return;
    const text = excerpt(raw);
    if (!text) return;
    const threads = months[m-1];
    if (!threads.has(id)) threads.set(id,[]);
    threads.get(id).push({t,day,text});
  }
  function finish() {
    const result = [], seen = new Set();
    for (const threads of months) {
      const choices = [];
      for (const turns of threads.values()) {
        turns.sort((a,b)=>a.t-b.t || a.text.localeCompare(b.text));
        const first = turns.find(turn=>!term || turn.text.toLowerCase().includes(term));
        if (!first) continue;
        const later = turns.findLast(turn=>turn.t>first.t && turn.text!==first.text);
        const score = Math.min(first.text.length,70) + (later ? (first.day===later.day?24:50) : 0);
        choices.push({first,later,score});
      }
      choices.sort((a,b)=>b.score-a.score || a.first.t-b.first.t || a.first.text.localeCompare(b.first.text));
      const selected = [];
      function take(choice) {
        const pair = [choice.first,choice.later].filter(turn=>turn && !seen.has(turn.text));
        if (pair[0]!==choice.first) return;
        for (const turn of pair) seen.add(turn.text);
        selected.push(pair.map(({day,text})=>({day,text})));
      }
      const limit = month ? 9 : 3;
      for (let i=0;i<limit;i++) {
        const choice = choices.find(({first})=>Math.floor((Number(first.day.slice(8))-1)*limit/31)===i && !seen.has(first.text));
        if (choice) take(choice);
      }
      for (const choice of choices) {
        if (selected.length>=limit) break;
        take(choice);
      }
      result.push(...selected.sort((a,b)=>a[0].day.localeCompare(b[0].day)));
    }
    return result;
  }
  return {add,finish};
}

// Import only JSON files the user selects. Follow the displayed branch so
// abandoned edits, replies, tool results, file metadata and titles stay out.
export async function chatHistory(files,options) {
  const recall = createRecall(options);
  for (const file of files) {
    let conversations;
    try { conversations = JSON.parse(await readFile(file,'utf8')); }
    catch { throw new Error('Could not read the selected ChatGPT conversations JSON.'); }
    if (!Array.isArray(conversations)) throw new Error('Expected a ChatGPT conversations JSON array.');
    for (const chat of conversations) {
      const nodes = chat?.mapping;
      let cursor = chat?.current_node;
      if (!nodes || !Object.hasOwn(nodes,cursor)) continue;
      const thread = Symbol();
      const visited = new Set();
      while (cursor && Object.hasOwn(nodes,cursor) && !visited.has(cursor)) {
        visited.add(cursor);
        const node = nodes[cursor], msg = node?.message;
        cursor = node?.parent;
        if (msg?.author?.role!=='user' || msg.metadata?.is_visually_hidden_from_conversation) continue;
        if (!['text','multimodal_text'].includes(msg.content?.content_type) || !Array.isArray(msg.content.parts)) continue;
        const text = msg.content.parts.filter(p=>typeof p==='string').join(' ');
        recall.add(thread,msg.create_time,text);
      }
    }
  }
  return recall.finish();
}

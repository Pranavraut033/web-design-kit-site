// The search itself: which sheets match the words typed. Nothing here touches the page.
// A sheet matches when every word typed starts a word on it (data-q) or one of its related words (data-k, from
// tools/search-words.json), so "clock" finds the time drum. Endings (-s, -ing, -ed) are forgiven and "drop down" finds "dropdown".
// Only when nothing matches: one typing mistake per word is forgiven, then the sheets sharing the most words are shown.
import { sheets } from './shared.ts';

interface Answer { words: string[]; found: Set<HTMLElement>; close: boolean }   // close: nothing matches exactly

const SMALL = new Set('a an and are as at by for from i in into is it like of on or that the this to when where which with effect animation interaction ui'.split(' '));

const wordsOf = (text: string): string[] => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['\u2019]/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const perSheet = sheets.map(s => wordsOf(`${s.dataset.q ?? ''} ${s.dataset.k ?? ''}`));
const index = perSheet.map(w => [...new Set([...w, ...w.slice(1).map((x, i) => w[i] + x)])]);   // the pairs find "dropdown" in "drop down"
const vocabulary = [...new Set(perSheet.flat())];

// The word itself and what is left of it without its ending.
function forms(w: string): string[] {
  const all = [w, ...['s', 'es', 'ing', 'ed'].filter(e => w.endsWith(e) && w.length - e.length >= 4).map(e => w.slice(0, -e.length))];
  if (/(.)\1(ing|ed)$/.test(w)) all.push(w.replace(/.(ing|ed)$/, ''));
  if (w.endsWith('ies') && w.length > 5) all.push(w.slice(0, -3) + 'y');
  if (w.endsWith('e') && w.length > 5) all.push(w.slice(0, -1));
  return all;
}
const has = (sheet: number, w: string) => forms(w).some(f => index[sheet].some(x => x.startsWith(f)));

// Letters changed, missing, added or swapped between two words; stops counting above the limit.
function mistakes(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [], last = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last; last = row;
  }
  return last[b.length];
}
function nearest(w: string): string {
  if (w.length < 4 || sheets.some((_, i) => has(i, w))) return w;
  const limit = w.length < 8 ? 1 : 2;
  const near = vocabulary.filter(x => x[0] === w[0] || w.length > 5)
    .map(word => ({ word, off: Math.min(...forms(w).map(f => mistakes(f, word, limit))) + (word[0] === w[0] ? 0 : 0.5) }))
    .filter(n => n.off <= limit).sort((a, b) => a.off - b.off);
  return near[0]?.word ?? w;
}

let asked: string | undefined, answer: Answer;
export function search(text: string): Answer {
  if (text === asked) return answer;
  const typed = wordsOf(text), words = typed.filter(w => !SMALL.has(w));
  const all = (ws: string[]) => new Set(sheets.filter((_, i) => ws.every(w => has(i, w)) || (ws.length === 2 && has(i, ws.join('')))));
  let used = words.length ? words : typed, found = all(used), close = false;
  if (used.length && !found.size) { used = used.map(nearest); found = all(used); close = found.size > 0; }
  if (used.length > 1 && !found.size) {
    const score = sheets.map((_, i) => used.filter(w => has(i, w)).length), best = Math.max(...score);
    if (best) { found = new Set(sheets.filter((_, i) => score[i] === best)); close = true; }
  }
  asked = text;
  return answer = { words: used, found, close };
}

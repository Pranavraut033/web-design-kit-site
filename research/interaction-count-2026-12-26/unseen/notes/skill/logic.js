// Pure functions, kept apart from the page so test.js can run them in Node.
const words = query => query.toLowerCase().split(/\s+/).filter(Boolean);

// Pinned first, then newest edit first. Every search word must appear in the title or text,
// except for the note `keep`, which stays listed.
function visibleNotes(notes, query, keep) {
  return notes
    .filter(n => n.id === keep || words(query).every(w => `${n.title}\n${n.body}`.toLowerCase().includes(w)))
    .sort((a, b) => b.pinned - a.pinned || b.edited - a.edited);
}

// Splits text so that every odd item is a search match.
function splitMatches(text, query) {
  const parts = words(query).sort((a, b) => b.length - a.length)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return parts.length ? text.split(new RegExp(`(${parts.join('|')})`, 'gi')) : [text];
}

// What a list row shows: untitled notes borrow their first line.
function summary(note, query) {
  const lines = note.body.split('\n').map(l => l.trim()).filter(Boolean);
  const name = note.title.trim() || lines.shift()?.slice(0, 160) || (note.isNew ? 'New note' : 'Untitled note');
  let snippet = lines.join(' ');
  const before = splitMatches(snippet, query);
  if (before.length > 1 && before[0].length > 20) snippet = '…' + snippet.slice(before[0].length - 12);
  return { name, snippet: snippet.slice(0, 200) };
}

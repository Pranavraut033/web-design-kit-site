// Run: node test.js
const assert = require('node:assert');
const src = require('node:fs').readFileSync(`${__dirname}/logic.js`, 'utf8');
const { visibleNotes, splitMatches, summary } = new Function(`${src}; return { visibleNotes, splitMatches, summary }`)();

const n = (id, title, body, edited, pinned = false) => ({ id, title, body, edited, pinned });
const notes = [n('old', 'Paint', 'Hall, two coats', 1), n('new', 'Soup', 'Leeks', 3), n('pin', 'Codes', 'Gate (4)', 2, true)];
const ids = q => visibleNotes(notes, q).map(x => x.id).join();

assert.equal(ids(''), 'pin,new,old');
assert.equal(ids('  '), 'pin,new,old');
assert.equal(ids('LEEK'), 'new');
assert.equal(ids('coats paint'), 'old');
assert.equal(ids('nothing'), '');
assert.equal(visibleNotes(notes, 'nothing', 'old').map(x => x.id).join(), 'old', 'a kept note stays listed');
assert.equal(notes[0].id, 'old', 'input order untouched');
assert.deepEqual(splitMatches('Gate (4)', '(4'), ['Gate ', '(4', ')']);
assert.deepEqual(splitMatches('Gate', ''), ['Gate']);
assert.deepEqual(summary(n('x', '', '\nFirst\nSecond', 0), ''), { name: 'First', snippet: 'Second' });
assert.equal(summary(n('x', ' ', '', 0), '').name, 'Untitled note');
assert.match(summary(n('x', 'T', 'a'.repeat(300) + ' leek', 0), 'leek').snippet, /^…a+ leek$/);
console.log('ok');

// Run with: node check.js
const assert = require('node:assert/strict');
const { addDays, weekOf, toClock, toMinutes, snapStart, layout, readEvent } = require('./logic.js');

assert.equal(weekOf('2026-12-28'), '2026-12-28');
assert.equal(weekOf('2027-01-03'), '2026-12-28');
assert.equal(addDays('2026-12-28', 7), '2027-01-04');
assert.equal(addDays('2026-03-28', 2), '2026-03-30'); // across a clock change

assert.equal(toClock(1440), '00:00');
assert.equal(toMinutes('09:05'), 545);

assert.equal(snapStart(-40, 60), 0);
assert.equal(snapStart(1430, 60), 1380);
assert.equal(snapStart(547, 60), 540);

const place = (...times) => layout(times.map(([start, end]) => ({ start, end }))).map(b => [b.col, b.cols]);
assert.deepEqual(place([540, 600], [600, 660]), [[0, 1], [0, 1]]);
assert.deepEqual(place([540, 660], [570, 600], [600, 690], [700, 760]), [[0, 2], [1, 2], [1, 2], [0, 1]]);
assert.deepEqual(place([540, 550], [550, 600]), [[0, 2], [1, 2]]); // a short block is drawn taller
assert.equal(layout([{ start: 1435, end: 1440 }])[0].bottom, 1440);

const form = { title: ' Lunch ', date: '2026-12-28', start: '12:00', end: '13:00' };
assert.deepEqual(readEvent(form).value, { title: 'Lunch', date: '2026-12-28', start: 720, end: 780 });
assert.equal(readEvent({ ...form, end: '00:00' }).value.end, 1440);
assert.equal(readEvent({ ...form, title: '  ' }).field, 'title');
assert.equal(readEvent({ ...form, end: '12:00' }).field, 'end');
console.log('ok');

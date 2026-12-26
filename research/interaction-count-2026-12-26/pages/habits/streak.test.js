// Run with: node streak.test.js
const assert = require('assert');
const { keyOf, addDays, currentStreak, longestStreak } = require('./app.js');

const today = '2026-12-26';
const set = (...keys) => new Set(keys);

assert.strictEqual(addDays('2026-01-01', -1), '2025-12-31');
assert.strictEqual(addDays(today, 5), '2026-12-31');
assert.strictEqual(keyOf(new Date(2026, 0, 5)), '2026-01-05');

assert.strictEqual(currentStreak(set('2026-12-26', '2026-12-25', '2026-12-24'), today), 3);
assert.strictEqual(currentStreak(set('2026-12-25', '2026-12-24'), today), 2); // today not done yet
assert.strictEqual(currentStreak(set('2026-12-23'), today), 0);
assert.strictEqual(currentStreak(set(), today), 0);

assert.strictEqual(longestStreak(set('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-11')), 3);
assert.strictEqual(longestStreak(set()), 0);

console.log('streak tests passed');

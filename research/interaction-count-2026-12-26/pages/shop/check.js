// Run with: node check.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
vm.runInThisContext(['art.js', 'shop.js'].map(f => fs.readFileSync(`${__dirname}/${f}`, 'utf8')).join('\n') + `
;globalThis.shop = { PLANTS, matches, totals, plantArt };`);
const { PLANTS, matches, totals, plantArt } = shop;
const find = q => PLANTS.filter(p => matches(p, new URLSearchParams(q))).map(p => p.id);

assert.equal(find('').length, PLANTS.length);
assert.deepEqual(find('light=bright&pets=1'), ['hoya']);
assert.equal(find('light=bright&light=shade').length, find('light=bright').length + find('light=shade').length);
assert.ok(find('max=20').includes('cactus') && !find('max=20').includes('peace-lily'));

const line = (price, qty) => ({ plant: { price }, qty });
assert.deepEqual(totals([line(1400, 2)]), { subtotal: 2800, delivery: 590, total: 3390 });
assert.deepEqual(totals([line(3000, 2)]), { subtotal: 6000, delivery: 0, total: 6000 });

assert.equal(new Set(PLANTS.map(p => p.id)).size, PLANTS.length);
for (const p of PLANTS) assert.doesNotMatch(plantArt(p.art, p.pot, p.leaves), /NaN|undefined/, p.id);
console.log('ok');

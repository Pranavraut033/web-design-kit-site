// Plant drawings. Each is an SVG in a 200 x 240 box with the pot mouth at (100, 184).
const leaf = (x, y, deg, len, w, fill, rib = '') =>
  `<g transform="translate(${x} ${y}) rotate(${deg})"><path fill="${fill}" d="M0 0C${-w} ${-len * .25} ${-w * .9} ${-len * .75} 0 ${-len}C${w * .9} ${-len * .75} ${w} ${-len * .25} 0 0Z"/>${rib && `<path d="M0 0V${-len * .86}" stroke="${rib}" stroke-width="1.5"/>`}</g>`;

const line = (d, color, w = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const stem = (x, y, color, w) => line(`M100 186Q${100 + (x - 100) * .3} ${y + (186 - y) * .4} ${x} ${y}`, color, w);

// Calls put(x, y, direction in degrees, t) at n points along a quadratic curve.
const along = ([x0, y0, cx, cy, x1, y1], n, put) => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, u = 1 - t;
  const dx = u * (cx - x0) + t * (x1 - cx), dy = u * (cy - y0) + t * (y1 - cy);
  return put((u * u * x0 + 2 * u * t * cx + t * t * x1).toFixed(1), (u * u * y0 + 2 * u * t * cy + t * t * y1).toFixed(1), Math.atan2(dx, -dy) * 180 / Math.PI, t);
}).join('');
const curve = ([a, b, c, d, e, f]) => `M${a} ${b}Q${c} ${d} ${e} ${f}`;

const frond = (c, n, len, w, fill, stalk, from = 0) => line(curve(c), stalk, 2.5) + along(c, n, (x, y, deg, t) => {
  if (t < from) return '';
  const l = len * (1.1 - t * .6);
  return leaf(x, y, deg - 58, l, w, fill) + leaf(x, y, deg + 58, l, w, fill);
});

const splitLeaf = (x, y, deg, size, fill, rib) => {
  const half = 'M0 0C10 11 33 9 36-14L15-17 38-23C39-31 37-38 34-44L14-35 30-50C23-62 11-69 0-73Z';
  return `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${size})"><path fill="${fill}" d="${half}"/><path fill="${fill}" transform="scale(-1 1)" d="${half}"/><path d="M0 0V-62" stroke="${rib}" stroke-width="2"/></g>`;
};

const vines = [[92, 82, 48, 66, 52, 176], [84, 82, 58, 74, 70, 214], [108, 82, 152, 66, 148, 190], [116, 82, 142, 74, 128, 226], [100, 82, 74, 60, 60, 116], [100, 82, 128, 60, 142, 122]];

const draw = {
  blades: () => [[-20, 104], [19, 112], [-10, 140], [11, 148], [0, 164], [-28, 70], [29, 76]].map(([d, l], i) =>
    leaf(100 + d * .7, 190, d, l, 15, '#d9d36a') + leaf(100 + d * .7, 188, d, l - 6, 10, i % 2 ? '#4f9466' : '#6bb07c')).join(''),
  broad: () => [[-34, 116], [33, 122], [-17, 150], [18, 156], [0, 168]].map(([d, l], i) =>
    leaf(100 + d * .4, 190, d, l, 27, i % 2 ? '#4c9a6b' : '#69b583', '#2f7550')).join(''),
  rosette: () => [[-72, 74], [72, 74], [-52, 92], [52, 94], [-32, 106], [33, 108], [-14, 116], [15, 114], [0, 100]].map(([d, l], i) =>
    leaf(100 + d * .2, 188, d, l, 15, i % 2 ? '#2f8a6d' : '#47a585')).join(''),
  monstera: () => [[44, 118, -50, .8], [158, 112, 52, .82], [66, 82, -24, .88], [138, 76, 26, .9], [102, 96, 2, 1]].map(([x, y, d, s], i) =>
    stem(x, y, '#2c6e4a') + splitLeaf(x, y, d, s, ['#2f7f53', '#2f7f53', '#3b9462', '#3b9462', '#1f6b45'][i], '#9fd0a5')).join(''),
  tree: () => line('M100 188C98 150 103 100 100 52', '#8a5a3c', 6) + [[160, -62, 50], [150, 60, 54], [128, -58, 58], [116, 56, 60], [96, -50, 58], [84, 48, 58], [66, -32, 54], [58, 28, 52], [56, -2, 50]].map(([y, d, l], i) =>
    leaf(100, y, d, l, 27, i % 2 ? '#2f8650' : '#1f6d40', '#8cc58f')).join(''),
  coins: () => [[52, 142], [148, 146], [60, 104], [142, 106], [82, 76], [120, 74], [100, 112], [80, 138], [124, 136]].map(([x, y], i) =>
    stem(x, y, '#3d7d58', 2) + `<circle cx="${x}" cy="${y}" r="${17 - i % 3 * 2}" fill="${i % 2 ? '#2f8a5b' : '#47a672'}"/><circle cx="${x}" cy="${y}" r="2.5" fill="#d6efc9"/>`).join(''),
  striped: () => [[50, 134, -48], [150, 132, 48], [68, 104, -24], [134, 102, 26], [100, 108, 0]].map(([x, y, d]) =>
    stem(x, y, '#7a3f5f') + leaf(x, y, d, 74, 34, '#1f5c43') + leaf(x, y, d, 66, 22, '#a9d9a0') + `<g transform="translate(${x} ${y}) rotate(${d})" fill="none" stroke="#1f5c43" stroke-width="3.5"><path d="M0-4V-64M-12-26L0-16 12-26M-13-39L0-29 13-39M-9-52L0-43 9-52"/></g>`).join(''),
  fern: () => [[30, 150], [170, 152], [42, 106], [160, 108], [68, 72], [134, 70], [100, 66]].map(([x, y], i) =>
    frond([100, 186, 100 + (x - 100) * .45, y - 24, x, y], 13, 19, 6, i % 2 ? '#2f8a4e' : '#48a660', '#2b6d42')).join(''),
  palm: () => [[34, 104], [168, 108], [58, 52], [146, 56], [102, 34]].map(([x, y], i) =>
    frond([100, 188, 100 + (x - 100) * .3, y - 8, x, y], 10, 46, 5, i % 2 ? '#58a377' : '#79c08f', '#79c08f', .4)).join(''),
  wands: () => [[44, 92], [158, 96], [70, 60], [134, 56], [102, 44]].map(([x, y], i) =>
    frond([100, 188, 100 + (x - 100) * .5, y + 40, x, y], 7, 25, 11, i % 2 ? '#4a9a68' : '#6db883', '#3d7f56', .2)).join(''),
  arching: () => [[22, 156], [178, 160], [34, 118], [168, 122], [56, 92], [148, 90], [84, 74], [122, 70], [30, 190], [172, 194]].map(([x, y]) => {
    const d = curve([100, 188, 100 + (x - 100) * .5, y - 70, x, y]);
    return line(d, '#3b9458', 9) + line(d, '#eef6d2', 3);
  }).join(''),
  lily: () => [[-58, 88], [58, 90], [-36, 104], [38, 106], [-14, 100], [14, 104]].map(([d, l], i) =>
    leaf(100, 188, d, l, 25, i % 2 ? '#237047' : '#318a5a', '#7fc08f')).join('') + [[76, 74, -16], [122, 58, 12], [102, 88, 4]].map(([x, y, d]) =>
    stem(x, y, '#4ba06a') + leaf(x, y + 2, d, 46, 24, '#fff') + `<rect x="${x - 3}" y="${y - 26}" width="6" height="22" rx="3" fill="#f2c230"/>`).join(''),
  cactus: () => line('M76 142H56Q46 142 46 130V108', '#2f8a63', 20) + line('M124 126H142Q152 126 152 114V96', '#2f8a63', 20) +
    '<rect x="72" y="46" width="56" height="150" rx="28" fill="#3a9c72"/>' + line('M86 62V180M100 54V180M114 62V180', '#a5dcb4', 2.5).replace('/>', ' stroke-dasharray="1 9"/>') +
    [-60, -20, 20, 60].map(d => leaf(100, 52, d, 26, 12, '#ef5d7a')).join('') + '<circle cx="100" cy="46" r="5" fill="#fff3b8"/>',
  hearts: ([a, b] = ['#7cc48a', '#53a56c']) => vines.map((c, i) => line(curve(c), '#4c8f62', 2.5) + along(c, 6, (x, y, deg, t) =>
    leaf(x, y, deg + (Math.round(t * 6) % 2 ? 48 : -48), 30, 19, (i + Math.round(t * 6)) % 2 ? a : b))).join(''),
  pearls: () => [66, 76, 86, 96, 106, 116, 126, 134, 80, 91, 101, 111, 121].map((x, i) => `<circle cx="${x}" cy="${i < 8 ? 76 : 68}" r="6" fill="${i % 2 ? '#3f9b63' : '#2f8453'}"/>`).join('') + vines.map((c, i) => line(curve(c), '#3f8d5a', 1.5) + along(c, 15, (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${i % 2 ? '#3f9b63' : '#2f8453'}"/>`)).join('')
};
const hanging = ['hearts', 'pearls'];

function plantArt(kind, pot, leaves) {
  const hangs = hanging.includes(kind);
  const potArt = `<g${hangs ? ' transform="translate(0 -100)"' : ''}><path fill="${pot}" d="M66 184H134L127 226Q126 234 118 234H82Q74 234 73 226Z"/><rect x="61" y="176" width="78" height="16" rx="3" fill="${pot}"/><path d="M66 192H134L133 197H67Z" opacity=".18"/></g>`;
  // Hanging plants spill over the pot, the rest grow out from behind its rim.
  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${hangs
    ? line('M100-60L64 78M100-60L136 78', '#8a98a5', 1.5) + potArt + draw[kind](leaves)
    : '<ellipse cx="100" cy="234" rx="52" ry="5" opacity=".16"/>' + draw[kind]() + potArt}</svg>`;
}

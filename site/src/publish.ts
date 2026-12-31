// What goes online besides the pages: the demos, the live examples, fonts, share image and icon, all under their old addresses.
// While developing they are served from the repository; a build writes them into its output, checks everything and fails on any problem.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { EFFECTS, STILLS } from './lib/effects.ts';
import { entryIds, fileAt, gallery, movedIds, readEntry } from './lib/entries.ts';
import { LOOKS, lookStill } from './lib/looks.ts';
import { EXAMPLES, type Example } from './lib/examples.ts';
import { COUNTER_TOKEN, GOOGLE_FILE, LEGAL_PAGES, PAGES, SITE_NAME, SITE_URL } from './lib/settings.ts';

const FULL_PAGES = ['index', ...Object.keys(PAGES), ...LEGAL_PAGES];

// Demos sit in frames on our own pages, so framing is allowed for this site only.
const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), camera=(), microphone=()
  Content-Security-Policy: frame-ancestors 'self'
  Strict-Transport-Security: max-age=300

https://ui-interactions.pages.dev/*
  X-Robots-Tag: noindex

https://:version.ui-interactions.pages.dev/*
  X-Robots-Tag: noindex
`;
// Google checks the exact .html address, which Pages would otherwise redirect.
const REDIRECTS = `/${GOOGLE_FILE}.html /${GOOGLE_FILE} 200\n`;
const ROBOTS = `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`;
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...Object.keys(PAGES)].map(page => `  <url><loc>${SITE_URL}${page}</loc></url>\n`).join('')}</urlset>
`;

// Counts visits. Only on the full pages: in the demos it would count every frame as a page view.
const COUNTER_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';
const COUNTER = `<script type="module" src="${COUNTER_SRC}" data-cf-beacon='{"token": "${COUNTER_TOKEN}"}'></script>\n`;

// Added to each demo: a tab icon, and links home for people who open a demo on its own.
const ICON = '<link rel="icon" href="../../site/favicon.svg" type="image/svg+xml">\n</head>';
const home = (page: string, name: string, style = '') => `<script>if (top === self) document.body.insertAdjacentHTML('afterbegin', '${style}<div style="padding:12px;text-align:center;font:13px/2 system-ui,sans-serif">'
  + ['<a href="../../${page}"', '<a href="../../privacy"', '<a href="../../imprint"'].map((a, i) => a + ' style="color:inherit;padding:0 8px">' + ['${name}', 'Privacy', 'Imprint'][i] + '</a>').join(' ') + '</div>');</script>
</body>`;
const HOME = home('interactions', 'All interactions');
// A large effect fills the window, so there it gives up the 50 px of that row: its buttons stand at the lower edge. In a very low window it keeps the height it asks for, or it cuts them off.
const EFFECT_HOME = home('effects', 'All effects', '<style>body > main { height: calc(100svh - 50px) } @media (min-height: 370px) { body > main { min-height: min(420px, 100svh) } }</style>');
// Tells the page around it when a script of the demo did not arrive (src/scripts/effects.ts). What the demo imports while it runs it may miss
// without an error that can be seen from outside. So that is asked for once more when the demo is ready: the browser loads it only once.
const tell = (later: string[]) => `<script>{
  const missing = () => { document.documentElement.dataset.missing = ''; };
  addEventListener('error', e => { if (e.target.localName === 'script') missing(); }, true);
  const watch = new MutationObserver(() => { if (document.querySelector('html.ready, main.ready')) { watch.disconnect(); ${JSON.stringify(later)}.forEach(file => import(file).catch(missing)); } });
  watch.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
}</script>\n`;
// The looks say that they run, or that they cannot, only by showing or hiding their controls (looks/lib/look.js). Here that becomes the class the view waits for, a moment later, because one shows them just before it tries to draw.
const LOOK_TELLS = `<script>{
  document.documentElement.dataset.look = '';
  const watch = new MutationObserver(() => { const how = document.getElementById('how'); if (how && !how.matches('.wait')) { watch.disconnect(); setTimeout(() => document.documentElement.classList.add(how.hidden ? 'flat' : 'ready')); } });
  watch.observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
}</script>\n`;
/** The library of the looks: from npm, never copied into the repository. Published outside a folder called node_modules, which Cloudflare's upload leaves out. */
const LIBRARY = 'site/node_modules/@paper-design/shaders/', LIBRARY_AT = 'looks/lib/paper-shaders/';
const lookPage = (id: string, does: string) => demoPage(`looks/${id}`, does, home('effects', 'All effects'), tell([]) + LOOK_TELLS).replace('../node_modules/@paper-design/shaders/dist/', '../lib/paper-shaders/');
/** What the scripts of a large effect import only while they run. They all lie beside the demo, so the names are right for the page too. */
const importedLater = (id: string) => [...new Set(filesOfEffects().filter(file => file.startsWith(`scenes/${id}/`) && /\.(html|m?js)$/.test(file))
  .flatMap(file => [...readFileSync(fileAt(file), 'utf8').matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1])))];

const count = (text: string, part: RegExp) => [...text.matchAll(part)].length;
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

/** A demo as it goes online: working notes and its empty icon out, icon, facts and links in. The replacements are functions, because $ has a meaning in a replacement text. */
function demoPage(folder: string, what: string, homeRow: string, first = ''): string {
  const text = readFileSync(fileAt(`${folder}/demo.html`), 'utf8').replace(/<!--\s*ponytail:[\s\S]*?-->\n?/g, '').replace(/<link rel="icon" href="data:,">\n?/, '');
  if (count(text, /<\/head>/g) !== 1 || count(text, /<\/body>/g) !== 1) throw new Error(`${folder}/demo.html needs one </head> and one </body>`);
  const about = `<meta name="description" content="${escape(what)} Live demo.">\n<link rel="canonical" href="${SITE_URL}${folder}/demo">\n`;
  return text.replace('<head>', () => '<head>' + first).replace('</title>', () => `: live demo | ${SITE_NAME}</title>`).replace('</head>', () => about + ICON).replace('</body>', () => homeRow);
}

/** What a script or the page of a large effect asks for by name: other scripts and pictures, as published addresses. */
function asksFor(file: string): string[] {
  const text = readFileSync(fileAt(file), 'utf8'), map = JSON.parse(text.match(/<script type="importmap">(.*?)<\/script>/s)?.[1] ?? '{"imports":{}}').imports as Record<string, string>;
  const near = [...text.matchAll(/^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)|<script[^>]*\ssrc="([^"]+)"|\burl\(["']?([\w./-]+)["']?\)|['"]([\w-]+\.webp)['"]/gm)].map(m => m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
  return [...near, ...Object.values(map).filter(to => !to.endsWith('/'))].flatMap(name => name.startsWith('three/addons/') ? [name.replace('three/addons/', 'scenes/lib/addons/')]
    : name === 'three' ? ['scenes/lib/three.module.js'] : [join(dirname(file), name).split(sep).join('/')]);
}
/** The files of the large effects: the pictures, and what each demo loads, and so on. Stops when one is not there. Read once: the libraries are big. */
let effectFiles: string[] | undefined;
function filesOfEffects(): string[] {
  if (effectFiles) return effectFiles;
  const found = new Set(EFFECTS.map(e => `scenes/${e.id}/demo.html`));
  for (const file of found) {   // grows while it is read
    if (!/\.(html|m?js)$/.test(file)) continue;
    for (const next of asksFor(file)) {
      if (!existsSync(fileAt(next))) throw new Error(`${file} needs ${next}, which is missing`);
      found.add(next);
    }
  }
  const licences = readdirSync(fileAt('scenes/lib')).filter(name => name.endsWith('LICENSE')).map(name => `scenes/lib/${name}`);
  return effectFiles = [...found, ...EFFECTS.flatMap(e => STILLS.map(still => `scenes/${e.id}/${still}`)), ...licences];
}

// The privacy notice says this site stores nothing in the browser, so an example page forgets everything when it is closed.
const FORGET = `<meta name="robots" content="noindex">
<script>for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { value: { getItem: () => null, setItem() { throw new Error('not stored') }, removeItem() {}, clear() {} } });</script>
`;

/** An example page as it goes online: a banner with the way back when it is opened on its own, and no storage. The file itself is not changed. */
function examplePage(file: string, key: string, { sides }: Example): string {
  const text = readFileSync(fileAt(file), 'utf8'), home = '../'.repeat(file.split('/').length - 1);
  if (count(text, /<head>/g) !== 1 || count(text, /<body[^>]*>/g) !== 1) throw new Error(`${file} needs one <head> and one <body>`);
  const link = (href: string, name: string) => `<a href="${href}" style="color:inherit;padding:6px 0">${name}</a>`;
  const links = Object.entries(sides).map(([name, address]) => address === file || address === dirname(file) + '/'
    ? `<b aria-current="page" style="padding:6px 12px;border-radius:99px;background:#F0C25A;color:#1A1206">${name}</b>` : link(address.startsWith('/') ? '/' : home + address, name)).join('');
  const banner = '<div id="wdk-banner" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;justify-content:center;padding:8px 16px;background:#174A7E;color:#fff;font:600 15px/1.6 system-ui,sans-serif">'
    + `${link(home, `Back to ${SITE_NAME}`)}${links}<span style="font-weight:400">An example, kept as it was built.</span>${link(home + 'privacy', 'Privacy')}${link(home + 'imprint', 'Imprint')}</div>`
    + "<script>if (top !== self) document.getElementById('wdk-banner').remove()</script>";
  return text.replace(/<body[^>]*>/, body => `${body}\n${banner}`)
    // The pages built without the kit ask Google for fonts. The published copy uses the same files from fonts/examples/.
    .replace(/<link[^>]*fonts\.googleapis\.com\/css[^>]*>/g, () => `<link rel="stylesheet" href="${home}fonts/examples/${key}.css">`)
    .replace(/<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g, '')
    .replace('<head>', () => '<head>\n' + FORGET);
}

/** The path from a folder to a file, written with / on Windows too, like the addresses it is compared with. */
const pathFrom = (folder: string, file: string) => relative(folder, file).split(sep).join('/');

/** A file or every file under a folder, as published addresses. */
function filesIn(path: string): string[] {
  const folder = fileAt(path);
  if (!statSync(folder).isDirectory()) return [path];
  return readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== '.DS_Store').map(f => pathFrom('.', join(path, pathFrom(folder, join(f.parentPath, f.name))))).sort();
}

/** Everything published besides the pages: its address, and either new text or the file in the repository to copy. */
function publishedFiles(): Map<string, { text: () => string } | { file: string }> {
  const out: ReturnType<typeof publishedFiles> = new Map();
  const copy = (files: string[]) => files.forEach(file => out.set(file, { file }));
  // Share image, icon and pictures are linked from elsewhere, so they keep their addresses and are not renamed by Astro.
  out.set(`${GOOGLE_FILE}.html`, { file: `site/${GOOGLE_FILE}.html` });
  copy(['site/share.png', 'site/favicon.svg', ...filesIn('site/compare').filter(f => f.endsWith('.jpg'))]);
  copy([...filesIn('fonts'), ...filesIn('vendor')].filter(f => !f.endsWith('README.md')));
  for (const id of entryIds('demo.html')) out.set(`entries/${id}/demo.html`, { text: () => demoPage(`entries/${id}`, readEntry(id).what, HOME) });
  copy(filesOfEffects());
  for (const { id, does } of EFFECTS) out.set(`scenes/${id}/demo.html`, { text: () => demoPage(`scenes/${id}`, does, EFFECT_HOME, tell(importedLater(id))) });
  for (const { id, does } of LOOKS) {
    copy(filesIn(`looks/${id}`).filter(f => !/\.(md|html)$/.test(f)));
    out.set(`looks/${id}/demo.html`, { text: () => lookPage(id, does) });
    for (const shape of ['wide', 'tall']) out.set(`looks/${id}/still-${shape}.webp`, { file: lookStill(id, shape) });
  }
  copy(filesIn('looks/lib'));
  for (const name of ['LICENSE', 'NOTICE', ...filesIn(LIBRARY + 'dist').filter(f => f.endsWith('.js')).map(f => f.slice(LIBRARY.length))]) out.set(LIBRARY_AT + name.replace(/^dist\//, ''), { file: LIBRARY + name });
  for (const [key, example] of Object.entries<Example>(EXAMPLES)) {
    for (const file of Object.values(example.sides).filter(side => !side.startsWith('/')).flatMap(filesIn).filter(f => !f.endsWith('.md'))) {
      out.set(file, file.endsWith('.html') ? { text: () => examplePage(file, key, example) } : { file });
    }
  }
  for (const [name, text] of Object.entries({ _headers: HEADERS, _redirects: REDIRECTS, 'robots.txt': ROBOTS, 'sitemap.xml': SITEMAP })) out.set(name, { text: () => text });
  return out;
}

/** Names the files that a page's scripts import, just before the first script. Without it the browser asks for them only when that script has arrived. */
function preloadImports(html: string, dist: string): string {
  const scripts = [...html.matchAll(/<script type="module" src="(\/_astro\/[^"]+)"/g)].map(m => m[1]);
  const imports = scripts.flatMap(src => [...readFileSync(join(dist, src), 'utf8').matchAll(/\bimport\s*(?:[\w$*{][^"'`();]*from\s*)?["']\.\/([^"']+)["']/g)].map(m => `/_astro/${m[1]}`));
  const links = [...new Set(imports)].map(address => `<link rel="modulepreload" href="${address}">\n`).join('');
  return html.replace('<script type="module" src="/_astro/', first => links + first);
}

/** Everything in the output that must not go online. */
export function problems(dist: string): string[] {
  const out: string[] = [], page = (name: string) => join(dist, name + '.html'), idsOf = (text: string) => new Set([...text.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const name of FULL_PAGES) {
    if (!existsSync(page(name))) out.push(`${name}.html is missing`);
    else if (readFileSync(page(name), 'utf8').split(COUNTER).length !== 2) out.push(`${name}.html does not have the visitor counter exactly once`);
  }
  for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name), name = pathFrom(dist, path), kind = extname(name), top = !name.includes('/');
    if (!entry.isFile() || !['.html', '.css', '.js', '.mjs', '.txt', '.xml'].includes(kind) || name.startsWith('vendor/')) continue;
    const text = readFileSync(path, 'utf8');
    for (const word of [/\[NEEDS:/, /DRAFT: needs legal review/, /\{\{[A-Z_]+\}\}/, /localhost/, /ponytail/, /\/Users\//, /\/private\/tmp/, /fonts\.(googleapis|gstatic)\.com/]) {
      if (word.test(text)) out.push(`${name} contains ${word.source}`);
    }
    // Our pages, scripts and demos. Not the examples: examplePage() switches their storage off.
    if ((top || /^(_astro|entries|scenes|looks)\//.test(name)) && /localStorage|sessionStorage|indexedDB|document\.cookie/.test(text)) out.push(`${name} stores something in the browser`);
    if (/(?:url\(|@import|\b(?:fetch|import)\s*\()\s*["'`]?(?:https?:)?\/\//.test(text)) out.push(`${name} loads something from another host`);
    if (kind !== '.html') continue;
    for (const [tag] of text.matchAll(/<(?:script|img|iframe|source|video|audio|link)\s[^>]*>/g)) {
      const address = tag.match(/\s(?:data-)?(?:src|href)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]*)/)?.[1];
      if (address && !tag.includes('rel="canonical"') && !(address === COUNTER_SRC && top)) out.push(`${name} loads ${address}`);
    }
    if (top) for (const [, slash, other, part] of text.matchAll(/\shref="(?:\.?(\/))?([a-z-]*)#([^"]+)"/g)) {   // a link to a place on one of our pages; #top is every page's own top
      const there = other ? page(other) : slash ? page('index') : path;
      if (part !== 'top' && existsSync(there) && !idsOf(readFileSync(there, 'utf8')).has(part)) out.push(`${name} links to a missing place ${other}#${part}`);
    }
    for (const [, ref] of text.matchAll(/(?:src|href)="([^"#]+)/g)) {
      if (/^[a-z]+:/.test(ref)) continue;
      const address = ref.split('?')[0], target = address.startsWith('/') ? join(dist, address) : join(dirname(path), address);
      if (!existsSync(target) && !existsSync(target.replace(/(\.[^./]*)?$/, '.html'))) out.push(`${name} links to missing ${ref}`);
    }
  }
  if (existsSync(page('index'))) {
    const home = idsOf(readFileSync(page('index'), 'utf8')), taken = movedIds(gallery()).filter(id => home.has(id));
    if (taken.length) out.push(`the home page uses ids that it sends on to the gallery: ${taken.join(', ')}`);
  }
  return out;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};

export default function publish(): AstroIntegration {
  return {
    name: 'publish',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((request, response, next) => {
          const address = decodeURIComponent((request.url ?? '/').split(/[?#]/)[0]).slice(1), files = publishedFiles();
          const name = address && [address, address + '.html', address + 'index.html'].find(n => files.has(n));
          if (!name) return next();
          const found = files.get(name)!;
          response.setHeader('content-type', TYPES[extname(name)] ?? 'application/octet-stream');
          response.setHeader('cache-control', 'no-cache');
          response.end('text' in found ? found.text() : readFileSync(fileAt(found.file)));
        });
      },
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        for (const [name, found] of publishedFiles()) {
          mkdirSync(dirname(join(dist, name)), { recursive: true });
          if ('text' in found) writeFileSync(join(dist, name), found.text()); else copyFileSync(fileAt(found.file), join(dist, name));
        }
        for (const name of FULL_PAGES) {
          const page = join(dist, name + '.html');
          if (existsSync(page)) writeFileSync(page, preloadImports(readFileSync(page, 'utf8'), dist).replace('</body>', () => COUNTER + '</body>'));
        }
        const bad = problems(dist);
        bad.forEach(problem => logger.error(`NOT READY: ${problem}`));
        if (bad.length) throw new Error(`${bad.length} problem${bad.length > 1 ? 's' : ''}: do not publish this build`);
        logger.info('nothing unfit to publish was found');
      },
    },
  };
}

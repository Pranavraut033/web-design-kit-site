const main = document.getElementById('main');
const toastBox = document.getElementById('toast');
const wait = ms => new Promise(done => setTimeout(done, ms));
const money = cents => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const cart = new Map(); // plant id -> quantity
let plants = null;      // null until the pretend server answers
let order = null;
let ordering = false;
let view = null;
let shopHash = '#/', shopY = 0, lastPlant = '';

const cartLines = () => [...cart].map(([id, qty]) => ({ plant: plants.find(p => p.id === id), qty }));
const tile = p => `<div class="tile ${p.light}">${plantArt(p.art, p.pot, p.leaves)}</div>`;
const amounts = (max, picked) => Array.from({ length: max }, (_, i) => `<option${i + 1 === picked ? ' selected' : ''}>${i + 1}</option>`).join('');

/* Views */
const card = p => `<li class="card">
  <a href="#/plant/${p.id}" id="plant-${p.id}">${tile(p)}<h3>${p.name}</h3></a>
  <p class="soft">${LIGHT[p.light][0]}, ${p.height} cm${p.pets ? ', safe for pets' : ''}</p>
  <div class="buy">${money(p.price)}${p.stock ? `<button data-add="${p.id}">Add to cart<span class="sr">: ${p.name}</span></button>` : '<span class="sold">Sold out</span>'}</div>
</li>`;

const chip = (name, value, text) => `<label class="chip"><input type="checkbox" name="${name}" value="${value}">${text} <span data-count></span></label>`;
const pick = (name, text, options, cls = '') => `<label class="pick ${cls}">${text}<select name="${name}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
const spotArt = { bright: ['cactus', '#e2673f'], half: ['monstera', '#ffffff'], shade: ['blades', '#e2673f'] };

const shopHTML = () => `<div class="intro"><h1 tabindex="-1">How much light have you got?</h1>
  <p>We sort houseplants by the spot they do well in. Pick the part of the room that sounds like yours.</p></div>
<form id="filters">
  <fieldset><legend class="sr">Light</legend><div class="room">${Object.entries(LIGHT).map(([id, [name, detail]]) => `
    <label class="spot ${id}">${plantArt(...spotArt[id])}
      <span class="spot-text"><input type="checkbox" name="light" value="${id}">
      <span><b>${name}</b><small class="detail">${detail}</small><small data-count></small></span></span>
    </label>`).join('')}</div></fieldset>
  <div class="tools">
    <div class="chips" role="group" aria-label="Height">${chip('size', 'small', 'Under 30 cm')}${chip('size', 'medium', '30 to 70 cm')}${chip('size', 'large', 'Over 70 cm')}</div>
    <div class="chips">${chip('pets', '1', 'Safe for pets')}${chip('easy', '1', 'Easy care')}</div>
    ${pick('max', 'Price', [['', 'Any price'], [20, 'Up to €20'], [40, 'Up to €40'], [60, 'Up to €60']])}
    ${pick('sort', 'Sort by', [['', 'Featured'], ['low', 'Price, low to high'], ['high', 'Price, high to low'], ['name', 'Name']], 'sort')}
  </div>
</form>
<div class="found"><h2 id="found" aria-live="polite"></h2><button class="text-button" id="clear" data-clear hidden>Clear filters</button></div>
<div id="results"></div>`;

function updateShop(params) {
  const form = document.getElementById('filters');
  for (const el of form.elements) {
    if (el.type === 'checkbox') {
      el.checked = params.getAll(el.name).includes(el.value);
      if (plants) {
        const only = new URLSearchParams(params);
        only.set(el.name, el.value);
        const n = plants.filter(p => matches(p, only)).length;
        el.closest('label').querySelector('[data-count]').textContent = el.name === 'light' ? count(n, 'plant') : n;
      }
    } else if (el.tagName === 'SELECT') {
      el.value = params.get(el.name) ?? '';
      if (el.selectedIndex < 0) el.value = '';
    }
  }
  const found = document.getElementById('found'), results = document.getElementById('results');
  document.getElementById('clear').hidden = ![...params.keys()].some(k => k !== 'sort');
  if (!plants) {
    found.textContent = 'Loading plants…';
    results.innerHTML = `<div class="grid" aria-hidden="true">${'<div class="tile blank"></div>'.repeat(8)}</div>`;
    return;
  }
  const list = plants.filter(p => matches(p, params)).sort(SORTS[params.get('sort')]);
  found.textContent = count(list.length, 'plant');
  results.innerHTML = list.length ? `<ul class="grid">${list.map(card).join('')}</ul>`
    : `<div class="empty"><h3>No plant fits all of that</h3><p>Try a second light level or a higher price, or start again.</p><button data-clear>Clear filters</button></div>`;
}

const plantHTML = p => `<a class="back" href="${shopHash.replace(/["<>&]/g, encodeURIComponent)}">Back to plants</a>
<div class="product">${tile(p)}<div>
  <h1 tabindex="-1">${p.name}</h1>
  <p class="latin soft">${p.latin}</p>
  <p class="price">${money(p.price)}</p>
  <p class="about">${p.about}</p>
  ${p.stock ? `<div class="add"><label class="pick">Quantity<select id="amount">${amounts(p.stock)}</select></label>
    <button class="main-button" data-add="${p.id}">Add to cart</button></div>
    <p class="stock soft">${p.stock < 4 ? `Only ${p.stock} left` : 'In stock'}</p>`
  : '<p class="stock"><strong>Sold out.</strong> Plants that like the same light are below.</p>'}
  <dl class="facts">
    <div><dt>Light</dt><dd><span class="swatch ${p.light}"></span>${LIGHT[p.light][0]}. ${LIGHT[p.light][1]}.</dd></div>
    <div><dt>Water</dt><dd>${p.water}.</dd></div>
    <div><dt>Height</dt><dd>About ${p.height} cm, pot included</dd></div>
    <div><dt>Pets</dt><dd>${p.pets ? 'Safe around cats and dogs' : 'Keep out of reach of cats and dogs'}</dd></div>
    <div><dt>Care</dt><dd>${p.easy ? 'Easy, fine for a first plant' : 'Needs regular attention'}</dd></div>
  </dl></div></div>
<section class="more"><h2>Also suited to ${LIGHT[p.light][0].toLowerCase()}${p.light === 'bright' ? ' light' : ''}</h2>
  <ul class="grid">${plants.filter(o => o.light === p.light && o !== p && o.stock).slice(0, 4).map(card).join('')}</ul></section>`;

const sumsHTML = ({ subtotal, delivery, total }) => `<dl>
  <div><dt>Plants</dt><dd>${money(subtotal)}</dd></div>
  <div><dt>Delivery</dt><dd>${delivery ? money(delivery) : 'Free'}</dd></div>
  <div class="total"><dt>Total</dt><dd>${money(total)}</dd></div></dl>`;

function cartHTML() {
  const lines = cartLines();
  if (!lines.length) return `<div class="page"><h1 tabindex="-1">Your cart is empty</h1><p class="about">Plants you add will show up here.</p><p class="add"><a class="button main-button" href="${shopHash.replace(/["<>&]/g, encodeURIComponent)}">Browse plants</a></p></div>`;
  const sums = totals(lines), off = ordering ? ' disabled' : '';
  return `<div class="page"><h1 tabindex="-1">Your cart</h1><div class="cart">
  <ul class="lines">${lines.map(({ plant: p, qty }) => `<li>${tile(p)}
    <div><h2><a href="#/plant/${p.id}">${p.name}</a></h2><p class="soft">${money(p.price)} each</p></div>
    <strong>${money(p.price * qty)}</strong>
    <div class="line-tools"><label>Quantity <select id="qty-${p.id}" data-qty="${p.id}"${off}>${amounts(p.stock, qty)}</select></label>
    <button class="text-button" data-remove="${p.id}"${off}>Remove<span class="sr"> ${p.name}</span></button></div></li>`).join('')}</ul>
  <section class="sums" aria-label="Order total"><h2>Total</h2>${sumsHTML(sums)}
    <button class="main-button" id="order" data-order aria-disabled="${ordering}">${ordering ? 'Placing order…' : 'Place order'}</button>
    <p>${sums.delivery ? `Add ${money(FREE_DELIVERY_FROM - sums.subtotal)} more for free delivery. ` : ''}This is a demo: no payment is taken.</p>
  </section></div></div>`;
}

const orderHTML = () => `<div class="page"><h1 tabindex="-1">Order ${order.number} is placed</h1>
<p class="about">This is a demo shop, so nothing was charged and no plants are on their way.</p>
<div class="sums receipt"><h2>What you ordered</h2><dl>${order.lines.map(l => `<div><dt>${l.qty} × ${l.plant.name}</dt><dd>${money(l.plant.price * l.qty)}</dd></div>`).join('')}</dl>${sumsHTML(order.sums)}</div>
<a class="button main-button" href="#/">Back to the shop</a></div>`;

const missingHTML = '<div class="page"><h1 tabindex="-1">We can’t find that page</h1><p class="about">The link may be old or mistyped.</p><p class="add"><a class="button main-button" href="#/">See all plants</a></p></div>';

/* Routing: #/, #/plant/<id>, #/cart, #/order. Filters live in the hash so they can be shared. */
function render() {
  const [path, query] = location.hash.slice(1).split('?');
  const [, page = '', id = ''] = path.split('/');
  const key = `${page}/${id}`, changed = key !== view, first = view === null;
  if (changed && view === '/') shopY = scrollY;
  view = key;

  if (!page) {
    shopHash = location.hash || '#/';
    if (changed) main.innerHTML = shopHTML();
    updateShop(new URLSearchParams(query));
  } else if (!plants) {
    main.innerHTML = '<p class="page" role="status">Loading…</p>';
  } else {
    const plant = page === 'plant' && plants.find(p => p.id === id);
    if (plant) lastPlant = plant.id;
    main.innerHTML = plant ? plantHTML(plant) : page === 'cart' ? cartHTML() : page === 'order' && order ? orderHTML() : missingHTML;
  }
  const heading = main.querySelector('h1');
  document.title = page && heading ? `${heading.textContent} | Halfshade` : 'Halfshade houseplants';
  if (!changed || first) return;
  scrollTo(0, page ? 0 : shopY);
  const cameFrom = !page && shopY && document.getElementById(`plant-${lastPlant}`);
  (cameFrom || heading)?.focus({ preventScroll: true });
}

function redrawCart() {
  if (view !== 'cart/') return;
  const id = document.activeElement.id;
  render();
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
}

function showCount() {
  const n = [...cart.values()].reduce((a, b) => a + b, 0);
  const badge = document.getElementById('cart-count');
  badge.textContent = n;
  badge.classList.toggle('filled', n > 0);
  badge.parentElement.setAttribute('aria-label', `Cart ${count(n, 'item')}`);
}

function cartChanged() {
  showCount();
  redrawCart();
}

let toastTimer;
function toast(html) {
  toastBox.innerHTML = `<div>${html}</div>`;
  clearInterval(toastTimer);
  // Stay up while someone is pointing at it or has focus in it.
  toastTimer = setInterval(() => {
    if (toastBox.querySelector(':hover, :focus')) return;
    clearInterval(toastTimer);
    toastBox.innerHTML = '';
  }, 7000);
}

/* Cart actions */
async function add(button) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  const plant = plants.find(p => p.id === button.dataset.add);
  const qty = Number(button.closest('.product')?.querySelector('#amount').value ?? 1);
  const label = button.innerHTML;
  button.setAttribute('aria-disabled', 'true');
  button.textContent = 'Adding…';
  await wait(400);
  button.removeAttribute('aria-disabled');
  button.innerHTML = label;

  const have = cart.get(plant.id) ?? 0;
  if (have + qty > plant.stock) {
    toast(`<span>We have ${plant.stock} of these${have ? ` and ${have === plant.stock ? 'all of them are' : `${have} ${have === 1 ? 'is' : 'are'}`} already in your cart` : ''}.</span><a href="#/cart">View cart</a>`);
    return;
  }
  cart.set(plant.id, have + qty);
  cartChanged();
  toast(`<span>${qty > 1 ? `${qty} × ` : ''}${plant.name} added.</span><a href="#/cart">View cart</a>`);
}

function remove(id) {
  const qty = cart.get(id);
  cart.delete(id);
  cartChanged();
  toast(`<span>${plants.find(p => p.id === id).name} removed.</span><button class="text-button" data-undo="${id}" data-amount="${qty}">Undo</button>`);
  toastBox.querySelector('button').focus();
}

function undo({ undo: id, amount }) {
  cart.set(id, Number(amount));
  toastBox.innerHTML = '';
  cartChanged();
  document.getElementById(`qty-${id}`)?.focus();
}

async function placeOrder() {
  const lines = cartLines(), sums = totals(lines);
  ordering = true;
  toastBox.innerHTML = '';
  redrawCart();
  await wait(1100);
  ordering = false;
  for (const { plant, qty } of lines) {
    plant.stock -= qty;
    cart.delete(plant.id);
  }
  order = { number: 1042 + (order ? order.number - 1041 : 0), lines, sums };
  showCount();
  location.hash = '#/order';
}

document.addEventListener('click', e => {
  if (e.target.closest('.brand')) { shopY = 0; scrollTo(0, 0); }
  if (e.target.closest('#toast a')) toastBox.innerHTML = '';
  const button = e.target.closest('button');
  if (!button || ordering) return;
  const d = button.dataset;
  if (d.add) add(button);
  else if (d.remove) remove(d.remove);
  else if (d.undo) undo(d);
  else if ('order' in d) placeOrder();
  else if ('clear' in d) {
    location.replace('#/');
    document.querySelector('#filters input').focus({ preventScroll: true });
  }
});

main.addEventListener('change', e => {
  const { qty } = e.target.dataset;
  if (qty) {
    cart.set(qty, Number(e.target.value));
    cartChanged();
  } else if (e.target.form?.id === 'filters') {
    const query = new URLSearchParams([...new FormData(e.target.form)].filter(([, value]) => value)).toString();
    location.replace(query ? `#/?${query}` : '#/');
  }
});
main.addEventListener('submit', e => e.preventDefault());

history.scrollRestoration = 'manual';
addEventListener('hashchange', render);
render();
// Stands in for a catalogue request.
wait(700).then(() => { plants = PLANTS; render(); });

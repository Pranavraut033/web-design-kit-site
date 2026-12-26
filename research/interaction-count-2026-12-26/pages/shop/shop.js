// Made-up catalogue and the shop rules. Prices are in cents.
const PLANTS = [
  { id: 'monstera', name: 'Swiss cheese plant', latin: 'Monstera deliciosa', price: 4200, light: 'half', height: 75, pets: false, easy: true, stock: 8, art: 'monstera', pot: '#e2673f', water: 'When the top 5 cm of soil is dry, about once a week', about: 'New leaves come in whole and split as the plant matures. Give it a pole and it climbs; without one it sprawls sideways.' },
  { id: 'snake-plant', name: 'Snake plant', latin: 'Dracaena trifasciata', price: 2400, light: 'shade', height: 55, pets: false, easy: true, stock: 12, art: 'blades', pot: '#f3efe6', water: 'Every three to four weeks, less in winter', about: 'Stiff, upright leaves with a yellow edge. It takes up very little floor and forgives a missed month of watering.' },
  { id: 'aloe', name: 'Aloe vera', latin: 'Aloe vera', price: 1400, light: 'bright', height: 25, pets: false, easy: true, stock: 10, art: 'rosette', pot: '#ffffff', water: 'Every three weeks, once the soil is fully dry', about: 'Thick leaves that store their own water. Keep it on the sill and turn the pot now and then so it grows straight.' },
  { id: 'calathea', name: 'Peacock plant', latin: 'Goeppertia makoyana', price: 2800, light: 'half', height: 40, pets: true, easy: false, stock: 2, art: 'striped', pot: '#264257', water: 'Little and often with rainwater, keeping the soil damp', about: 'Leaves fold up in the evening and open again in the morning. It dislikes dry air, so a bathroom with a window suits it.' },
  { id: 'cactus', name: 'Blue column cactus', latin: 'Pilosocereus pachycladus', price: 1900, light: 'bright', height: 28, pets: false, easy: true, stock: 7, art: 'cactus', pot: '#e2673f', water: 'Monthly in summer, hardly at all in winter', about: 'Blue-green ribs and short golden spines. The more sun it gets, the bluer it turns.' },
  { id: 'kentia', name: 'Kentia palm', latin: 'Howea forsteriana', price: 7900, light: 'shade', height: 120, pets: true, easy: true, stock: 4, art: 'palm', pot: '#ffd64f', water: 'Weekly in summer, every two weeks in winter', about: 'A slow, tall palm that copes with a dim hallway. It adds one or two fronds a year, so buy it near the height you want.' },
  { id: 'pilea', name: 'Chinese money plant', latin: 'Pilea peperomioides', price: 1600, light: 'half', height: 22, pets: true, easy: true, stock: 11, art: 'coins', pot: '#ffffff', water: 'Weekly, when the leaves start to droop', about: 'Round leaves on thin stalks. It sends up small offshoots around the base that you can pot up and give away.' },
  { id: 'fiddle-leaf', name: 'Fiddle-leaf fig', latin: 'Ficus lyrata', price: 6800, light: 'bright', height: 110, pets: false, easy: false, stock: 0, art: 'tree', pot: '#264257', water: 'Weekly, when the top 5 cm of soil is dry', about: 'Big, veined leaves on a woody trunk. Find it a bright place and leave it there: it drops leaves when it is moved.' },
  { id: 'pothos', name: 'Golden pothos', latin: 'Epipremnum aureum', price: 1500, light: 'shade', height: 35, pets: false, easy: true, stock: 9, art: 'hearts', pot: '#e2673f', water: 'Every one to two weeks', about: 'Trails from a shelf or a hook and grows quickly. Cut a stem below a leaf, stand it in water and you have a second plant.' },
  { id: 'fern', name: 'Boston fern', latin: 'Nephrolepis exaltata', price: 2200, light: 'half', height: 45, pets: true, easy: false, stock: 6, art: 'fern', pot: '#e2673f', water: 'Twice a week, never letting it dry out', about: 'A wide mop of arching fronds. It wants damp soil and damp air, and goes brown at the tips when it gets neither.' },
  { id: 'string-of-pearls', name: 'String of pearls', latin: 'Curio rowleyanus', price: 1800, light: 'bright', height: 30, pets: false, easy: false, stock: 5, art: 'pearls', pot: '#264257', water: 'Every two to three weeks, sparingly', about: 'Strands of round leaves that hang well past the pot. Too much water is the usual way to lose one.' },
  { id: 'zz', name: 'ZZ plant', latin: 'Zamioculcas zamiifolia', price: 2900, light: 'shade', height: 60, pets: false, easy: true, stock: 9, art: 'wands', pot: '#f3efe6', water: 'Once a month', about: 'Glossy leaves on thick stems, with water stored in the roots. A good first plant for a room you forget about.' },
  { id: 'peace-lily', name: 'Peace lily', latin: 'Spathiphyllum wallisii', price: 2100, light: 'half', height: 50, pets: false, easy: true, stock: 8, art: 'lily', pot: '#264257', water: 'Weekly; it sags when thirsty and recovers in hours', about: 'White flowers in spring and often again in autumn. It tells you plainly when it needs a drink.' },
  { id: 'hoya', name: 'Wax plant', latin: 'Hoya carnosa', price: 2600, light: 'bright', height: 32, pets: true, easy: true, stock: 6, art: 'hearts', leaves: ['#2f8a53', '#1f6e42'], pot: '#ffffff', water: 'Every two weeks, once the soil is dry', about: 'Waxy trailing leaves and, with enough sun, clusters of scented pink flowers. Leave the old flower stalks on: it reuses them.' },
  { id: 'spider-plant', name: 'Spider plant', latin: 'Chlorophytum comosum', price: 1200, light: 'half', height: 28, pets: true, easy: true, stock: 12, art: 'arching', pot: '#e2673f', water: 'Weekly in summer, every two weeks in winter', about: 'Striped leaves that arch over the pot. A healthy one throws out long stalks with baby plants on the ends.' },
  { id: 'cast-iron', name: 'Cast-iron plant', latin: 'Aspidistra elatior', price: 3600, light: 'shade', height: 65, pets: true, easy: true, stock: 5, art: 'broad', pot: '#e2673f', water: 'Every two weeks', about: 'Named for what it puts up with: draughts, dim corners and long gaps between watering. It grows slowly and lasts decades.' }
];

const LIGHT = {
  bright: ['Bright', 'Within a metre of a sunny window'],
  half: ['Half shade', 'A step or two back from the window'],
  shade: ['Shade', 'Across the room, or facing north']
};
const FREE_DELIVERY_FROM = 6000, DELIVERY = 590;

const sizeOf = p => p.height < 30 ? 'small' : p.height <= 70 ? 'medium' : 'large';

function matches(p, params) {
  const any = (name, value) => !params.has(name) || params.getAll(name).includes(value);
  return any('light', p.light) && any('size', sizeOf(p))
    && (!params.has('pets') || p.pets) && (!params.has('easy') || p.easy)
    && !(params.has('max') && p.price > params.get('max') * 100);
}

const SORTS = {
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name)
};

function totals(lines) {
  const subtotal = lines.reduce((sum, l) => sum + l.plant.price * l.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY;
  return { subtotal, delivery, total: subtotal + delivery };
}

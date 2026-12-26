// Made-up data. `at` is minutes before the page was loaded.
const ME = 'Ines Falk';
const TEAM = [ME, 'Callum Storr', 'Devi Anand', 'Tomasz Reed'];

const HOUR = 60, DAY = 24 * HOUR;

const SEED = [
  {
    id: 4127, name: 'Greta Vold', email: 'greta.vold@example.com', open: true, assignee: '', unread: true,
    subject: 'Pole snapped on the second night',
    messages: [
      { from: 'Greta Vold', at: 14, text: 'Hello,\n\nThe long pole on my Corrie 2 split at the third joint last night. It was windy but nothing unusual, maybe 40 km/h. I taped it with a tent peg as a splint and it is holding for now.\n\nWe have four more nights out. Can you send a new pole to a campsite, or is there a shop near Fort William that carries them?' },
    ],
  },
  {
    id: 4126, name: 'Hamish Orr', email: 'hamish.orr@example.com', open: true, assignee: ME, unread: true,
    subject: 'Refund for order 88213',
    messages: [
      { from: 'Hamish Orr', at: 3 * DAY + 95, text: 'I sent the Bothy 4 back on Monday because it was too big for our pitch. When will I see the money?' },
      { from: ME, at: 3 * DAY + 20, text: 'Hi Hamish,\n\nThe parcel is on its way to our warehouse. Once it is checked in I will start the refund, and your bank usually takes three to five working days after that.\n\nInes' },
      { from: 'Hamish Orr', at: 1 * DAY + 190, text: 'Tracking says you signed for it yesterday morning. Has it been checked yet?' },
      { from: ME, at: 1 * DAY + 130, text: 'It has. Everything was in the bag, so I started the refund of £412.00 to the card you paid with.\n\nInes' },
      { from: 'Hamish Orr', at: 38, text: 'Thanks. I can see £398.00 pending, not £412.00. Is the difference the return postage? I thought returns were free within 30 days.' },
    ],
  },
  {
    id: 4124, name: 'Lucía Ferrer', email: 'lucia.ferrer@example.com', open: true, assignee: 'Devi Anand', unread: false,
    subject: 'Can I wash the inner tent in a machine?',
    messages: [
      { from: 'Lucía Ferrer', at: 5 * HOUR, text: 'My dog was sick in the tent. Sorry for the detail. Can the inner go in the washing machine on a cold cycle?' },
      { from: 'Devi Anand', at: 2 * HOUR + 10, text: 'Hi Lucía,\n\nNo need to be sorry, it happens a lot. Please keep it out of the machine: the drum stretches the mesh and strips the coating from the floor.\n\nLukewarm water, a soft sponge and a little unscented soap will do it. Let it dry fully before you pack it.\n\nDevi' },
    ],
  },
  {
    id: 4123, name: 'Ben Adeyemi', email: 'ben.adeyemi@example.com', open: true, assignee: '', unread: true,
    subject: 'Parcel marked delivered but nothing here',
    messages: [
      { from: 'Ben Adeyemi', at: 4 * HOUR, text: 'The courier says order 88340 was left "in a safe place" at 11:20. I was home all day, there is no card, and none of the neighbours have it.' },
      { from: 'Ben Adeyemi', at: 3 * HOUR + 12, text: 'Here is the tracking page: https://tracking.example.com/parcels/GB/88340/7f3c2a91d5e84b06a1c9/delivery-confirmation?view=history\n\nThe photo shows a green door. Mine is red.' },
    ],
  },
  {
    id: 4121, name: 'Yuki Tanabe', email: 'yuki.tanabe@example.com', open: true, assignee: ME, unread: false,
    subject: 'Change delivery address before it ships',
    messages: [
      { from: 'Yuki Tanabe', at: 7 * HOUR, text: 'I have moved since my last order and the old address was filled in without me noticing. Order 88352. Is it too late to change it?' },
      { from: ME, at: 6 * HOUR + 25, text: 'Hi Yuki,\n\nYou caught it in time. It has not left the warehouse and I have put it on hold. Please send me the new address and I will update it and release the order.\n\nInes' },
    ],
  },
  {
    id: 4118, name: 'Oksana Bilyk', email: 'oksana.bilyk@example.com', open: true, assignee: 'Tomasz Reed', unread: false,
    subject: 'Zip on the porch door separates behind the slider, only when the door is pulled tight',
    messages: [
      { from: 'Oksana Bilyk', at: 1 * DAY + 5 * HOUR, text: 'The zip closes, but if the porch is pitched tight it opens again behind the slider. The tent is about two years old.' },
      { from: 'Tomasz Reed', at: 1 * DAY + 3 * HOUR, text: 'Hi Oksana,\n\nThat is nearly always a worn slider and not the teeth. I can post you a new one for free. It takes about ten minutes to swap with a pair of pliers.\n\nWhich colour is your flysheet?\n\nTomasz' },
      { from: 'Oksana Bilyk', at: 1 * DAY + 40, text: 'The green one. Pliers I have, patience we will see.' },
      { from: 'Tomasz Reed', at: 21 * HOUR, text: 'Slider is in today\'s post, with a printed guide. Write back if it fights you.\n\nTomasz' },
    ],
  },
  {
    id: 4115, name: 'Raj Menon', email: 'raj.menon@example.com', open: true, assignee: '', unread: false,
    subject: 'Twelve tents for a scout group',
    messages: [
      { from: 'Raj Menon', at: 1 * DAY + 2 * HOUR, text: 'We run a scout group in Leeds and need twelve Bothy 4 tents by the middle of April. Do you offer a group price, and can you invoice a charity?' },
    ],
  },
  {
    id: 4109, name: 'Elodie Marchand', email: 'elodie.marchand@example.com', open: true, assignee: 'Callum Storr', unread: false,
    subject: 'Footprint does not fit Corrie 2',
    messages: [
      { from: 'Elodie Marchand', at: 2 * DAY + 4 * HOUR, text: 'The footprint I bought sticks out about 10 cm at the foot end, so it will collect rain. Did I get the wrong one?' },
      { from: 'Callum Storr', at: 2 * DAY + 1 * HOUR, text: 'Hi Elodie,\n\nIt sounds like you have the Corrie 3 footprint. Could you check the small label near the corner loop? It should say C2 or C3.\n\nCallum' },
    ],
  },
  {
    id: 4102, name: 'Piotr Nowicki', email: 'piotr.nowicki@example.com', open: false, assignee: ME, unread: false,
    subject: 'Spare pegs',
    messages: [
      { from: 'Piotr Nowicki', at: 4 * DAY, text: 'Do you sell the red pegs on their own? I left six in a field.' },
      { from: ME, at: 4 * DAY - 50, text: 'Hi Piotr,\n\nWe do, in packs of eight. Search for "Y-peg" in the shop. They fit every tent we make.\n\nInes' },
      { from: 'Piotr Nowicki', at: 4 * DAY - 70, text: 'Ordered. Thank you!' },
      { event: `${ME} closed this ticket`, at: 4 * DAY - 75 },
    ],
  },
  {
    id: 4096, name: 'Marguerite Dube', email: 'marguerite.dube@example.com', open: false, assignee: 'Devi Anand', unread: false,
    subject: 'Invoice with VAT number',
    messages: [
      { from: 'Marguerite Dube', at: 6 * DAY, text: 'Please could I have an invoice for order 87990 that shows your VAT number? My accountant is asking.' },
      { from: 'Devi Anand', at: 6 * DAY - 90, text: 'Hi Marguerite,\n\nIt is in your account now, under Orders, then 87990, then Download invoice.\n\nDevi' },
      { event: 'Devi Anand closed this ticket', at: 5 * DAY },
    ],
  },
];

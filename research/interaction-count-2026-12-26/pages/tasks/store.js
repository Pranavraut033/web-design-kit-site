// Stands in for a server: data lives in memory and every call takes a moment.
const COLUMNS = [
  { id: "todo", name: "To do" },
  { id: "doing", name: "In progress" },
  { id: "waiting", name: "Waiting" },
  { id: "done", name: "Done" },
];

let cards = [
  { id: "1", column: "todo", title: "Book the van for the set move", notes: "Long wheelbase. Collect Saturday 6 March at 9 am from the Quarry Lane workshop." },
  { id: "2", column: "todo", title: "Order haze fluid for the storm", notes: "Ask the hall first. The smoke detectors above row F have to be isolated." },
  { id: "3", column: "todo", title: "Find cover for Trinculo at the Thursday preview", notes: "Owen is on a late shift until 8 pm." },
  { id: "4", column: "todo", title: "Print cue sheets for the lighting and sound desks", notes: "" },
  { id: "5", column: "doing", title: "Paint the ship's deck flats", notes: "Base coat is dry on four of six. Grain goes on Wednesday." },
  { id: "6", column: "doing", title: "Record thunder on the scrapyard sheet metal, then cut a version short enough to sit under Miranda's first line", notes: "Priya has the good microphone." },
  { id: "7", column: "doing", title: "Fit Ariel's harness", notes: "Second fitting is Tuesday at 7 pm. The rigger must be in the room." },
  { id: "8", column: "waiting", title: "Permission to use the harp recording", notes: "Emailed the composer on Monday. Ring her if there is no answer by Friday." },
  { id: "9", column: "done", title: "Agree the rehearsal schedule", notes: "" },
  { id: "10", column: "done", title: "Hire eight radio mics", notes: "Two spares included. Return by Monday 22 March." },
];
let nextId = 11;

const wait = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms));

const store = {
  async list() {
    await wait(700);
    return cards.map((card) => ({ ...card }));
  },
  async add(fields) {
    await wait();
    const card = { ...fields, id: String(nextId++) };
    cards.push(card);
    return { ...card };
  },
  // A card that changes column goes to the end of its new one.
  async update(id, fields) {
    await wait();
    const old = cards.find((card) => card.id === id);
    if (!old) throw new Error(`No card with id ${id}`);
    const card = { ...old, ...fields };
    if (card.column === old.column) cards[cards.indexOf(old)] = card;
    else cards = [...cards.filter((other) => other !== old), card];
    return { ...card };
  },
  async remove(id) {
    await wait();
    cards = cards.filter((card) => card.id !== id);
  },
};

if (typeof module !== "undefined") module.exports = { COLUMNS, store };

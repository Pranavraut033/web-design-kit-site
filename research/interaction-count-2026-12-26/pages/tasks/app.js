const $ = (selector, root = document) => root.querySelector(selector);

const board = $("#board");
const cardDialog = $("#card-dialog");
const cardForm = $("#card-form");
const titleInput = $("#title");
const deleteDialog = $("#delete-dialog");

const columns = {}; // column id -> its <section>
let dragged = null; // the item being dragged: { card, el }
let editing = null; // the item in the form, or null when adding
let deleting = null;

const say = (message) => { $("#status").textContent = message; };
const columnName = (id) => COLUMNS.find((column) => column.id === id).name;

/* Board */

for (const { id, name } of COLUMNS) {
  const el = $("#column-template").content.firstElementChild.cloneNode(true);
  el.dataset.column = id;
  $("h2", el).textContent = name;
  $("h2", el).id = `column-${id}`;
  el.setAttribute("aria-labelledby", `column-${id}`);
  $(".add", el).setAttribute("aria-label", `Add card to ${name}`);
  $(".add", el).addEventListener("click", () => openForm(null, id));

  el.addEventListener("dragover", (event) => {
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    el.classList.toggle("target", dragged.card.column !== id);
  });
  el.addEventListener("dragleave", (event) => {
    if (!el.contains(event.relatedTarget)) el.classList.remove("target");
  });
  el.addEventListener("drop", (event) => {
    if (!dragged) return;
    event.preventDefault();
    el.classList.remove("target");
    if (dragged.card.column !== id) move(dragged, id);
  });

  columns[id] = el;
  board.append(el);
  $("#column").append(new Option(name, id));
}

function updateCounts() {
  for (const el of Object.values(columns)) {
    const count = $(".list", el).children.length;
    $(".count", el).textContent = count;
    $(".count", el).setAttribute("aria-label", count === 1 ? "1 card" : `${count} cards`);
  }
}

function createItem(card) {
  const el = $("#card-template").content.firstElementChild.cloneNode(true);
  const item = { card, el };
  const step = (offset) => {
    const [same, other] = offset < 0 ? [".left", ".right"] : [".right", ".left"];
    move(item, COLUMNS[COLUMNS.findIndex((column) => column.id === item.card.column) + offset].id);
    // Moving the element drops focus, and the button is off once the card reaches the edge.
    $($(same, el).disabled ? other : same, el).focus();
  };
  $(".left", el).addEventListener("click", () => step(-1));
  $(".right", el).addEventListener("click", () => step(1));
  $(".edit", el).addEventListener("click", () => openForm(item, item.card.column));
  $(".delete", el).addEventListener("click", () => openDelete(item));
  el.addEventListener("dragstart", (event) => {
    dragged = item;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.card.title);
    el.classList.add("dragging");
  });
  el.addEventListener("dragend", () => {
    dragged = null;
    el.classList.remove("dragging");
    $(".target")?.classList.remove("target");
  });
  showItem(item);
  return item;
}

// Writes the card's current values into its element, and puts it in its column.
function showItem({ card, el }) {
  $("h3", el).textContent = card.title;
  $(".notes", el).textContent = card.notes;
  $(".notes", el).hidden = !card.notes;
  $(".edit", el).setAttribute("aria-label", `Edit ${card.title}`);
  $(".delete", el).setAttribute("aria-label", `Delete ${card.title}`);

  const index = COLUMNS.findIndex((column) => column.id === card.column);
  for (const [selector, target] of [[".left", COLUMNS[index - 1]], [".right", COLUMNS[index + 1]]]) {
    const button = $(selector, el);
    const label = target ? `Move to ${target.name}` : "No column on this side";
    button.disabled = !target;
    button.title = label;
    button.setAttribute("aria-label", target ? `${label}: ${card.title}` : label);
  }

  const list = $(".list", columns[card.column]);
  if (el.parentElement !== list) list.append(el);
  updateCounts();
}

// The card moves on screen at once; the save follows.
async function move(item, columnId) {
  item.card = { ...item.card, column: columnId };
  showItem(item);
  item.el.classList.add("arrived");
  item.el.scrollIntoView({ block: "nearest", inline: "nearest" });
  say("Saving…");
  await store.update(item.card.id, { column: columnId });
  say(`Moved to ${columnName(columnId)}`);
}

/* Dialogs */

for (const dialog of [cardDialog, deleteDialog]) {
  $("[data-close]", dialog).addEventListener("click", () => dialog.close());
  // Escape must not close a dialog that is still saving.
  dialog.addEventListener("cancel", (event) => {
    if ($("fieldset", dialog).disabled) event.preventDefault();
  });
}

// Locks the dialog until the save is finished.
async function saveIn(dialog, button, busyLabel, promise) {
  const label = button.textContent;
  $("fieldset", dialog).disabled = true;
  button.textContent = busyLabel;
  try {
    return await promise;
  } finally {
    $("fieldset", dialog).disabled = false;
    button.textContent = label;
  }
}

function showTitleError(show) {
  $("#title-error").hidden = !show;
  titleInput.setAttribute("aria-invalid", show);
}

function openForm(item, columnId) {
  editing = item;
  $("#card-heading").textContent = item ? "Edit card" : "Add a card";
  $("#card-save").textContent = item ? "Save changes" : "Add card";
  titleInput.value = item?.card.title ?? "";
  $("#notes").value = item?.card.notes ?? "";
  $("#column").value = columnId;
  showTitleError(false);
  cardDialog.showModal();
}

titleInput.addEventListener("input", () => showTitleError(false));

cardForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = {
    title: titleInput.value.trim(),
    notes: $("#notes").value.trim(),
    column: $("#column").value,
  };
  if (!fields.title) {
    showTitleError(true);
    titleInput.focus();
    return;
  }

  const item = editing;
  const request = item ? store.update(item.card.id, fields) : store.add(fields);
  const card = await saveIn(cardDialog, $("#card-save"), "Saving…", request);
  if (item) {
    const moved = card.column !== item.card.column;
    item.card = card;
    showItem(item);
    if (moved) item.el.classList.add("arrived");
    cardDialog.close();
    $(".edit", item.el).focus();
    item.el.scrollIntoView({ block: "nearest", inline: "nearest" });
    say(moved ? `Saved and moved to ${columnName(card.column)}` : "Changes saved");
  } else {
    const { el } = createItem(card);
    el.classList.add("arrived");
    cardDialog.close();
    el.focus();
    say(`Added to ${columnName(card.column)}`);
  }
});

function openDelete(item) {
  deleting = item;
  $("#delete-text").textContent = `“${item.card.title}” will be removed for good.`;
  deleteDialog.showModal();
}

$("#delete-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { card, el } = deleting;
  await saveIn(deleteDialog, $("#delete-confirm"), "Deleting…", store.remove(card.id));
  const next = el.nextElementSibling ?? el.previousElementSibling ?? $(".add", columns[card.column]);
  el.remove();
  updateCounts();
  deleteDialog.close();
  next.focus();
  say("Card deleted");
});

/* Start */

say("Loading cards…");
store.list().then((cards) => {
  for (const el of Object.values(columns)) {
    $(".list", el).replaceChildren();
    $(".add", el).disabled = false;
  }
  cards.forEach(createItem);
  updateCounts();
  board.setAttribute("aria-busy", "false");
  say("");
});

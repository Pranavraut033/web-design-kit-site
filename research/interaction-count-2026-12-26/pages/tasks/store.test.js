// Run with: node store.test.js
const assert = require("node:assert");
const { store } = require("./store.js");

(async () => {
  const ids = async (column) => (await store.list()).filter((c) => c.column === column).map((c) => c.id);

  const added = await store.add({ title: "Test", notes: "", column: "waiting" });
  assert.deepEqual(await ids("waiting"), ["8", added.id]);

  await store.update("1", { column: "waiting" });
  assert.deepEqual(await ids("waiting"), ["8", added.id, "1"], "a moved card goes to the end");
  assert.deepEqual(await ids("todo"), ["2", "3", "4"]);

  await store.update("2", { title: "Renamed", column: "todo" });
  assert.deepEqual(await ids("todo"), ["2", "3", "4"], "an edit in place keeps the order");
  assert.equal((await store.list()).find((c) => c.id === "2").title, "Renamed");

  await store.remove(added.id);
  assert.deepEqual(await ids("waiting"), ["8", "1"]);
  await assert.rejects(store.update(added.id, { title: "x" }));

  (await store.list())[0].title = "changed outside";
  assert.notEqual((await store.list())[0].title, "changed outside", "list returns copies");
  console.log("ok");
})();

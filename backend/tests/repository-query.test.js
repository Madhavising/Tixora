
const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../src/config/database");
const eventsPath = require.resolve("../src/repositories/events.repository");
const venuesPath = require.resolve("../src/repositories/venues.repository");

let nextRows = [];
const calls = [];
const fakePool = {
  async query(sql, values) {
    calls.push({ sql, values });
    return { rows: nextRows };
  }
};

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: fakePool
};
const eventsRepository = require(eventsPath);
const venuesRepository = require(venuesPath);

test("public event repository binds filters as SQL parameters and paginates with an extra row", async () => {
  calls.length = 0;
  nextRows = [
    { id: "10", title: "Indie Night" },
    { id: "9", title: "Indie Live" },
    { id: "8", title: "Indie Fest" }
  ];

  const result = await eventsRepository.findPublishedEvents({
    limit: 2,
    cursor: null,
    search: "Indie",
    category: "Music",
    city: "Noida",
    dateFrom: "2027-01-01T00:00:00Z",
    dateTo: "2027-12-31T23:59:59Z",
    sortBy: "starts_at",
    sortOrder: "asc"
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /ILIKE/);
  assert.match(calls[0].sql, /LOWER\(e\.category\)/);
  assert.deepEqual(calls[0].values, [
    null, "Indie", "Music", "Noida",
    "2027-01-01T00:00:00Z", "2027-12-31T23:59:59Z", 3
  ]);
  assert.equal(result.events.length, 2);
  assert.equal(result.hasMore, true);
  assert.equal(result.nextCursor, "9");
});

test("public venue repository binds search and city filters and paginates with an extra row", async () => {
  calls.length = 0;
  nextRows = [
    { id: "8", name: "Arena" },
    { id: "7", name: "Convention Centre" }
  ];

  const result = await venuesRepository.findVenues({
    limit: 1,
    cursor: null,
    search: "Arena",
    city: "Bhopal",
    sortBy: "name",
    sortOrder: "asc"
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /v\.name ILIKE/);
  assert.match(calls[0].sql, /v\.city ILIKE/);
  assert.deepEqual(calls[0].values, [null, "Arena", "Bhopal", 2]);
  assert.equal(result.venues.length, 1);
  assert.equal(result.hasMore, true);
  assert.equal(result.nextCursor, "8");
});

delete require.cache[eventsPath];
delete require.cache[venuesPath];
delete require.cache[dbPath];

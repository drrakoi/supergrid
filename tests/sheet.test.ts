import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createFeed,
  createGrid,
  fillSeries,
  joinRoom,
  minutesBetween,
  parseTime,
  parseTsv,
  toTsv,
  type Channel,
  type RoomMessage,
} from "@supergrid/core";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("times are read the way people type them", () => {
  const cases = {
    "8": "08:00",
    "815": "08:15",
    "0815": "08:15",
    "8:15": "08:15",
    "8.15": "08:15",
    "8pm": "20:00",
    "12am": "00:00",
    "12:30 pm": "12:30",
  };
  for (const [text, time] of Object.entries(cases))
    expect(parseTime(text), text).toBe(time);
  for (const text of ["", "25", "8:75", "13pm", "noon", "12345"])
    expect(parseTime(text), text).toBeUndefined();
  expect(minutesBetween("08:15", "17:00")).toBe(525);
  expect(minutesBetween("22:00", "06:00")).toBe(480);
});

test("clipboard text survives tabs, quotes and line breaks", () => {
  const cells = [
    ["plain", 'say "hi"', "two\nlines"],
    ["", "a\tb", "end"],
  ];
  expect(parseTsv(toTsv(cells))).toEqual(cells);
  expect(parseTsv("1\t2\r\n3\t4\r\n")).toEqual([
    ["1", "2"],
    ["3", "4"],
  ]);
});

test("a fill continues steady series and repeats the rest", () => {
  expect(fillSeries([1, 2], 3)).toEqual([3, 4, 5]);
  expect(fillSeries([10, 20], 2, -1)).toEqual([0, -10]);
  expect(fillSeries([0.1, 0.2], 1)).toEqual([0.3]);
  expect(fillSeries([5], 2)).toEqual([5, 5]);
  expect(fillSeries([1, 2, 4], 4)).toEqual([1, 2, 4, 1]);
  expect(fillSeries(["2026-12-31"], 2)).toEqual(["2027-01-01", "2027-01-02"]);
  expect(fillSeries(["a", "b"], 3)).toEqual(["a", "b", "a"]);
});

type Item = { name: string; total: number };
const valueOf = (
  grid: ReturnType<typeof createGrid<Item>>,
  id: number,
): Partial<Item> | undefined => new Map(grid.getState().changes).get(id);

test("edits of many rows are one step, and remote edits survive undo", () => {
  const grid = createGrid<Item>();
  grid.applyEdits([
    [1, { total: 1 }],
    [2, { total: 2 }],
  ]);
  grid.receive([{ id: 1, key: "name", value: "Remote" }]);
  grid.undo();
  expect(grid.getState().changes).toEqual([[1, { name: "Remote" }]]);
  grid.redo();
  expect(valueOf(grid, 1)).toEqual({ name: "Remote", total: 1 });
  expect(valueOf(grid, 2)).toEqual({ total: 2 });
});

test("discard returns to the saved values and can be undone", () => {
  const grid = createGrid<Item>();
  grid.update(1, { total: 1 });
  grid.markSaved();
  grid.update(1, { total: 2 });
  grid.discard();
  expect(valueOf(grid, 1)).toEqual({ total: 1 });
  grid.undo();
  expect(valueOf(grid, 1)).toEqual({ total: 2 });
});

/** Delivers messages when asked, so tests control what crosses on the way. */
function createWire() {
  const members = new Set<(message: RoomMessage) => void>();
  let queue: (() => void)[] = [];
  return {
    join(): Channel {
      let own: ((message: RoomMessage) => void) | undefined;
      return {
        send(message) {
          const copy = JSON.parse(JSON.stringify(message)) as RoomMessage;
          for (const member of members)
            if (member !== own) queue.push(() => member(copy));
        },
        subscribe(listener) {
          own = listener;
          members.add(listener);
          return () => {
            members.delete(listener);
          };
        },
      };
    },
    deliver() {
      while (queue.length) {
        const sent = queue;
        queue = [];
        sent.forEach((send) => send());
      }
    },
  };
}

test("everyone in a room ends up with the same values", () => {
  const wire = createWire();
  const [a, b, late] = [
    createGrid<Item>(),
    createGrid<Item>(),
    createGrid<Item>(),
  ];
  const person = (id: string) => ({ id, name: id, color: "red" });
  const rooms = [
    joinRoom(a, wire.join(), person("a")),
    joinRoom(b, wire.join(), person("b")),
  ];
  wire.deliver();
  expect(rooms[0].getPeers()).toMatchObject([{ id: "b" }]);

  // Both change the same cell before they hear from each other.
  a.update(1, { total: 1 });
  b.update(1, { total: 2 });
  b.update(1, { name: "B" });
  wire.deliver();
  expect(valueOf(a, 1)).toEqual({ total: 2, name: "B" });
  expect(valueOf(b, 1)).toEqual({ total: 2, name: "B" });
  expect(rooms[0].lastEdit(1, "name")?.by.id).toBe("b");

  // Undo is an edit like any other, and only takes back your own.
  b.undo();
  wire.deliver();
  expect(valueOf(a, 1)).toEqual({ total: 2 });

  rooms.push(joinRoom(late, wire.join(), person("late")));
  wire.deliver();
  expect(valueOf(late, 1)).toEqual({ total: 2 });

  rooms[0].move({ cell: [1, "total"], editing: true });
  wire.deliver();
  expect(rooms[1].getPeers().find(({ id }) => id === "a")).toMatchObject({
    cell: [1, "total"],
    editing: true,
  });

  rooms[0].leave();
  wire.deliver();
  expect(rooms[1].getPeers().map(({ id }) => id)).toEqual(["late"]);
  rooms.forEach((room) => room.leave());
});

test("a feed merges updates, reaches only changed rows and settles later", () => {
  const feed = createFeed([
    { id: 1, price: 1, size: 1 },
    { id: 2, price: 2, size: 2 },
  ]);
  const first = vi.fn();
  const second = vi.fn();
  const settled = vi.fn();
  feed.subscribeRow(1, first);
  feed.subscribeRow(2, second);
  const stop = feed.subscribe(settled);

  feed.push([[1, { price: 5 }]]);
  feed.push([
    [1, { size: 9 }],
    [99, { price: 1 }],
  ]);
  expect(first).not.toHaveBeenCalled();
  vi.advanceTimersByTime(20);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
  expect(feed.getRow(1)).toEqual({ id: 1, price: 5, size: 9 });
  expect(feed.getSnapshot()[0].price).toBe(1);
  vi.advanceTimersByTime(1000);
  expect(settled).toHaveBeenCalledTimes(1);
  expect(feed.getSnapshot()[0].price).toBe(5);

  feed.pause();
  feed.push([[2, { price: 7 }]]);
  vi.advanceTimersByTime(2000);
  expect(feed.getRow(2)?.price).toBe(2);
  feed.resume();
  vi.advanceTimersByTime(20);
  expect(feed.getRow(2)?.price).toBe(7);
  stop();
});

import {
  createGrid,
  joinRoom,
  tabChannel,
  type Channel,
  type Person,
  type RoomMessage,
} from "@supergrid/core";

/** Connects this tab, its pretend teammates and every other open tab. */
export function createHub(name: string) {
  const tabs = tabChannel(name);
  const members = new Set<(message: RoomMessage) => void>();
  tabs.subscribe((message) => members.forEach((listen) => listen(message)));

  return function connect(): Channel {
    let own: ((message: RoomMessage) => void) | undefined;
    return {
      send(message) {
        // A copy, as a network would deliver it, and never in the same step.
        const copy = structuredClone(message);
        queueMicrotask(() =>
          members.forEach((listen) => listen !== own && listen(copy)),
        );
        tabs.send(message);
      },
      subscribe(listener) {
        own = listener;
        members.add(listener);
        return () => {
          members.delete(listener);
        };
      },
    };
  };
}

const TEAMMATES: Person[] = [
  { id: "bot-ines", name: "Ines Duarte", color: "#c2410c" },
  { id: "bot-theo", name: "Theo Lind", color: "#0f766e" },
  { id: "bot-mara", name: "Mara Okoye", color: "#a21caf" },
];

/** People who move around and type numbers, to show what sharing looks like. */
export function inviteTeammates(
  connect: () => Channel,
  rows: number,
  columns: readonly string[],
) {
  const stops = TEAMMATES.map((person, index) => {
    const grid = createGrid<Record<string, unknown>>();
    const room = joinRoom(grid, connect(), person);
    let row = 2 + index * 4;
    let column = index * 2;
    let timer: ReturnType<typeof setTimeout>;

    function step() {
      const roll = Math.random();
      if (roll < 0.35)
        row = Math.max(1, Math.min(rows, row + (roll < 0.15 ? -1 : 1)));
      else if (roll < 0.65)
        column =
          (column + (roll < 0.5 ? 1 : columns.length - 1)) % columns.length;
      const cell = [row, columns[column]] as const;
      if (roll > 0.7) {
        room.move({ cell, editing: true });
        timer = setTimeout(() => {
          grid.update(row, {
            [columns[column]]: 500 * Math.round(4 + Math.random() * 40),
          });
          room.move({ cell, editing: false });
          timer = setTimeout(step, 900);
        }, 900);
        return;
      }
      room.move({ cell, editing: false });
      timer = setTimeout(step, 700 + Math.random() * 1200);
    }

    timer = setTimeout(step, 300 * (index + 1));
    return () => {
      clearTimeout(timer);
      room.leave();
    };
  });
  return () => stops.forEach((stop) => stop());
}

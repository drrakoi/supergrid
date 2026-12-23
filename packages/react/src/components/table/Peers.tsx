import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type { GridApi, Id, Peer, Room } from "@supergrid/core";
import { useText } from "../../labels.js";
import { flash } from "./flash.js";

export const RoomContext = createContext<Room | undefined>(undefined);

const NOBODY: readonly Peer[] = [];
const never = () => () => {};
/** Edits older than this were made before the cell appeared. */
const RECENT = 1000;

function usePeers(room: Room | undefined) {
  return useSyncExternalStore(
    room?.subscribe ?? never,
    room?.getPeers ?? (() => NOBODY),
    () => NOBODY,
  );
}

const colored = (color: string) => ({ "--sg-peer": color }) as CSSProperties;

/** The outline and name of everyone else on one cell. */
export function CellPeers({ id, column }: { id: Id; column: string }) {
  const room = useContext(RoomContext);
  const marker = useRef<HTMLSpanElement>(null);
  const flashed = useRef(0);
  // A string, so only the cells that someone enters or leaves render again.
  const here = useSyncExternalStore(
    room?.subscribe ?? never,
    () =>
      JSON.stringify(
        room
          ?.getPeers()
          .filter(({ cell }) => cell?.[0] === id && cell[1] === column)
          .map(({ name, color, editing }) => [name, color, !!editing]) ?? [],
      ),
    () => "[]",
  );
  const edit = useSyncExternalStore(
    room?.subscribe ?? never,
    () => room?.lastEdit(id, column)?.at ?? 0,
    () => 0,
  );

  useEffect(() => {
    if (!edit || edit === flashed.current || Date.now() - edit > RECENT) return;
    flashed.current = edit;
    const cell = marker.current?.closest("td");
    if (cell) flash(cell, room!.lastEdit(id, column)!.by.color);
  }, [edit, room, id, column]);

  const people = JSON.parse(here) as [string, string, boolean][];
  return (
    <span
      ref={marker}
      className={people.length ? "sg-peer" : undefined}
      data-editing={people.some(([, , editing]) => editing) || undefined}
      style={people.length ? colored(people[0][1]) : undefined}
      aria-hidden="true"
    >
      {people.length > 0 && <b>{people.map(([name]) => name).join(", ")}</b>}
    </span>
  );
}

/** Who else is here. A click jumps to where they are. */
export function People<T extends object>({ grid }: { grid: GridApi<T> }) {
  const t = useText();
  const people = usePeers(useContext(RoomContext));
  if (!people.length) return null;
  return (
    <div className="sg-people" role="group" aria-label={t("People here")}>
      {people.map(({ id, name, color, cell }) => (
        <button
          key={id}
          type="button"
          style={colored(color)}
          aria-label={t("Go to {name}", { name })}
          data-tip={cell ? t("Go to {name}", { name }) : name}
          onClick={() => cell && grid.focusCell(cell[0], cell[1])}
        >
          {name
            .split(" ")
            .slice(0, 2)
            .map((part) => part[0])}
        </button>
      ))}
    </div>
  );
}

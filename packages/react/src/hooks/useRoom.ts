import { useEffect, useState } from "react";
import {
  joinRoom,
  type Channel,
  type GridApi,
  type Person,
  type Room,
} from "@supergrid/core";

/**
 * Join a room while the component is mounted. Pass the result to the `room`
 * prop. Keep `channel` stable, for example with `useMemo`.
 */
export function useRoom<T extends object>(
  grid: GridApi<T>,
  channel: Channel | undefined,
  me: Person,
) {
  const [room, setRoom] = useState<Room>();
  const { id, name, color } = me;
  useEffect(() => {
    if (!channel) return;
    const joined = joinRoom(grid, channel, { id, name, color });
    setRoom(joined);
    return () => {
      joined.leave();
      setRoom(undefined);
    };
  }, [grid, channel, id, name, color]);
  return room;
}

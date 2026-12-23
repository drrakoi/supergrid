import { createContext, useContext, type ComponentType } from "react";
import {
  Search,
  Filter,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Ellipsis,
  Settings2,
  Columns3,
  Download,
  Upload,
  Pencil,
  Trash2,
  Copy,
  Eye,
  Plus,
  RefreshCw,
  Pin,
  GripVertical,
  Check,
  X,
  Archive,
  Minus,
  Maximize,
  Save,
  Package,
  ReceiptText,
  PanelsTopLeft,
  Rows2,
  ArrowLeftToLine,
  ArrowRightToLine,
  CircleAlert,
  CirclePlus,
  Calendar,
  EyeOff,
  Group,
  PinOff,
  Ban,
  CircleCheck,
  Clock,
  Laptop,
  Server,
  Command,
  Inbox,
  ListFilter,
  SearchX,
  SlidersHorizontal,
  LogIn,
  LogOut,
  Coffee,
  Undo2,
  Redo2,
  Users,
  FoldHorizontal,
  UnfoldHorizontal,
  Info,
  Play,
  Pause,
  Lock,
  Tag,
} from "lucide-react";

export const icons = {
  search: Search,
  filter: Filter,
  sortAsc: ArrowUp,
  sortDesc: ArrowDown,
  sort: ChevronsUpDown,
  first: ChevronsLeft,
  last: ChevronsRight,
  collapse: ChevronDown,
  expand: ChevronRight,
  previous: ChevronLeft,
  actions: Ellipsis,
  settings: Settings2,
  columns: Columns3,
  export: Download,
  import: Upload,
  edit: Pencil,
  delete: Trash2,
  copy: Copy,
  view: Eye,
  add: Plus,
  refresh: RefreshCw,
  pin: Pin,
  drag: GripVertical,
  check: Check,
  close: X,
  archive: Archive,
  minus: Minus,
  fullscreen: Maximize,
  save: Save,
  orders: Package,
  invoices: ReceiptText,
  tabs: PanelsTopLeft,
  stacked: Rows2,
  plus: Plus,
  pencil: Pencil,
  trash: Trash2,
  eye: Eye,
  pinLeft: ArrowLeftToLine,
  pinRight: ArrowRightToLine,
  alert: CircleAlert,
  facet: CirclePlus,
  calendar: Calendar,
  hide: EyeOff,
  group: Group,
  unpin: PinOff,
  done: CircleCheck,
  clock: Clock,
  ban: Ban,
  server: Server,
  browser: Laptop,
  command: Command,
  empty: Inbox,
  plain: ListFilter,
  noResults: SearchX,
  advanced: SlidersHorizontal,
  in: LogIn,
  out: LogOut,
  break: Coffee,
  undo: Undo2,
  redo: Redo2,
  people: Users,
  fold: FoldHorizontal,
  unfold: UnfoldHorizontal,
  info: Info,
  play: Play,
  pause: Pause,
  lock: Lock,
  tag: Tag,
} as const;

export type CustomIcon = ComponentType<{ className?: string }>;
export type IconSource = string | CustomIcon;
export type IconMap = Record<string, CustomIcon>;
export const IconContext = createContext<IconMap>({});

/** Icons that point along the text, so they turn around with it. */
const DIRECTED = new Set<IconSource>([
  "first",
  "last",
  "expand",
  "previous",
  "undo",
  "redo",
  "in",
  "out",
]);

export function Icon({ name }: { name: IconSource }) {
  const custom = useContext(IconContext);
  const Glyph =
    typeof name !== "string"
      ? name
      : Object.hasOwn(custom, name)
        ? custom[name]
        : Object.hasOwn(icons, name)
          ? icons[name as keyof typeof icons]
          : null;

  return Glyph ? (
    <span
      className="sg-icon"
      data-flip={DIRECTED.has(name) ? "" : undefined}
      aria-hidden="true"
    >
      <Glyph />
    </span>
  ) : null;
}

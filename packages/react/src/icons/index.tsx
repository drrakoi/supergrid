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
} as const;

export type CustomIcon = ComponentType<{ className?: string }>;
export type IconSource = string | CustomIcon;
export type IconMap = Record<string, CustomIcon>;
export const IconContext = createContext<IconMap>({});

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
    <span className="sg-icon" aria-hidden="true">
      <Glyph />
    </span>
  ) : null;
}

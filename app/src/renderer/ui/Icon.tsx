// One icon module keyed by the design's icon names (DESIGN_SYSTEM.md §3). Stroke 1.8; decorative by default.
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  CircleHelp,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Home,
  Image,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Mic,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
  Cpu,
  Folder,
  Save,
  Undo2,
  Redo2,
  MoreHorizontal,
  Upload,
  Link2,
  RefreshCw,
  Trash2,
  Pencil,
  Copy,
  Info,
  type LucideIcon,
} from 'lucide-react';

const ICONS = {
  home: Home,
  projects: Folder,
  aiStudio: Sparkles,
  templates: LayoutTemplate,
  assets: Image,
  characters: User,
  voice: Mic,
  export: Download,
  models: Cpu,
  settings: SlidersHorizontal,
  settingsGear: Settings,
  help: CircleHelp,
  search: Search,
  plus: Plus,
  open: FolderOpen,
  script: FileText,
  workflow: ListChecks,
  close: X,
  external: ExternalLink,
  warning: AlertTriangle,
  success: CheckCircle2,
  neutral: Circle,
  spinner: Loader2,
  save: Save,
  undo: Undo2,
  redo: Redo2,
  more: MoreHorizontal,
  upload: Upload,
  link: Link2,
  relink: RefreshCw,
  trash: Trash2,
  rename: Pencil,
  duplicate: Copy,
  info: Info,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 15, className, label }: { name: IconName; size?: number; className?: string | undefined; label?: string }) {
  const C = ICONS[name];
  return label ? (
    <C size={size} strokeWidth={1.8} className={className} role="img" aria-label={label} />
  ) : (
    <C size={size} strokeWidth={1.8} className={className} aria-hidden="true" focusable="false" />
  );
}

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
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 15, className, label }: { name: IconName; size?: number; className?: string; label?: string }) {
  const C = ICONS[name];
  return label ? (
    <C size={size} strokeWidth={1.8} className={className} role="img" aria-label={label} />
  ) : (
    <C size={size} strokeWidth={1.8} className={className} aria-hidden="true" focusable="false" />
  );
}

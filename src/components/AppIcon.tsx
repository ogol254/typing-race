import {
  ArrowRight,
  ArrowLeft,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  LogIn,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Save,
  ScanText,
  Sun,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'

const icons = {
  arrowRight: ArrowRight,
  arrowLeft: ArrowLeft,
  chart: ChartNoAxesCombined,
  check: Check,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  keyboard: Keyboard,
  logIn: LogIn,
  monitor: Monitor,
  moon: Moon,
  plus: Plus,
  rotateCcw: RotateCcw,
  save: Save,
  scanText: ScanText,
  sun: Sun,
  trophy: Trophy,
  users: Users,
  zap: Zap,
}

type IconName = keyof typeof icons

export function AppIcon({ name, size = 16, className }: {
  name: IconName
  size?: number
  className?: string
}) {
  const Icon = icons[name]
  return <Icon className={['app-icon', className].filter(Boolean).join(' ')} size={size} strokeWidth={1.7} aria-hidden="true" focusable="false" />
}

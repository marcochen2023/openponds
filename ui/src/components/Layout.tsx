import { 
  Waves, 
  LayoutDashboard, 
  FileCode, 
  Vote, 
  Database,
  Cpu,
  Wifi,
  WifiOff
} from 'lucide-react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

interface LayoutProps {
  children: React.ReactNode
  activeTab: string
  onTabChange: (tab: 'dashboard' | 'files' | 'governance' | 'database') => void
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'files', label: 'Web Archive', icon: FileCode },
  { id: 'governance', label: 'Governance', icon: Vote },
  { id: 'database', label: 'Database', icon: Database },
] as const

export default function Layout({ children, activeTab, onTabChange }: LayoutProps) {
  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card/50 backdrop-blur-sm">
        <div className="flex h-16 items-center gap-2 px-6 border-b">
          <div className="relative">
            <Waves className="h-8 w-8 text-ponds-600 animate-float" />
            <div className="absolute inset-0 bg-ponds-400/20 rounded-full blur-xl animate-pulse-slow" />
          </div>
          <span className="text-xl font-bold bg-gradient-to-r from-ponds-600 to-ponds-400 bg-clip-text text-transparent">
            Open Ponds
          </span>
        </div>

        <nav className="p-4 space-y-2">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
                activeTab === id
                  ? "bg-ponds-100 text-ponds-700 dark:bg-ponds-800/50 dark:text-ponds-300 shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", activeTab === id && "text-ponds-600")} />
              <span className="font-medium">{label}</span>
              {activeTab === id && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-ponds-500 animate-pulse" />
              )}
            </button>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t">
          <div className="flex items-center gap-3 px-2">
            <div className="relative">
              <Cpu className="h-5 w-5 text-ponds-600" />
              <Wifi className="h-3 w-3 absolute -top-1 -right-1 text-green-500" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-foreground">AI Node Active</p>
              <p className="text-xs text-muted-foreground">P2P Connected</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b bg-card/50 backdrop-blur-sm flex items-center px-6 justify-between">
          <h1 className="text-lg font-semibold capitalize">
            {navItems.find(n => n.id === activeTab)?.label}
          </h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              Protocol v1.0.0
            </span>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {children}
        </div>
      </main>
    </div>
  )
}

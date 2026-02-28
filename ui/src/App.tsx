import { useEffect, useState } from 'react'
import { Toaster, toast } from 'sonner'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import FileExplorer from './components/FileExplorer'
import Governance from './components/Governance'
import DatabasePanel from './components/DatabasePanel'
import { useNodeStore } from './store'

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'files' | 'governance' | 'database'>('dashboard')
  const { status, fetchStatus, isConnected } = useNodeStore()

  useEffect(() => {
    fetchStatus()
    const interval = setInterval(fetchStatus, 5000)
    return () => clearInterval(interval)
  }, [fetchStatus])

  useEffect(() => {
    if (isConnected) {
      toast.success('Connected to Open Ponds network')
    }
  }, [isConnected])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-ponds-100 dark:from-slate-950 dark:to-ponds-900">
      <Layout activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'files' && <FileExplorer />}
        {activeTab === 'governance' && <Governance />}
        {activeTab === 'database' && <DatabasePanel />}
      </Layout>
      <Toaster position="top-right" richColors />
    </div>
  )
}

export default App

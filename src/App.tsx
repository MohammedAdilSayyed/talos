import { PanelLeftClose, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { ChatView } from "./components/ChatView";
import { SettingsPanel } from "./components/SettingsPanel";
import { Sidebar } from "./components/Sidebar";
import { useChatStore } from "./store/chatStore";

export const App = () => {
  const initialize = useChatStore((state) => state.initialize);
  const loading = useChatStore((state) => state.loading);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (loading) {
    return <div className="grid h-screen place-items-center bg-paper text-sm text-steel">Loading Talos...</div>;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-paper text-ink">
      {sidebarOpen && <Sidebar />}
      <div className="absolute left-3 top-3 z-10 flex gap-2">
        <button
          className="grid h-9 w-9 place-items-center rounded-md border border-line bg-panel text-steel shadow-sm hover:text-ink"
          onClick={() => setSidebarOpen((value) => !value)}
          aria-label="Toggle sidebar"
        >
          <PanelLeftClose size={17} />
        </button>
        <button
          className="grid h-9 w-9 place-items-center rounded-md border border-line bg-panel text-steel shadow-sm hover:text-ink"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open settings"
        >
          <Settings size={17} />
        </button>
      </div>
      <ChatView />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

import { CheckCircle2, KeyRound, Settings, X } from "lucide-react";
import { useEffect, useState } from "react";
import { desktop } from "../lib/desktop";
import { providers, validateApiKeyShape } from "../lib/providers";
import { useChatStore } from "../store/chatStore";
import type { ProviderId } from "../types";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsPanel = ({ open, onClose }: SettingsPanelProps) => {
  const { settings, saveSettings } = useChatStore();
  const [provider, setProvider] = useState<ProviderId>(settings.provider);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProvider(settings.provider);
    setModel(settings.model);
    void desktop.getApiKey(settings.provider).then((key) => setApiKey(key ?? ""));
  }, [open, settings.provider, settings.model]);

  useEffect(() => {
    setModel((current) => (providers[provider].models.includes(current) ? current : providers[provider].defaultModel));
    if (open) void desktop.getApiKey(provider).then((key) => setApiKey(key ?? ""));
  }, [provider, open]);

  if (!open) return null;

  const validation = validateApiKeyShape(provider, apiKey);

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/35 p-6 backdrop-blur-sm">
      <section className="w-full max-w-xl rounded-lg border border-line bg-panel shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-ink text-paper">
              <Settings size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Settings</h2>
              <p className="text-xs text-steel">Provider, model, and secure API key storage</p>
            </div>
          </div>
          <button className="rounded p-2 text-steel hover:bg-paper" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </header>
        <div className="space-y-5 p-5">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-ink">Provider</span>
            <select
              className="h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-steel"
              value={provider}
              onChange={(event) => setProvider(event.target.value as ProviderId)}
            >
              {Object.values(providers).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-ink">Model</span>
            <select
              className="h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-steel"
              value={model}
              onChange={(event) => setModel(event.target.value)}
            >
              {providers[provider].models.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
              <KeyRound size={16} /> {providers[provider].apiKeyLabel}
            </span>
            <input
              className="h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-steel"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="Stored in the operating system credential vault"
            />
            {validation && <span className="mt-2 block text-xs text-gold">{validation}</span>}
          </label>
          {status && (
            <p className="flex items-center gap-2 rounded-md bg-moss/10 px-3 py-2 text-sm text-moss">
              <CheckCircle2 size={16} /> {status}
            </p>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <button className="h-10 rounded-md px-4 text-sm text-steel hover:bg-paper" onClick={onClose}>
            Cancel
          </button>
          <button
            className="h-10 rounded-md bg-ink px-4 text-sm font-semibold text-paper hover:bg-ink/90"
            onClick={() => {
              void desktop.setApiKey(provider, apiKey.trim());
              void saveSettings({ provider, model });
              setStatus("Configuration saved.");
              window.setTimeout(onClose, 500);
            }}
          >
            Save
          </button>
        </footer>
      </section>
    </div>
  );
};

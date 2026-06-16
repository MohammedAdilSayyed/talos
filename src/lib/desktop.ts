import { invoke } from "@tauri-apps/api/core";
import type { AppSettings, Conversation, Message, ProviderId } from "../types";

const isTauri = () => "__TAURI_INTERNALS__" in window;

const storageKey = "talos.dev.state";
const keyPrefix = "talos.dev.key.";

interface Snapshot {
  conversations: Conversation[];
  messages: Message[];
  settings: AppSettings;
}

const defaultSettings: AppSettings = { provider: "openai", model: "gpt-4.1-mini" };

const readSnapshot = (): Snapshot => {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return { conversations: [], messages: [], settings: defaultSettings };
  return JSON.parse(raw) as Snapshot;
};

const writeSnapshot = (snapshot: Snapshot) => localStorage.setItem(storageKey, JSON.stringify(snapshot));

export const desktop = {
  async initialize() {
    if (isTauri()) await invoke("initialize_database");
  },
  async listConversations(search = "") {
    if (isTauri()) return invoke<Conversation[]>("list_conversations", { search });
    const needle = search.toLowerCase();
    return readSnapshot().conversations
      .filter((conversation) => conversation.title.toLowerCase().includes(needle))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async getMessages(conversationId: string) {
    if (isTauri()) return invoke<Message[]>("get_messages", { conversationId });
    return readSnapshot().messages.filter((message) => message.conversationId === conversationId);
  },
  async upsertConversation(conversation: Conversation) {
    if (isTauri()) return invoke("upsert_conversation", { conversation });
    const snapshot = readSnapshot();
    snapshot.conversations = [
      conversation,
      ...snapshot.conversations.filter((item) => item.id !== conversation.id)
    ];
    writeSnapshot(snapshot);
  },
  async renameConversation(id: string, title: string) {
    if (isTauri()) return invoke("rename_conversation", { id, title });
    const snapshot = readSnapshot();
    snapshot.conversations = snapshot.conversations.map((conversation) =>
      conversation.id === id ? { ...conversation, title, updatedAt: new Date().toISOString() } : conversation
    );
    writeSnapshot(snapshot);
  },
  async deleteConversation(id: string) {
    if (isTauri()) return invoke("delete_conversation", { id });
    const snapshot = readSnapshot();
    snapshot.conversations = snapshot.conversations.filter((conversation) => conversation.id !== id);
    snapshot.messages = snapshot.messages.filter((message) => message.conversationId !== id);
    writeSnapshot(snapshot);
  },
  async addMessage(message: Message) {
    if (isTauri()) return invoke("add_message", { message });
    const snapshot = readSnapshot();
    snapshot.messages = [...snapshot.messages.filter((item) => item.id !== message.id), message];
    snapshot.conversations = snapshot.conversations.map((conversation) =>
      conversation.id === message.conversationId ? { ...conversation, updatedAt: message.createdAt } : conversation
    );
    writeSnapshot(snapshot);
  },
  async updateMessage(id: string, content: string) {
    if (isTauri()) return invoke("update_message", { id, content });
    const snapshot = readSnapshot();
    snapshot.messages = snapshot.messages.map((message) =>
      message.id === id ? { ...message, content } : message
    );
    writeSnapshot(snapshot);
  },
  async deleteMessagesAfter(conversationId: string, messageId: string) {
    if (isTauri()) return invoke("delete_messages_after", { conversationId, messageId });
    const snapshot = readSnapshot();
    const target = snapshot.messages.find((message) => message.id === messageId);
    if (target) {
      snapshot.messages = snapshot.messages.filter(
        (message) => message.conversationId !== conversationId || message.createdAt <= target.createdAt
      );
    }
    writeSnapshot(snapshot);
  },
  async getSettings() {
    if (isTauri()) return invoke<AppSettings>("get_settings");
    return readSnapshot().settings;
  },
  async saveSettings(settings: AppSettings) {
    if (isTauri()) return invoke("save_settings", { settings });
    const snapshot = readSnapshot();
    snapshot.settings = settings;
    writeSnapshot(snapshot);
  },
  async getApiKey(provider: ProviderId) {
    if (isTauri()) return invoke<string | null>("get_api_key", { provider });
    return localStorage.getItem(`${keyPrefix}${provider}`);
  },
  async setApiKey(provider: ProviderId, apiKey: string) {
    if (isTauri()) return invoke("set_api_key", { provider, apiKey });
    localStorage.setItem(`${keyPrefix}${provider}`, apiKey);
  }
};

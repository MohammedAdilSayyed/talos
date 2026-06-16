import { create } from "zustand";
import { desktop } from "../lib/desktop";
import { createId } from "../lib/id";
import { providers, streamChatCompletion } from "../lib/providers";
import { nowIso } from "../lib/time";
import type { AppSettings, Conversation, Message } from "../types";

interface ChatState {
  conversations: Conversation[];
  messages: Message[];
  activeConversationId: string | null;
  settings: AppSettings;
  search: string;
  loading: boolean;
  generating: boolean;
  error: string | null;
  abortController: AbortController | null;
  initialize: () => Promise<void>;
  setSearch: (search: string) => Promise<void>;
  newChat: () => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  regenerate: () => Promise<void>;
  stopGeneration: () => void;
  saveSettings: (settings: AppSettings) => Promise<void>;
}

const makeConversation = (settings: AppSettings): Conversation => {
  const timestamp = nowIso();
  return {
    id: createId("chat"),
    title: "New chat",
    provider: settings.provider,
    model: settings.model,
    createdAt: timestamp,
    updatedAt: timestamp
  };
};

const titleFrom = (content: string) =>
  content
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48)
    .replace(/[.?!,;:]+$/, "") || "New chat";

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  messages: [],
  activeConversationId: null,
  settings: { provider: "openai", model: providers.openai.defaultModel },
  search: "",
  loading: true,
  generating: false,
  error: null,
  abortController: null,
  async initialize() {
    set({ loading: true, error: null });
    await desktop.initialize();
    const settings = await desktop.getSettings();
    const conversations = await desktop.listConversations();
    const activeConversationId = conversations[0]?.id ?? null;
    const messages = activeConversationId ? await desktop.getMessages(activeConversationId) : [];
    set({ settings, conversations, activeConversationId, messages, loading: false });
  },
  async setSearch(search) {
    set({ search });
    const conversations = await desktop.listConversations(search);
    set({ conversations });
  },
  async newChat() {
    const conversation = makeConversation(get().settings);
    await desktop.upsertConversation(conversation);
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      activeConversationId: conversation.id,
      messages: [],
      error: null
    }));
  },
  async selectConversation(id) {
    const messages = await desktop.getMessages(id);
    set({ activeConversationId: id, messages, error: null });
  },
  async renameConversation(id, title) {
    await desktop.renameConversation(id, title);
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation.id === id ? { ...conversation, title, updatedAt: nowIso() } : conversation
      )
    }));
  },
  async deleteConversation(id) {
    await desktop.deleteConversation(id);
    const conversations = get().conversations.filter((conversation) => conversation.id !== id);
    const nextId = get().activeConversationId === id ? conversations[0]?.id ?? null : get().activeConversationId;
    const messages = nextId ? await desktop.getMessages(nextId) : [];
    set({ conversations, activeConversationId: nextId, messages });
  },
  async sendMessage(content) {
    const state = get();
    if (state.generating) return;
    let conversation = state.conversations.find((item) => item.id === state.activeConversationId);
    if (!conversation) {
      conversation = makeConversation(state.settings);
      await desktop.upsertConversation(conversation);
      set((current) => ({
        conversations: [conversation as Conversation, ...current.conversations],
        activeConversationId: conversation?.id ?? null
      }));
    }

    const key = await desktop.getApiKey(state.settings.provider);
    if (!key) {
      set({ error: `Add your ${providers[state.settings.provider].name} API key in settings first.` });
      return;
    }

    const timestamp = nowIso();
    const userMessage: Message = {
      id: createId("msg"),
      conversationId: conversation.id,
      role: "user",
      content,
      createdAt: timestamp
    };
    const assistantMessage: Message = {
      id: createId("msg"),
      conversationId: conversation.id,
      role: "assistant",
      content: "",
      createdAt: nowIso()
    };

    if (conversation.title === "New chat") {
      const title = titleFrom(content);
      conversation = { ...conversation, title, provider: state.settings.provider, model: state.settings.model };
      await desktop.upsertConversation(conversation);
    }

    await desktop.addMessage(userMessage);
    await desktop.addMessage(assistantMessage);
    set((current) => ({
      conversations: current.conversations.map((item) =>
        item.id === conversation?.id ? { ...conversation, updatedAt: nowIso() } : item
      ),
      messages: [...current.messages, userMessage, assistantMessage],
      generating: true,
      error: null
    }));

    const controller = new AbortController();
    set({ abortController: controller });
    let accumulated = "";
    try {
      await streamChatCompletion({
        provider: state.settings.provider,
        model: state.settings.model,
        apiKey: key,
        messages: [...state.messages, userMessage].map(({ role, content: messageContent }) => ({
          role,
          content: messageContent
        })),
        signal: controller.signal,
        onToken: (token) => {
          accumulated += token;
          set((current) => ({
            messages: current.messages.map((message) =>
              message.id === assistantMessage.id ? { ...message, content: accumulated } : message
            )
          }));
        }
      });
      await desktop.updateMessage(assistantMessage.id, accumulated);
    } catch (error) {
      if (!controller.signal.aborted) {
        const message = error instanceof Error ? error.message : "Generation failed.";
        set({ error: message });
        await desktop.updateMessage(assistantMessage.id, accumulated || message);
      }
    } finally {
      set({ generating: false, abortController: null });
    }
  },
  async regenerate() {
    const state = get();
    const lastAssistant = [...state.messages].reverse().find((message) => message.role === "assistant");
    const lastUser = [...state.messages].reverse().find((message) => message.role === "user");
    if (!lastAssistant || !lastUser || state.generating) return;
    await desktop.deleteMessagesAfter(lastAssistant.conversationId, lastUser.id);
    const remaining = state.messages.filter((message) => message.createdAt <= lastUser.createdAt);
    set({ messages: remaining });
    await get().sendMessage(lastUser.content);
  },
  stopGeneration() {
    get().abortController?.abort();
    set({ generating: false, abortController: null });
  },
  async saveSettings(settings) {
    await desktop.saveSettings(settings);
    set({ settings });
  }
}));

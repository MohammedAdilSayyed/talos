export type ProviderId = "openai" | "anthropic" | "gemini" | "openrouter";
export type MessageRole = "system" | "user" | "assistant";

export interface Conversation {
  id: string;
  title: string;
  provider: ProviderId;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
}

export interface ProviderConfig {
  id: ProviderId;
  name: string;
  apiKeyLabel: string;
  defaultModel: string;
  models: string[];
  docsUrl: string;
}

export interface AppSettings {
  provider: ProviderId;
  model: string;
}

export interface ChatCompletionRequest {
  provider: ProviderId;
  model: string;
  apiKey: string;
  messages: Pick<Message, "role" | "content">[];
  signal: AbortSignal;
  onToken: (token: string) => void;
}

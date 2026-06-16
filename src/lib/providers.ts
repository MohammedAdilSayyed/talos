import type { ChatCompletionRequest, ProviderConfig, ProviderId } from "../types";

export const providers: Record<ProviderId, ProviderConfig> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    apiKeyLabel: "OpenAI API key",
    defaultModel: "gpt-4.1-mini",
    models: ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-4o-mini"],
    docsUrl: "https://platform.openai.com/docs"
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    apiKeyLabel: "Anthropic API key",
    defaultModel: "claude-3-5-sonnet-latest",
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-opus-latest"],
    docsUrl: "https://docs.anthropic.com"
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    apiKeyLabel: "Gemini API key",
    defaultModel: "gemini-1.5-pro",
    models: ["gemini-1.5-pro", "gemini-1.5-flash", "gemini-2.0-flash-exp"],
    docsUrl: "https://ai.google.dev"
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    apiKeyLabel: "OpenRouter API key",
    defaultModel: "openai/gpt-4o-mini",
    models: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-flash-1.5"],
    docsUrl: "https://openrouter.ai/docs"
  }
};

const decodeLines = async (
  response: Response,
  onLine: (line: string) => void,
  signal: AbortSignal
) => {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The provider did not return a stream.");
  const decoder = new TextDecoder();
  let buffer = "";

  while (!signal.aborted) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) onLine(line.trim());
  }
};

const assertOk = async (response: Response) => {
  if (response.ok) return;
  const body = await response.text().catch(() => "");
  throw new Error(body || `Provider request failed with ${response.status}.`);
};

const streamOpenAiCompatible = async (
  request: ChatCompletionRequest,
  endpoint: string,
  headers: HeadersInit
) => {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      model: request.model,
      messages: request.messages,
      stream: true,
      temperature: 0.7
    }),
    signal: request.signal
  });
  await assertOk(response);
  await decodeLines(response, (line) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;
    const chunk = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
    const token = chunk.choices?.[0]?.delta?.content;
    if (token) request.onToken(token);
  }, request.signal);
};

const streamAnthropic = async (request: ChatCompletionRequest) => {
  const system = request.messages.find((message) => message.role === "system")?.content;
  const messages = request.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({ role: message.role, content: message.content }));
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": request.apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: request.model,
      max_tokens: 4096,
      system,
      messages,
      stream: true
    }),
    signal: request.signal
  });
  await assertOk(response);
  await decodeLines(response, (line) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data) return;
    const chunk = JSON.parse(data) as { type?: string; delta?: { text?: string } };
    if (chunk.type === "content_block_delta" && chunk.delta?.text) request.onToken(chunk.delta.text);
  }, request.signal);
};

const streamGemini = async (request: ChatCompletionRequest) => {
  const contents = request.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }]
    }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${request.model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(request.apiKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents }),
    signal: request.signal
  });
  await assertOk(response);
  await decodeLines(response, (line) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data) return;
    const chunk = JSON.parse(data) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const token = chunk.candidates?.[0]?.content?.parts?.[0]?.text;
    if (token) request.onToken(token);
  }, request.signal);
};

export const streamChatCompletion = (request: ChatCompletionRequest) => {
  if (request.provider === "openai") {
    return streamOpenAiCompatible(request, "https://api.openai.com/v1/chat/completions", {
      Authorization: `Bearer ${request.apiKey}`
    });
  }
  if (request.provider === "openrouter") {
    return streamOpenAiCompatible(request, "https://openrouter.ai/api/v1/chat/completions", {
      Authorization: `Bearer ${request.apiKey}`,
      "HTTP-Referer": "https://github.com/MohammedAdilSayyed/talos",
      "X-Title": "Talos"
    });
  }
  if (request.provider === "anthropic") return streamAnthropic(request);
  return streamGemini(request);
};

export const validateApiKeyShape = (provider: ProviderId, key: string) => {
  const trimmed = key.trim();
  if (!trimmed) return "Enter an API key.";
  if (provider === "openai" && !trimmed.startsWith("sk-")) return "OpenAI keys usually start with sk-.";
  if (provider === "anthropic" && !trimmed.startsWith("sk-ant-")) return "Anthropic keys usually start with sk-ant-.";
  return null;
};

import { MessageSquare, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatRelative } from "../lib/time";
import { useChatStore } from "../store/chatStore";

export const Sidebar = () => {
  const {
    conversations,
    activeConversationId,
    search,
    setSearch,
    newChat,
    selectConversation,
    renameConversation,
    deleteConversation
  } = useChatStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <aside className="flex h-full w-[300px] shrink-0 flex-col border-r border-line bg-ink text-paper">
      <div className="p-4">
        <button
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-paper px-3 text-sm font-semibold text-ink transition hover:bg-white"
          onClick={() => void newChat()}
        >
          <Plus size={17} /> New chat
        </button>
        <label className="mt-4 flex h-10 items-center gap-2 rounded-md border border-white/10 bg-white/8 px-3 text-sm">
          <Search size={16} className="text-paper/60" />
          <input
            className="w-full bg-transparent outline-none placeholder:text-paper/45"
            placeholder="Search chats"
            value={search}
            onChange={(event) => void setSearch(event.target.value)}
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {conversations.map((conversation) => {
          const active = conversation.id === activeConversationId;
          return (
            <div
              key={conversation.id}
              className={`group mb-1 grid grid-cols-[1fr_auto] items-center gap-1 rounded-md px-2 py-2 text-sm ${
                active ? "bg-white/14" : "hover:bg-white/8"
              }`}
            >
              <button
                className="min-w-0 text-left"
                onClick={() => void selectConversation(conversation.id)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <MessageSquare size={15} className="shrink-0 text-paper/55" />
                  {editingId === conversation.id ? (
                    <input
                      autoFocus
                      className="w-full rounded bg-white/12 px-2 py-1 outline-none"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onBlur={() => {
                        void renameConversation(conversation.id, draft.trim() || conversation.title);
                        setEditingId(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                        if (event.key === "Escape") setEditingId(null);
                      }}
                    />
                  ) : (
                    <span className="truncate">{conversation.title}</span>
                  )}
                </span>
                <span className="ml-6 mt-1 block text-xs text-paper/45">
                  {conversation.provider} · {formatRelative(conversation.updatedAt)}
                </span>
              </button>
              <div className="flex opacity-0 transition group-hover:opacity-100">
                <button
                  aria-label="Rename chat"
                  className="rounded p-1.5 text-paper/60 hover:bg-white/10 hover:text-paper"
                  onClick={() => {
                    setDraft(conversation.title);
                    setEditingId(conversation.id);
                  }}
                >
                  <Pencil size={14} />
                </button>
                <button
                  aria-label="Delete chat"
                  className="rounded p-1.5 text-paper/60 hover:bg-white/10 hover:text-paper"
                  onClick={() => void deleteConversation(conversation.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

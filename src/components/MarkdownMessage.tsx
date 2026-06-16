import hljs from "highlight.js";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export const MarkdownMessage = ({ content }: { content: string }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelectorAll("pre code").forEach((block) => {
      hljs.highlightElement(block as HTMLElement);
    });
  }, [content]);

  return (
    <div ref={ref} className="prose prose-sm max-w-none prose-pre:bg-ink prose-pre:text-paper prose-code:text-coral">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content || " "}</ReactMarkdown>
    </div>
  );
};

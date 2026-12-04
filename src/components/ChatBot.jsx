import React, { useState, useEffect, useRef, useCallback } from "react";
import Markdown from "markdown-to-jsx";
import {
  Bot,
  X,
  MessageCircle,
  ChevronDown,
  User,
  BookOpen,
  Clock,
  Sparkles,
  ExternalLink,
  Loader2,
  Send,
  WifiOff,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

const AI_SERVICE_URL =
  process.env.REACT_APP_AI_SERVICE_URL ||
  "https://eusda-chatbot-api.onrender.com/api/chat";

const WELCOME_MESSAGE = {
  id: "welcome",
  role: "assistant",
  text: "Hi! I'm the EUSDA Church assistant 👋 I can help you with questions about our church, ministries, events, doctrines, and more. How can I help you today?",
  sources: [],
};

const MAX_INPUT_CHARS = 2000;
const WARN_INPUT_CHARS = 1600;

function validateUrl(url) {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch (e) {
    return null;
  }
}

function sanitizeHref(href) {
  if (!href || typeof href !== "string") return null;
  const trimmed = href.trim();
  if (!trimmed) return null;
  if (/^(javascript|vbscript|data|file):/i.test(trimmed)) return null;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  if (
    !/^(?:www\.|[a-zA-Z0-9-]+\.[a-zA-Z]{2,})/i.test(trimmed) ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return validateUrl(trimmed);
  }
  return `https://${trimmed}`;
}

const markdownOptions = {
  disableParsingRawHTML: false,
  forceBlock: true,
  overrides: {
    citation: {
      component: ({ label, children }) => {
        const text = label || children || "";
        if (!text) return null;
        return (
          <span
            className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300/70 text-[10px] font-semibold tracking-tight shadow-sm align-middle select-none hover:bg-emerald-100 transition-colors cursor-default whitespace-nowrap"
            title={`Source Citation: ${text}`}
          >
            <BookOpen size={9} className="text-emerald-500 flex-shrink-0" />
            <span>{text}</span>
          </span>
        );
      },
    },
    script: { component: () => null },
    style: { component: () => null },
    iframe: { component: () => null },
    img: { component: () => null },
    h1: {
      component: ({ children }) => (
        <div className="eusda-md-h1-wrap">
          <hr className="eusda-md-h1-rule" />
          <h1 className="eusda-md-h1">{children}</h1>
        </div>
      ),
    },
    h2: {
      component: ({ children }) => <h2 className="eusda-md-h2">{children}</h2>,
    },
    h3: {
      component: ({ children }) => <h3 className="eusda-md-h3">{children}</h3>,
    },
    h4: {
      component: ({ children }) => <h4 className="eusda-md-h4">{children}</h4>,
    },
    h5: {
      component: ({ children }) => <h5 className="eusda-md-h5">{children}</h5>,
    },
    h6: {
      component: ({ children }) => <h6 className="eusda-md-h6">{children}</h6>,
    },
    p: {
      component: ({ children }) => <p className="eusda-md-p">{children}</p>,
    },
    ul: {
      component: ({ children }) => <ul className="eusda-md-ul">{children}</ul>,
    },
    ol: {
      component: ({ children, start }) => (
        <ol className="eusda-md-ol" start={start}>
          {children}
        </ol>
      ),
    },
    li: {
      component: ({ children }) => <li className="eusda-md-li">{children}</li>,
    },
    strong: {
      component: ({ children }) => (
        <strong className="eusda-md-strong">{children}</strong>
      ),
    },
    b: {
      component: ({ children }) => <b className="eusda-md-strong">{children}</b>,
    },
    em: {
      component: ({ children }) => <em className="eusda-md-em">{children}</em>,
    },
    i: {
      component: ({ children }) => <i className="eusda-md-em">{children}</i>,
    },
    blockquote: {
      component: ({ children }) => (
        <blockquote className="eusda-md-blockquote">{children}</blockquote>
      ),
    },
    code: {
      component: ({ children }) => (
        <code className="eusda-md-code">{children}</code>
      ),
    },
    pre: {
      component: ({ children }) => (
        <div className="eusda-md-pre-wrap">
          <div className="eusda-md-pre-bar">
            <span className="w-2 h-2 rounded-full bg-red-400/70" />
            <span className="w-2 h-2 rounded-full bg-yellow-400/70" />
            <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
          </div>
          <pre className="eusda-md-pre">{children}</pre>
        </div>
      ),
    },
    a: {
      component: ({ href, children, ...props }) => {
        const safeHref = sanitizeHref(href);
        return safeHref ? (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="eusda-md-link text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 font-semibold underline decoration-emerald-500 underline-offset-4 decoration-2"
            {...props}
          >
            <span className="eusda-md-link-text text-emerald-700 font-semibold underline decoration-emerald-500">
              {children}
            </span>
            <ExternalLink
              size={12}
              className="eusda-md-link-icon text-emerald-600"
              aria-hidden="true"
            />
          </a>
        ) : (
          <span
            className="text-gray-500 underline cursor-not-allowed"
            title="Unsafe or invalid link disabled"
          >
            {children}
          </span>
        );
      },
    },
    hr: { component: () => <hr className="eusda-md-hr" /> },
    table: {
      component: ({ children }) => (
        <div className="eusda-md-table-wrap">
          <table className="eusda-md-table">{children}</table>
        </div>
      ),
    },
    thead: {
      component: ({ children }) => (
        <thead className="eusda-md-thead">{children}</thead>
      ),
    },
    th: {
      component: ({ children }) => <th className="eusda-md-th">{children}</th>,
    },
    td: {
      component: ({ children }) => <td className="eusda-md-td">{children}</td>,
    },
  },
};

function ChatMarkdown({ content }) {
  if (!content || typeof content !== "string") return null;

  const withLinks = content
    .split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`)/g)
    .map((part) => {
      if (/^(\[[^\]]+\]\([^)]+\)|`[^`]+`)$/.test(part)) return part;
      return part.replace(/\b(https?:\/\/[^\s<>"'`]+)/g, (match, url) => {
        const cleanUrl = url.replace(/[.,;:!?)]+$/, "");
        const trailing = url.slice(cleanUrl.length);
        return `[${cleanUrl}](${cleanUrl})${trailing}`;
      });
    })
    .join("");

  const processed = withLinks.replace(
    /\[([^\]]*?(?:Art|Sec|Chap|p\.|Page|\d+)[^\]]*?)\](?!\()/gi,
    (match, inner) => {
      const label = inner.replace(/\.pdf\b/gi, "").trim();
      return `<citation label="${label}"></citation>`;
    }
  );

  return (
    <div className="eusda-chat-markdown min-w-0 break-words">
      <Markdown options={markdownOptions}>{processed}</Markdown>
    </div>
  );
}

function classifyChatError(err, status, body) {
  const isOffline =
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    (err?.message || "").toLowerCase().includes("failed to fetch") ||
    (err?.message || "").toLowerCase().includes("networkerror") ||
    (err?.message || "").toLowerCase().includes("load failed") ||
    (err?.message || "").toLowerCase().includes("network request failed") ||
    err?.name === "TypeError";

  if (isOffline) {
    return {
      type: "network",
      message:
        "Unable to connect to the church assistant. Please check your internet connection.",
      canRetry: true,
    };
  }

  const serverMessage = body?.detail || body?.error;

  if (status === 429) {
    return {
      type: "rate_limit",
      message:
        serverMessage ||
        "The AI assistant is experiencing high demand right now. Please pause for 20-30 seconds before asking again.",
      canRetry: true,
    };
  }
  if (status === 504) {
    return {
      type: "timeout",
      message:
        serverMessage ||
        "Searching church records took longer than expected. Please try a simpler question or retry.",
      canRetry: true,
    };
  }
  if (status === 503) {
    return {
      type: "service_unavailable",
      message:
        serverMessage ||
        "The AI assistant is temporarily offline for maintenance or service updates. Please try again in a few moments.",
      canRetry: true,
    };
  }
  if (status === 502) {
    return {
      type: "gateway_error",
      message:
        serverMessage ||
        "The assistant is having trouble retrieving church records. Please try again in a moment.",
      canRetry: true,
    };
  }
  if (status === 422 || status === 400) {
    return {
      type: "validation",
      message:
        serverMessage ||
        "Your question could not be processed. Please keep questions under 2,000 characters and try again.",
      canRetry: false,
    };
  }
  return {
    type: "general",
    message:
      serverMessage ||
      "An unexpected error occurred while contacting the assistant. Please try again.",
    canRetry: true,
  };
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2 mb-3">
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center shadow-md">
        <Bot size={14} className="text-white" />
      </div>
      <div className="bg-white/90 border border-emerald-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
        <span
          className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
    </div>
  );
}

function ChatMessage({ msg, onRetry, isLoading }) {
  const isUser = msg.role === "user";

  if (msg.role === "error") {
    const isRateLimit = msg.errorType === "rate_limit";
    const isNetwork = msg.errorType === "network";

    const iconBg = isRateLimit
      ? "bg-amber-100 border-amber-300 text-amber-700"
      : isNetwork
      ? "bg-slate-100 border-slate-300 text-slate-700"
      : "bg-red-100 border-red-200 text-red-500";

    const bubbleBg = isRateLimit
      ? "bg-amber-50/90 border-amber-200 text-amber-900"
      : isNetwork
      ? "bg-slate-50/90 border-slate-200 text-slate-800"
      : "bg-red-50 border-red-200 text-red-700";

    const IconComp = isRateLimit ? Clock : isNetwork ? WifiOff : AlertCircle;

    return (
      <div className="flex items-start gap-2 mb-3">
        <div
          className={`flex-shrink-0 w-7 h-7 rounded-full border flex items-center justify-center ${iconBg}`}
        >
          <IconComp size={14} />
        </div>
        <div
          className={`border rounded-2xl rounded-tl-sm px-3.5 py-2.5 max-w-[85%] shadow-sm ${bubbleBg}`}
        >
          <p className="text-sm leading-relaxed">{msg.text}</p>
          {msg.canRetry && onRetry && (
            <button
              onClick={() => onRetry(msg.retryMessage)}
              disabled={isLoading}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white text-gray-700 border border-gray-200/80 shadow-xs hover:shadow transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={11}
                className={isLoading ? "animate-spin" : ""}
              />
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  if (isUser) {
    return (
      <div
        data-role="user"
        className="flex items-end justify-end gap-2 mb-3 scroll-mt-2"
      >
        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-2xl rounded-br-sm px-4 py-2.5 max-w-[80%] shadow-md">
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {msg.text}
          </p>
        </div>
        <div className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center">
          <User size={14} className="text-emerald-700" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 mb-3">
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center shadow-md mt-1">
        <Bot size={14} className="text-white" />
      </div>
      <div className="max-w-[85%] min-w-0">
        <div className="bg-white/95 border border-emerald-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
          <ChatMarkdown content={msg.text} />
        </div>
      </div>
    </div>
  );
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [sessionId] = useState(
    () =>
      "sess_" +
      Math.random().toString(36).substring(2, 11) +
      "_" +
      Date.now().toString(36)
  );

  const bottomRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom(false);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, scrollToBottom]);

  useEffect(() => {
    if (!isOpen) return;
    const userBubbles = scrollContainerRef.current?.querySelectorAll(
      '[data-role="user"]'
    );
    const lastBubble = userBubbles?.[userBubbles.length - 1];
    lastBubble?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [messages, isOpen]);

  const handleSend = useCallback(
    async (retryText = null) => {
      const text = (
        retryText !== null && retryText !== undefined ? retryText : input
      ).trim();
      if (!text || loading) return;

      if (!retryText) setInput("");

      if (text.length > MAX_INPUT_CHARS) {
        const errorMsg = {
          id: (Date.now() + 1).toString(),
          role: "error",
          text: `Your message is too long (${text.length} characters). Please shorten it under ${MAX_INPUT_CHARS} characters.`,
          errorType: "validation",
          canRetry: false,
        };
        return setMessages((prev) => [...prev, errorMsg]);
      }

      if (!retryText) {
        setMessages((prev) => [
          ...prev,
          { id: Date.now().toString(), role: "user", text },
        ]);
      }

      setLoading(true);
      let res = null;
      let data = null;
      let statusCode = 0;

      try {
        res = await fetch(AI_SERVICE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, session_id: sessionId }),
        });
        statusCode = res.status;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok) {
          const classified = classifyChatError(new Error(), statusCode, data);
          const errorMsg = {
            id: (Date.now() + 1).toString(),
            role: "error",
            text: classified.message,
            errorType: classified.type,
            canRetry: classified.canRetry,
            retryMessage: text,
          };
          return setMessages((prev) => [...prev, errorMsg]);
        }

        let rawAnswer =
          data?.answer || "I didn't receive a response. Please try again.";
        if (typeof rawAnswer === "string") {
          rawAnswer = rawAnswer.replace(
            /\[\s*(?:evidence|source|doc|document|chunk|ref|reference)[\s_#-]*\d+\s*\]/gi,
            ""
          );
        }

        const assistantMsg = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          text: rawAnswer,
          sources: Array.isArray(data?.sources) ? data.sources : [],
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        const classified = classifyChatError(err, statusCode, data);
        const errorMsg = {
          id: (Date.now() + 1).toString(),
          role: "error",
          text: classified.message,
          errorType: classified.type,
          canRetry: classified.canRetry,
          retryMessage: text,
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setLoading(false);
      }
    },
    [input, loading, sessionId]
  );

  const isWarningLength = input.length > WARN_INPUT_CHARS;
  const isOverLength = input.length > MAX_INPUT_CHARS;

  return (
    <>
      {/* Floating trigger button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close chat assistant" : "Open chat assistant"}
        aria-expanded={isOpen}
        className={`
          fixed bottom-5 right-4 sm:bottom-6 sm:right-6
          w-14 h-14 rounded-full shadow-2xl
          bg-gradient-to-br from-emerald-600 to-teal-700
          text-white flex items-center justify-center
          transition-transform transition-shadow duration-300 ease-out
          hover:scale-110 hover:shadow-[0_0_30px_rgba(16,185,129,0.5)]
          focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2
          cursor-pointer touch-manipulation select-none
          ${isOpen ? "rotate-90 scale-95" : "rotate-0 scale-100"}
        `}
        style={{
          position: "fixed",
          bottom: "20px",
          right: "16px",
          zIndex: 99999,
        }}
      >
        {!isOpen && (
          <span className="absolute inset-0 rounded-full bg-emerald-500 opacity-30 animate-ping pointer-events-none" />
        )}
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
      </button>

      {/* Chat dialog modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="EUSDA Church Assistant"
        className={`
          fixed
          bottom-[82px] right-3 left-3
          sm:left-auto sm:right-6 sm:bottom-[88px]
          sm:w-[385px] sm:max-w-[calc(100vw-2rem)]
          flex flex-col rounded-2xl overflow-hidden
          shadow-[0_20px_60px_rgba(0,0,0,0.3)]
          border border-emerald-900/20 bg-white
          transition-all duration-300 ease-out origin-bottom-right
          ${
            isOpen
              ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
              : "opacity-0 scale-95 translate-y-4 pointer-events-none"
          }
        `}
        style={{
          position: "fixed",
          bottom: "82px",
          zIndex: 99998,
          height: "min(560px, calc(100dvh - 96px))",
          maxHeight: "calc(100dvh - 96px)",
        }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 bg-gradient-to-r from-emerald-900 via-green-900 to-teal-900 border-b border-emerald-700/30 flex-shrink-0">
          <div className="relative flex-shrink-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-900/40">
              <Bot size={18} className="text-white" />
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-emerald-900 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-white font-bold text-sm tracking-wide leading-none">
              EUSDA Assistant
            </h2>
            <p className="text-emerald-300 text-[10px] mt-0.5 leading-none flex items-center gap-1">
              <Sparkles size={9} />
              AI powered church guide
            </p>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            aria-label="Close chat"
            className="text-emerald-300 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-400 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Messages list */}
        <div
          ref={scrollContainerRef}
          onScroll={() => {
            const el = scrollContainerRef.current;
            if (!el) return;
            const isFarFromBottom =
              el.scrollHeight - el.scrollTop - el.clientHeight > 80;
            setShowScrollBottom(isFarFromBottom);
          }}
          className="flex-1 overflow-y-auto px-4 py-4 bg-gradient-to-b from-emerald-50/60 to-white/80 backdrop-blur-sm"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.map((m) => (
            <ChatMessage
              key={m.id}
              msg={m}
              onRetry={(text) => handleSend(text)}
              isLoading={loading}
            />
          ))}
          {loading && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {/* Scroll to bottom button */}
        {showScrollBottom && (
          <button
            onClick={() => scrollToBottom()}
            aria-label="Scroll to latest message"
            className="absolute bottom-[76px] right-4 z-10 flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs shadow-lg hover:bg-emerald-700 transition-all cursor-pointer"
          >
            <ChevronDown size={13} />
            New message
          </button>
        )}

        {/* Input bar */}
        <div className="bg-white border-t border-emerald-100 px-3 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] flex-shrink-0">
          {isWarningLength && (
            <div className="flex justify-end pb-1.5 pr-1">
              <span
                className={`text-[11px] font-medium ${
                  isOverLength ? "text-red-600 font-bold" : "text-amber-600"
                }`}
              >
                {input.length} / {MAX_INPUT_CHARS} characters
              </span>
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              id="eusda-chatbot-input"
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height =
                  Math.min(e.target.scrollHeight, 96) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask about ministries, events, doctrines..."
              disabled={loading}
              aria-label="Type your message"
              className="flex-1 resize-none bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-all disabled:opacity-60 leading-relaxed max-h-24 overflow-y-auto"
              style={{ height: "40px" }}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || loading || isOverLength}
              aria-label="Send message"
              className="
                flex-shrink-0 w-10 h-10 rounded-xl
                bg-gradient-to-br from-emerald-600 to-teal-700
                text-white flex items-center justify-center
                shadow-md hover:shadow-lg hover:scale-105
                disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-md
                transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer
              "
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}
            </button>
          </div>
        </div>

        {/* Footer disclaimer */}
        <div className="bg-white px-4 pb-2 pt-0 text-center flex-shrink-0">
          <p className="text-[9px] text-gray-400 tracking-wide">
            Powered by EUSDA · AI may make mistakes · Verify important info
          </p>
        </div>
      </div>
    </>
  );
}


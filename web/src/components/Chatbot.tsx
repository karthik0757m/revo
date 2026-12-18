import { useState, useRef, useEffect } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm REVO AI. 👋 I can help you understand insurance, explore REVO features, or answer general questions. How can I help you today?",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement>(null);

  // Load available browser voices
  useEffect(() => {
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };

    loadVoices();

    window.speechSynthesis.addEventListener(
      "voiceschanged",
      loadVoices
    );

    return () => {
      window.speechSynthesis.removeEventListener(
        "voiceschanged",
        loadVoices
      );
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Stop speech when chatbot closes
  useEffect(() => {
    if (!isOpen) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    }

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [isOpen]);

  // Detect response language
  function detectLanguage(text: string) {
    if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";

    if (/[\u0900-\u097F]/.test(text)) return "hi-IN";

    return "en-IN";
  }

  // Select matching voice
  function getMatchingVoice(language: string) {
    const languageCode = language.split("-")[0].toLowerCase();

    const preferredVoices: Record<string, string[]> = {
      en: ["en-IN", "en-US", "en-GB"],
      hi: ["hi-IN"],
      te: ["te-IN"],
    };

    const preferred = preferredVoices[languageCode];

    if (!preferred) return undefined;

    // First try exact regional match
    let voice = voices.find((v) =>
      preferred.some(
        (lang) => v.lang.toLowerCase() === lang.toLowerCase()
      )
    );

    // Then try matching language code
    if (!voice) {
      voice = voices.find((v) =>
        v.lang.toLowerCase().startsWith(languageCode)
      );
    }

    return voice;
  }

  // Speak AI response
  function speakText(text: string, index: number) {
    if (!("speechSynthesis" in window)) {
      alert("Text-to-speech is not supported in this browser.");
      return;
    }

    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
      return;
    }

    const language = detectLanguage(text);
    const matchingVoice = getMatchingVoice(language);

    if (!matchingVoice) {
      const languageName =
        language === "te-IN"
          ? "Telugu"
          : language === "hi-IN"
          ? "Hindi"
          : "English";

      alert(
        `No ${languageName} voice is installed in your browser. Please install or enable a ${languageName} speech voice.`
      );

      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.voice = matchingVoice;
    utterance.lang = matchingVoice.lang;
    utterance.rate = 0.95;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeakingIndex(index);
    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(e?: React.FormEvent) {
    e?.preventDefault();

    const message = input.trim();

    if (!message || loading) return;

    const updatedMessages = [
      ...messages,
      { role: "user" as const, content: message },
    ];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          history: updatedMessages.slice(0, -1).slice(-10),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to get a response.");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Sorry, I'm having trouble connecting right now. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="revo-chatbot">
      {isOpen && (
        <section className="revo-chat-window">
          <div className="revo-chat-header">
            <div>
              <strong>REVO AI</strong>
              <span>● Online assistant</span>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chatbot"
            >
              ×
            </button>
          </div>

          <div className="revo-chat-messages">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={
                  msg.role === "user"
                    ? "revo-message user-message"
                    : "revo-message ai-message"
                }
              >
                <div>{msg.content}</div>

                {msg.role === "assistant" && (
                  <button
                    type="button"
                    className="revo-speak-button"
                    onClick={() => speakText(msg.content, index)}
                    aria-label={
                      speakingIndex === index
                        ? "Stop speaking"
                        : "Listen to response"
                    }
                  >
                    {speakingIndex === index ? "⏹ Stop" : "🔊 Listen"}
                  </button>
                )}
              </div>
            ))}

            {loading && (
              <div className="revo-message ai-message">
                REVO AI is thinking...
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form className="revo-chat-input" onSubmit={sendMessage}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              disabled={loading}
              maxLength={4000}
            />

            <button type="submit" disabled={loading || !input.trim()}>
              ➤
            </button>
          </form>

          <div className="revo-chat-note">
            AI responses may be inaccurate. Verify important insurance
            information before making decisions.
          </div>
        </section>
      )}

      <button
        type="button"
        className="revo-chat-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? "Close REVO AI" : "Open REVO AI"}
      >
        {isOpen ? "×" : "✦"}
      </button>

      <style>{`
        .revo-chatbot {
          position: fixed;
          right: 24px;
          bottom: 24px;
          z-index: 9999;
          font-family: inherit;
        }

        .revo-chat-toggle {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          border: none;
          background: #ea580c;
          color: white;
          font-size: 30px;
          cursor: pointer;
          box-shadow: 0 5px 25px rgba(0,0,0,.2);
        }

        .revo-chat-window {
          width: 360px;
          height: 490px;
          max-height: calc(100vh - 120px);
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 18px;
          box-shadow: 0 12px 45px rgba(0,0,0,.18);
          margin-bottom: 16px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          color: #172033;
        }

        .revo-chat-header {
          background: #172b43;
          color: white;
          padding: 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .revo-chat-header strong {
          display: block;
          font-size: 17px;
        }

        .revo-chat-header span {
          display: block;
          font-size: 11px;
          color: #a7f3d0;
          margin-top: 5px;
        }

        .revo-chat-header button {
          background: transparent;
          border: none;
          color: white;
          font-size: 25px;
          cursor: pointer;
        }

        .revo-chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: #f8fafc;
        }

        .revo-message {
          max-width: 85%;
          padding: 12px 14px;
          border-radius: 14px;
          font-size: 13px;
          line-height: 1.6;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .ai-message {
          align-self: flex-start;
          background: white;
          border: 1px solid #e5e7eb;
        }

        .user-message {
          align-self: flex-end;
          background: #ea580c;
          color: white;
        }

        .revo-speak-button {
          margin-top: 9px;
          padding: 5px 9px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #fff7ed;
          color: #c2410c;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        }

        .revo-speak-button:hover {
          background: #ffedd5;
        }

        .revo-chat-input {
          display: flex;
          gap: 8px;
          padding: 12px;
          border-top: 1px solid #e5e7eb;
        }

        .revo-chat-input input {
          flex: 1;
          min-width: 0;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          padding: 12px;
          outline: none;
          font-size: 13px;
        }

        .revo-chat-input button {
          width: 42px;
          border: none;
          border-radius: 10px;
          background: #ea580c;
          color: white;
          cursor: pointer;
          font-size: 19px;
        }

        .revo-chat-input button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .revo-chat-note {
          text-align: center;
          padding: 7px;
          font-size: 9px;
          color: #64748b;
          background: white;
        }

        @media(max-width: 480px) {
          .revo-chatbot {
            right: 14px;
            bottom: 14px;
          }

          .revo-chat-window {
            width: calc(100vw - 28px);
            height: min(490px, calc(100vh - 110px));
          }
        }
      `}</style>
    </div>
  );
}

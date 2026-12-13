import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bot, Send, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { normalizeBrandText } from "@/lib/brandText";

type Msg = { role: "user" | "assistant"; content: string };

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const CHAT_URL = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/customer-assistant` : null;

interface AssistantWorker {
  name?: string;
  skill?: string;
  location?: string;
  status?: string;
  experience?: number;
}

const KEYWORD_SKILL_MAP: Array<{ keywords: string[]; skill: string }> = [
  { keywords: ["pipe", "tap", "leak", "plumb", "water", "sink", "bathroom", "drain"], skill: "Plumber" },
  { keywords: ["fan", "light", "wire", "switch", "electric", "power", "inverter", "socket"], skill: "Electrician" },
  { keywords: ["wood", "door", "furniture", "table", "chair", "cabinet", "carpent"], skill: "Carpenter" },
  { keywords: ["clean", "wash", "sanitize", "housekeeping", "sweep", "mop"], skill: "Cleaner" },
  { keywords: ["paint", "wall", "color", "whitewash"], skill: "Painter" },
  { keywords: ["mason", "brick", "cement", "tile", "plaster", "floor"], skill: "Mason" },
  { keywords: ["ac", "air condition", "cooling", "fridge", "refrigerator"], skill: "AC Repair" },
  { keywords: ["car", "bike", "vehicle", "engine", "mechanic", "brake", "repair"], skill: "Mechanic" },
];

function buildLocalCustomerReply(
  query: string,
  workers: AssistantWorker[],
  customerName?: string
): string {
  const q = query.trim().toLowerCase();
  if (/^(hi|hello|hey|namaste|good\s*(morning|afternoon|evening))[\s!.,?]*$/i.test(q)) {
    const greetingName = customerName ? ` ${customerName}` : "";
    return `Hello${greetingName}! 😊 Welcome to KaarmikSetu.\n\nI'm here to help you find the right worker for any job you need. Whether it's a leaking pipe, a fan repair, or painting your house, I've got you covered!\n\n**How can I help you today?** Just tell me what work you need done.`;
  }

  const matchedEntry = KEYWORD_SKILL_MAP.find((entry) =>
    entry.keywords.some((kw) => q.includes(kw))
  );
  const targetSkill = matchedEntry?.skill;

  const matching = workers.filter((w) => {
    const skillText = (w.skill || "").toLowerCase();
    const locText = (w.location || "").toLowerCase();
    if (targetSkill && skillText.includes(targetSkill.toLowerCase())) return true;
    return q.split(/\s+/).some((word) => word.length > 2 && (skillText.includes(word) || locText.includes(word)));
  });

  if (matching.length > 0) {
    const top = matching.slice(0, 3);
    const listText = top
      .map(
        (w, i) =>
          `${i + 1}. **${w.name || "Worker"}** — ${w.skill || "Worker"}${w.location ? ` in ${w.location}` : ""} (${w.status || "available"})`
      )
      .join("\n");
    return `Here are workers who can help${targetSkill ? ` with **${targetSkill}**` : ""}:\n${listText}\n\nTap any worker card on your dashboard to **Message** or **Call** them directly.`;
  }

  return `You can search by work (like **Plumber**, **Electrician**, **Carpenter**, **Painter**, **Mason**, **AC Repair**, or **Cleaner**) in the Search Workers box on your dashboard, then tap **Message** or **Call** directly on a worker's card.`;
}

interface CustomerContextPayload {
  name?: string;
  location?: string;
  workers?: AssistantWorker[];
}

async function streamChat({
  messages, customerContext, onDelta, onDone, onError,
}: {
  messages: Msg[]; customerContext: CustomerContextPayload;
  onDelta: (text: string) => void; onDone: () => void; onError: (msg: string) => void;
}) {
  if (!CHAT_URL) {
    const latestUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
    const workers = Array.isArray(customerContext?.workers) ? (customerContext.workers as AssistantWorker[]) : [];
    onDelta(buildLocalCustomerReply(latestUserMsg, workers, customerContext?.name));
    onDone();
    return;
  }
  const resp = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ messages, customerContext }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ error: "Request failed" }));
    onError(err.error || "Something went wrong");
    return;
  }

  if (!resp.body) { onError("No response received"); return; }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let streamDone = false;

  while (!streamDone) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx: number;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      let line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (line.startsWith(":") || line.trim() === "") continue;
      if (!line.startsWith("data: ")) continue;
      const json = line.slice(6).trim();
      if (json === "[DONE]") { streamDone = true; break; }
      try {
        const parsed = JSON.parse(json);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) onDelta(content);
      } catch {
        buffer = line + "\n" + buffer;
        break;
      }
    }
  }

  if (buffer.trim()) {
    for (let raw of buffer.split("\n")) {
      if (!raw) continue;
      if (raw.endsWith("\r")) raw = raw.slice(0, -1);
      if (!raw.startsWith("data: ")) continue;
      const json = raw.slice(6).trim();
      if (json === "[DONE]") continue;
      try {
        const parsed = JSON.parse(json);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) onDelta(content);
      } catch { /* ignore */ }
    }
  }

  onDone();
}

interface CustomerAssistantChatProps {
  workers: AssistantWorker[];
}

const CustomerAssistantChat = ({ workers }: CustomerAssistantChatProps) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: `Hi ${user?.name?.split(" ")[0] || "there"}! 👋 I'm your KaarmikSetu assistant. Tell me what work you need done — I'll help you find the right worker nearby!\n\nExamples:\n- "My fan is not working"\n- "Water leaking from pipe"\n- "Need a carpenter for furniture"` },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const userMsg: Msg = { role: "user", content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    let assistantSoFar = "";
    const upsertAssistant = (chunk: string) => {
      assistantSoFar = normalizeBrandText(assistantSoFar + chunk);
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant" && prev.length > 1 && prev[prev.length - 2]?.role === "user") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      await streamChat({
        messages: [...messages, userMsg].filter(m => m !== messages[0]),
        customerContext: {
          name: user?.name,
          location: user?.location,
          workers: workers.map(w => ({
            name: w.name,
            skill: w.skill,
            location: w.location,
            status: w.status,
            experience: w.experience,
          })),
        },
        onDelta: (chunk) => upsertAssistant(chunk),
        onDone: () => setIsLoading(false),
        onError: (msg) => { toast.error(msg); setIsLoading(false); },
      });
    } catch (e) {
      console.error(e);
      toast.error("Failed to get response");
      setIsLoading(false);
    }
  };

  const renderContent = (text: string) => {
    return text.split("\n").map((line, i) => {
      let processed = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      if (processed.startsWith("- ") || processed.startsWith("* ")) {
        processed = `<span class="text-primary">•</span> ${processed.slice(2)}`;
      }
      const numMatch = processed.match(/^(\d+)\.\s/);
      if (numMatch) {
        processed = `<span class="text-primary font-semibold">${numMatch[1]}.</span> ${processed.slice(numMatch[0].length)}`;
      }
      return (
        <p key={i} className={`${line === "" ? "h-2" : ""}`} dangerouslySetInnerHTML={{ __html: processed }} />
      );
    });
  };

  return (
    <>
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            aria-label="Open Find Worker Assistant"
            initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-20 right-4 md:right-6 z-40 w-14 h-14 rounded-2xl md:rounded-full gradient-primary text-primary-foreground shadow-lg flex items-center justify-center hover:shadow-xl transition-shadow"
          >
            <Bot className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] sm:w-96 h-[480px] max-h-[76vh] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center">
                  <Bot className="w-4 h-4 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-heading font-semibold text-foreground text-sm">{t("assistant.customerTitle")}</h3>
                  <p className="text-[10px] text-green-500">{t("assistant.onlineStatus")}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    m.role === "user"
                      ? "gradient-primary text-primary-foreground rounded-br-md"
                      : "bg-muted text-foreground rounded-bl-md"
                  }`}>
                    <div className="space-y-1">{renderContent(m.content)}</div>
                  </div>
                </div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === "user" && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-border bg-card">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex gap-2"
              >
                <Input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder={t("assistant.customerPlaceholder")}
                  className="flex-1 rounded-full text-sm"
                  disabled={isLoading}
                />
                <Button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="gradient-primary text-primary-foreground rounded-full w-9 h-9 p-0"
                  size="icon"
                  aria-label="Send message"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </form>
              <p className="text-[10px] text-muted-foreground text-center mt-1.5">{t("assistant.disclaimer")}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default CustomerAssistantChat;

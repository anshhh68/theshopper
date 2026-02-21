"use client";

import { useState, useRef, useEffect } from "react";
import { RealProduct, ChatMessage } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, ShoppingBag, Sparkles, ExternalLink, Bot, User, RefreshCw, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Font Helper ───────────────────────────────────────────────────────────
const mono = "font-[family-name:var(--font-geist-mono)]";

// ─── Sub-components ────────────────────────────────────────────────────────
function ProductCarousel({ products }: { products: RealProduct[] }) {
    return (
        <div className="flex gap-4 overflow-x-auto pb-4 pt-2 scrollbar-none snap-x">
            {products.map((product) => (
                <a
                    key={product.buy_link}
                    href={product.buy_link}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-shrink-0 w-64 snap-center bg-white/[0.04] backdrop-blur-md border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/[0.15] transition-all rounded-2xl p-4 flex flex-col gap-3 group relative overflow-hidden"
                >
                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <ExternalLink className="w-4 h-4 text-white/50" />
                    </div>

                    <div className="aspect-[4/3] w-full rounded-xl bg-white/[0.02] flex items-center justify-center overflow-hidden border border-white/[0.05]">
                        {product.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={product.image}
                                alt={product.title}
                                className="w-full h-full object-contain mix-blend-screen p-2"
                                loading="lazy"
                            />
                        ) : (
                            <ShoppingBag className="w-8 h-8 text-white/20" />
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5 flex-1 justify-between">
                        <div>
                            <h4 className="text-white/90 font-medium text-[13px] leading-snug line-clamp-2">
                                {product.title}
                            </h4>
                            <p className={cn("text-white/50 text-[11px] mt-1", mono)}>
                                {product.source}
                            </p>
                        </div>

                        <div className="flex items-end justify-between mt-2">
                            <span className={cn("text-emerald-400 font-semibold text-base", mono)}>
                                {product.price_raw}
                            </span>
                            <div className="flex items-center gap-1">
                                <span className="text-amber-400 text-[10px]">★</span>
                                <span className={cn("text-white/60 text-[11px]", mono)}>{product.rating}</span>
                            </div>
                        </div>
                    </div>
                </a>
            ))}
        </div>
    );
}

export default function ChatPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [model, setModel] = useState("gemini-3-pro-preview");
    const [isLoading, setIsLoading] = useState(false);
    const endOfMessagesRef = useRef<HTMLDivElement>(null);

    // Load history or initialize with greeting
    useEffect(() => {
        const saved = localStorage.getItem("shopai_chat_history");
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.length > 0) {
                    setMessages(parsed);
                    return;
                }
            } catch (e) {
                console.error("Failed to load chat history:", e);
            }
        }

        setMessages([
            {
                id: "greeting",
                role: "assistant",
                content: "Hi! I'm ShopAI. I can help you find products that match your needs. Need boxing gloves, headphones, or maybe a new phone? Tell me what you're looking for and your budget.",
                timestamp: new Date(),
            }
        ]);
    }, []);

    // Save history specifically when messages update
    useEffect(() => {
        if (messages.length > 0) {
            localStorage.setItem("shopai_chat_history", JSON.stringify(messages));
        }
    }, [messages]);

    // Scroll to bottom
    useEffect(() => {
        endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userText = input.trim();
        setInput("");

        const newUserMsg: ChatMessage = {
            id: Date.now().toString(),
            role: "user",
            content: userText,
            timestamp: new Date(),
        };

        const updatedMessages = [...messages, newUserMsg];
        setMessages(updatedMessages);
        setIsLoading(true);

        try {
            // Create request payload (strip out UI-only fields)
            const payload = {
                messages: updatedMessages.map(m => ({
                    role: m.role,
                    content: m.content
                })),
                model: model
            };

            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to fetch response");
            }

            const newAssistantMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: data.text,
                products: data.products || undefined,
                timestamp: new Date(),
            };

            setMessages(prev => [...prev, newAssistantMsg]);
        } catch (err) {
            console.error(err);
            const errorMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: "I'm having a little trouble connecting right now. Could you please try again?",
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] text-white selection:bg-white/20 flex flex-col items-center">
            {/* Background elements */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
                <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-[100%] bg-blue-500/10 blur-[120px]" />
                <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-[100%] bg-purple-500/10 blur-[120px]" />
            </div>

            <main className="flex-1 w-full max-w-4xl flex flex-col relative z-10 px-4 pt-8 pb-32">
                {/* Header */}
                <header className="flex items-center justify-between py-4 mb-8 border-b border-white/[0.05]">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center">
                            <Sparkles className="w-4 h-4" />
                        </div>
                        <h1 className="text-xl font-medium tracking-tight">ShopAI</h1>
                    </div>
                    <div className="flex items-center gap-4">
                        <select
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            className={cn("bg-white/[0.05] border border-white/[0.1] text-xs px-2 py-1 rounded-md focus:outline-none focus:ring-1 focus:ring-white/20 text-white/70 appearance-none cursor-pointer", mono)}
                        >
                            <option value="gemini-3-pro-preview" className="bg-zinc-900">Gemini 3 Pro</option>
                            <option value="gemini-2.5-flash" className="bg-zinc-900">Gemini 2.5 Flash</option>
                            <option value="gemini-1.5-flash" className="bg-zinc-900">Gemini 1.5 Flash</option>
                        </select>
                        <button
                            onClick={async () => {
                                try {
                                    const res = await fetch("/api/check-config");
                                    const data = await res.json();
                                    alert(`API Config Check:\n\nGemini Key: ${data.config.GEMINI_API_KEY.isSet ? "Configured ✔️" : "Missing ❌"} (${data.config.GEMINI_API_KEY.prefix})\nRapidAPI Key: ${data.config.RAPIDAPI_KEY.isSet ? "Configured ✔️" : "Missing ❌"} (${data.config.RAPIDAPI_KEY.prefix})`);
                                } catch (e) {
                                    console.error("Config check failed:", e);
                                    alert("Failed to check config");
                                }
                            }}
                            className={cn("text-[10px] text-white/40 hover:text-white transition-colors tracking-widest uppercase flex items-center gap-1.5", mono)}
                        >
                            <Settings className="w-3 h-3" />
                            Check Config
                        </button>
                        <button
                            onClick={() => {
                                localStorage.removeItem("shopai_chat_history");
                                setMessages([{
                                    id: "greeting",
                                    role: "assistant",
                                    content: "Hi! I'm ShopAI. I can help you find products that match your needs. Need boxing gloves, headphones, or maybe a new phone? Tell me what you're looking for and your budget.",
                                    timestamp: new Date(),
                                }]);
                            }}
                            className={cn("text-[10px] text-white/40 hover:text-white transition-colors tracking-widest uppercase flex items-center gap-1.5", mono)}
                        >
                            <RefreshCw className="w-3 h-3" />
                            Restart
                        </button>
                        <span className={cn("text-[10px] text-white/40 tracking-widest uppercase", mono)}>
                            Beta
                        </span>
                    </div>
                </header >

                {/* Chat Area */}
                < div className="flex-1 flex flex-col gap-6" >
                    <AnimatePresence initial={false}>
                        {messages.map((message) => (
                            <motion.div
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                key={message.id}
                                className={cn(
                                    "flex flex-col max-w-[85%]",
                                    message.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                                )}
                            >
                                <div className="flex items-end gap-2 mb-1">
                                    {message.role === "assistant" && (
                                        <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center shrink-0 mb-1">
                                            <Bot className="w-3.5 h-3.5 text-white/70" />
                                        </div>
                                    )}

                                    <div
                                        className={cn(
                                            "px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed relative",
                                            message.role === "user"
                                                ? "bg-white text-black rounded-br-sm"
                                                : "bg-white/[0.05] border border-white/[0.05] text-white/90 rounded-bl-sm backdrop-blur-sm"
                                        )}
                                    >
                                        {message.content}
                                    </div>

                                    {message.role === "user" && (
                                        <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0 mb-1">
                                            <User className="w-3.5 h-3.5 text-white" />
                                        </div>
                                    )}
                                </div>

                                {message.products && message.products.length > 0 && (
                                    <div className="mt-3 ml-8 w-[calc(100vw-3rem)] max-w-[800px]">
                                        <ProductCarousel products={message.products} />
                                    </div>
                                )}
                            </motion.div>
                        ))}
                    </AnimatePresence>

                    {
                        isLoading && (
                            <motion.div
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mr-auto items-start flex items-center gap-3"
                            >
                                <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                                    <Bot className="w-3.5 h-3.5 text-white/70" />
                                </div>
                                <div className="px-5 py-4 rounded-2xl bg-white/[0.03] border border-white/[0.05] rounded-bl-sm backdrop-blur-sm flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                                    <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                                    <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                                </div>
                            </motion.div>
                        )
                    }

                    <div ref={endOfMessagesRef} />
                </div >
            </main >

            {/* Input Area */}
            < div className="fixed bottom-0 left-0 w-full bg-gradient-to-t from-[#050505] via-[#050505] to-transparent pt-12 pb-8 px-4 z-20" >
                <div className="max-w-3xl mx-auto relative">
                    <form
                        onSubmit={handleSubmit}
                        className="relative flex items-end bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl rounded-3xl p-2 transition-all focus-within:bg-white/[0.05] focus-within:border-white/[0.15]"
                    >
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSubmit(e);
                                }
                            }}
                            placeholder="Ask for 'noise cancelling headphones under 5000'..."
                            className="w-full bg-transparent text-white placeholder-white/30 px-4 py-3.5 max-h-[150px] min-h-[52px] resize-none focus:outline-none rounded-2xl"
                            rows={1}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="shrink-0 m-1 w-10 h-10 rounded-full bg-white text-black flex items-center justify-center disabled:opacity-50 disabled:bg-white/10 disabled:text-white transition-all hover:scale-105 active:scale-95"
                        >
                            <ArrowUp className="w-5 h-5" />
                        </button>
                    </form>
                    <div className="text-center mt-3">
                        <p className={cn("text-[10px] text-white/30 uppercase tracking-widest", mono)}>
                            ShopAI can make mistakes. Verify pricing on the retailer site.
                        </p>
                    </div>
                </div>
            </div >
        </div >
    );
}

"use client";

import Link from "next/link";
import { ArrowRight, Bot, Sparkles, ShoppingBag, Zap } from "lucide-react";
import { motion } from "framer-motion";

const mono = "font-[family-name:var(--font-geist-mono)]";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-white/20 overflow-hidden relative font-sans">
      {/* Dynamic Background Elements */}
      <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.15, 0.1] }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] rounded-[100%] bg-blue-500/20 blur-[150px]"
        />
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut", delay: 5 }}
          className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-[100%] bg-purple-500/20 blur-[150px]"
        />
      </div>

      <main className="relative z-10 max-w-6xl mx-auto px-6 pt-12 pb-24 min-h-screen flex flex-col">
        {/* Navigation */}
        <nav className="flex items-center justify-between mb-24">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.2)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-xl font-semibold tracking-tight">ShopAI</span>
          </div>

          <div className="flex items-center gap-6">
            <Link
              href="/chat"
              className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 hover:border-white/30 backdrop-blur-md transition-all text-sm font-medium"
            >
              Sign In
            </Link>
          </div>
        </nav>

        {/* Hero Section */}
        <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-16">

          {/* Left Text */}
          <div className="flex-1 max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.08] backdrop-blur-md mb-8">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className={`text-[11px] uppercase tracking-widest text-white/70 ${mono}`}>Next-Gen Shopping</span>
              </div>

              <h1 className="text-6xl md:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
                Meet your new <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-white">AI Shopper.</span>
              </h1>

              <p className="text-lg text-white/50 leading-relaxed mb-10 max-w-lg">
                ShopAI understands your needs, analyzes real-time data, and finds the perfect products. No more scrolling forever—just chat and get exactly what you want.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <Link
                  href="/chat"
                  className="group relative flex items-center justify-center gap-3 px-8 py-4 w-full sm:w-auto rounded-full bg-white text-black font-semibold text-[15px] hover:scale-105 transition-all shadow-[0_0_40px_rgba(255,255,255,0.3)]"
                >
                  Start Chatting
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
                <div className={`text-xs text-white/40 uppercase tracking-widest px-4 ${mono}`}>
                  No credit card required
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right Visual (Glassmorphic Card showing a mock chat) */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex-1 w-full max-w-md relative"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-purple-500/20 rounded-[2rem] blur-2xl" />
            <div className="relative bg-white/[0.03] border border-white/[0.1] backdrop-blur-2xl rounded-[2rem] p-6 shadow-2xl overflow-hidden">
              {/* Fake UI Header */}
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/[0.05]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                    <Bot className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <div className="font-medium text-sm">ShopAI Agent</div>
                    <div className={`text-[10px] text-emerald-400 ${mono}`}>Online</div>
                  </div>
                </div>
              </div>

              {/* Fake Messages */}
              <div className="flex flex-col gap-4 mb-6">
                <div className="self-end bg-white text-black px-4 py-3 rounded-2xl rounded-tr-sm text-sm">
                  Find me noise cancelling headphones under ₹10,000 for work.
                </div>
                <div className="self-start bg-white/10 border border-white/5 backdrop-blur-md text-white px-4 py-3 rounded-2xl rounded-tl-sm text-sm max-w-[90%]">
                  Sure! I found 3 great options that block out office noise perfectly. The Sony MDR-760 stands out for its mic quality...
                </div>
              </div>

              {/* Fake Product Card inside the chat */}
              <div className="bg-white/[0.05] border border-white/[0.1] rounded-xl p-4 flex gap-4 backdrop-blur-md">
                <div className="w-16 h-16 rounded-lg bg-black/40 flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6 text-white/50" />
                </div>
                <div className="flex flex-col justify-center gap-1">
                  <div className="text-sm font-medium leading-tight">Sony Noise Cancelling Over-Ear</div>
                  <div className={`text-emerald-400 font-medium text-xs ${mono}`}>₹8,999</div>
                  <div className="text-white/40 text-[10px]">Amazon • ⭐ 4.6</div>
                </div>
              </div>

            </div>

            {/* Floating Badges */}
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-6 top-1/4 bg-white/10 border border-white/20 backdrop-blur-xl rounded-2xl p-4 flex items-center gap-3 shadow-xl"
            >
              <Zap className="w-5 h-5 text-amber-400" />
              <div className="flex flex-col">
                <span className="text-xs font-semibold">Real-time Data</span>
                <span className={`text-[9px] text-white/50 ${mono}`}>Flipkart & Amazon</span>
              </div>
            </motion.div>
          </motion.div>

        </div>
      </main>
    </div>
  );
}

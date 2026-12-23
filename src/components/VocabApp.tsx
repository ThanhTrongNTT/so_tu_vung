"use client";

import { useRef, useState } from "react";
import { classifyInput } from "@/lib/classify";
import { lookupDictionary, pickExamples, type DictionaryEntry } from "@/lib/dictionary";
import { resolveLemma, type Lemma } from "@/lib/lemma";
import { isDue } from "@/lib/srs";
import { translateLookup, TranslateQuotaError } from "@/lib/translate";
import { normalizeWord, useToday, useWords } from "@/lib/word-store";
import LookupPanel, { type LookupState, type TranslationState } from "./LookupPanel";
import ReviewPanel from "./ReviewPanel";
import { SECTIONS, useSectionNav } from "./useSectionNav";
import WordList from "./WordList";

export default function VocabApp() {
  const words = useWords();
  const today = useToday();
  const [query, setQuery] = useState("");
  const [lookup, setLookup] = useState<LookupState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const { active, goTo } = useSectionNav();

  async function search(raw: string) {
    const word = normalizeWord(raw);
    if (!word) return;
    const text = raw.trim().replace(/\s+/g, " "); // giữ chữ hoa cho câu, dịch sẽ tự nhiên hơn
    const kind = classifyInput(text);
    setQuery(text);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLookup({ status: "loading", word });

    let entry: DictionaryEntry | null = null;
    let offline = false;
    if (kind !== "sentence") {
      try {
        entry = await lookupDictionary(word, ctrl.signal);
      } catch {
        // mất mạng hoặc từ điển lỗi: vẫn chia động từ được, chỉ thiếu phiên âm và ví dụ
        offline = true;
      }
    }
    // "walked" -> "walk": tìm từ gốc để chia cho đúng
    let lemma: Lemma | null = null;
    if (kind !== "sentence") {
      try {
        lemma = await resolveLemma(word, entry, ctrl.signal);
      } catch {
        lemma = null;
      }
    }
    if (ctrl.signal.aborted) return;
    // hiện kết quả từ điển ngay, phần dịch tiếng Việt điền vào sau
    setLookup({ status: "done", word, text, kind, entry, lemma, offline, translation: { status: "loading" } });

    let translation: TranslationState;
    try {
      const data =
        kind === "sentence"
          ? await translateLookup(text, [], ctrl.signal, "sentence")
          : await translateLookup(word, entry ? pickExamples(entry) : [], ctrl.signal);
      translation = { status: "done", data };
    } catch (e) {
      translation = {
        status: "error",
        message: e instanceof TranslateQuotaError ? e.message : "Không dịch được lúc này",
      };
    }
    if (ctrl.signal.aborted) return;
    setLookup((prev) => (prev.status === "done" && prev.word === word ? { ...prev, translation } : prev));
  }

  function openWord(word: string) {
    void search(word);
    goTo("tra-tu");
  }

  const dueCount = today ? words.filter((w) => isDue(w, today)).length : 0;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-[10px] bg-accent">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" />
                <path d="M8 7h8M8 11h6" />
              </svg>
            </div>
            <span className="font-display text-xl font-bold">Sổ từ vựng</span>
          </div>
          <nav aria-label="Điều hướng chính" className="-mx-3.5 flex basis-full flex-wrap gap-1 text-sm sm:mx-0 sm:flex-1 sm:basis-auto">
            {SECTIONS.map((s) => {
              const isActive = active === s.id;
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(s.id);
                  }}
                  className={`relative flex items-center gap-2 rounded-lg px-3.5 py-2.5 transition-colors ${
                    isActive
                      ? "bg-accent-soft font-semibold text-accent"
                      : "font-medium text-[#4a5163] hover:bg-canvas hover:text-ink"
                  }`}
                >
                  {s.label}
                  {s.id === "on-tap" && dueCount > 0 && (
                    <span className="rounded-full bg-[#c2410c] px-2 py-0.5 text-xs font-bold text-white">{dueCount}</span>
                  )}
                  {isActive && (
                    <span aria-hidden="true" className="absolute inset-x-3.5 -bottom-[15px] hidden h-[3px] rounded-full bg-accent sm:block" />
                  )}
                </a>
              );
            })}
          </nav>
          <p className="hidden text-[13px] text-muted lg:block">Dữ liệu lưu trên trình duyệt này</p>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1240px] flex-wrap items-start gap-6 px-6 pt-7 pb-12">
        <LookupPanel
          query={query}
          onQueryChange={setQuery}
          onSearch={search}
          lookup={lookup}
          words={words}
          today={today}
        />
        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
          <ReviewPanel words={words} today={today} />
          <WordList words={words} today={today} onOpen={openWord} />
        </aside>
      </main>
    </div>
  );
}

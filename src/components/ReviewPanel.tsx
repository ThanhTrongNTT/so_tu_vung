"use client";

import { useState } from "react";
import { getVerbForms } from "@/lib/conjugate";
import { findLemma } from "@/lib/lemma";
import { applyReview, INTERVALS, isDue, nextInterval, type ReviewResult } from "@/lib/srs";
import type { SavedWord } from "@/lib/types";
import { wordStore } from "@/lib/word-store";

export default function ReviewPanel({ words, today }: { words: SavedWord[]; today: string | null }) {
  const [revealed, setRevealed] = useState(false);
  const [doneCount, setDoneCount] = useState(0);

  const due = today
    ? words
        .filter((w) => isDue(w, today))
        .sort((a, b) => a.nextReview.localeCompare(b.nextReview) || a.createdAt.localeCompare(b.createdAt))
    : [];
  const current = due[0];
  const total = doneCount + due.length;
  const progress = total ? Math.round((doneCount / total) * 100) : 0;

  function answer(result: ReviewResult) {
    if (!current || !today) return;
    wordStore.replace(applyReview(current, result, today));
    setRevealed(false);
    setDoneCount((n) => n + 1);
  }

  const forms = current?.partOfSpeech?.includes("verb")
    ? getVerbForms(current.baseVerb ?? findLemma(current.word, null)?.base ?? current.word)
    : null;

  return (
    <section id="on-tap" tabIndex={-1} aria-label="Ôn hôm nay" className="flex outline-none scroll-mt-32 sm:scroll-mt-24 flex-col gap-4.5 rounded-2xl bg-ink p-6 text-white">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold">Ôn hôm nay</h2>
        <span className="text-[13px] text-[#c9ceda]">
          {total ? `${doneCount} / ${total} từ` : "0 từ"}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[#3a3f4e]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ ôn hôm nay">
        <div className="h-1.5 rounded-full bg-[#fb923c] transition-[width]" style={{ width: `${progress}%` }} />
      </div>

      {!current ? (
        <div className="rounded-xl bg-white/5 px-5 py-8 text-center text-[15px] text-[#dfe3ec]">
          {today === null
            ? "Đang tải…"
            : doneCount > 0
              ? "Xong hết từ cần ôn hôm nay. Mai quay lại nhé!"
              : "Chưa có từ nào cần ôn. Hãy tra và lưu vài từ mới."}
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center gap-2 rounded-xl bg-white px-5 py-7 text-center text-ink">
            <div className={`font-display font-bold break-words ${current.word.length > 24 ? "text-xl leading-snug" : "text-3xl"}`}>
              {current.word}
            </div>
            {current.phonetic && <div className="text-sm text-muted">{current.phonetic}</div>}
            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="mt-2.5 h-11 rounded-[10px] border border-dashed border-[#a9b1c2] px-4 text-sm text-[#4a5163] hover:bg-canvas"
              >
                {forms ? "Bấm để xem nghĩa và cách chia" : "Bấm để xem nghĩa"}
              </button>
            ) : (
              <div className="mt-2 flex w-full flex-col gap-2 text-left text-sm">
                <p className="text-base font-semibold">{current.meaningVi || <span className="font-normal text-muted">(chưa ghi nghĩa tiếng Việt)</span>}</p>
                {current.definitionEn && <p className="text-muted">{current.definitionEn}</p>}
                {forms && (
                  <p>
                    <span className="text-muted">Chia: </span>
                    {forms.base} – {forms.past} – {forms.participle}
                  </p>
                )}
                {current.examples[0] && (
                  <div>
                    <p className="italic">“{current.examples[0].en}”</p>
                    {current.examples[0].vi && <p className="text-muted">{current.examples[0].vi}</p>}
                  </div>
                )}
              </div>
            )}
          </div>

          {revealed && (
            <div className="grid grid-cols-3 gap-2">
              <AnswerButton tone="bad" label="Quên" hint={`ôn sau ${INTERVALS[0]} ngày`} onClick={() => answer("forgot")} />
              <AnswerButton tone="mid" label="Nhớ" hint={`ôn sau ${nextInterval(Math.max(current.intervalDays, INTERVALS[0]))} ngày`} onClick={() => answer("remembered")} />
              <AnswerButton tone="good" label="Đã thuộc" hint="ngừng nhắc" onClick={() => answer("mastered")} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

const TONES = {
  bad: "bg-bad-soft text-bad",
  mid: "bg-[#e0e7ff] text-accent",
  good: "bg-good-soft text-good",
};

function AnswerButton({ tone, label, hint, onClick }: { tone: keyof typeof TONES; label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-14 flex-col items-center justify-center rounded-[10px] px-1 text-sm font-semibold hover:brightness-95 ${TONES[tone]}`}>
      {label}
      <span className="text-[11px] font-medium">{hint}</span>
    </button>
  );
}

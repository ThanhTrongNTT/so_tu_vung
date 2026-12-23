"use client";

import { useState } from "react";
import { describeSchedule, isDue, resetWord } from "@/lib/srs";
import type { SavedWord } from "@/lib/types";
import { wordStore } from "@/lib/word-store";

type Filter = "all" | "learning" | "mastered";

export default function WordList({
  words,
  today,
  onOpen,
}: {
  words: SavedWord[];
  today: string | null;
  onOpen: (word: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const mastered = words.filter((w) => w.status === "mastered").length;
  const shown = words.filter((w) =>
    filter === "all" ? true : filter === "mastered" ? w.status === "mastered" : w.status !== "mastered",
  );

  function chipClass(w: SavedWord) {
    if (w.status === "mastered") return "bg-good-soft text-good";
    if (today && isDue(w, today)) return "bg-warm-soft text-warm";
    return "bg-accent-soft text-accent";
  }

  function exportJson() {
    const blob = new Blob([wordStore.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `so-tu-vung-${today ?? "backup"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section id="danh-sach" tabIndex={-1} aria-label="Từ đã lưu" className="flex outline-none scroll-mt-32 sm:scroll-mt-24 flex-col gap-3.5 rounded-2xl border border-line bg-white p-5.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">Từ đã lưu</h2>
        {words.length > 0 && (
          <button type="button" onClick={exportJson} className="text-[13px] font-semibold text-accent hover:underline">
            Sao lưu (.json)
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat value={words.length} label="tổng số" className="bg-canvas" />
        <Stat value={words.length - mastered} label="đang học" className="bg-warm-soft text-warm" />
        <Stat value={mastered} label="đã thuộc" className="bg-good-soft text-good" />
      </div>

      <div role="group" aria-label="Lọc danh sách" className="flex gap-1 rounded-lg bg-canvas p-1 text-[13px] font-semibold">
        {(
          [
            ["all", "Tất cả"],
            ["learning", "Đang học"],
            ["mastered", "Đã thuộc"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`flex-1 rounded-md py-2 ${filter === key ? "bg-white text-ink shadow-sm" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">
          {words.length === 0 ? "Chưa có từ nào. Tra một từ rồi bấm Lưu vào sổ từ." : "Không có từ nào ở mục này."}
        </p>
      ) : (
        <ul className="flex flex-col">
          {shown.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-2.5 border-t border-[#edf0f5] py-2.5">
              <button type="button" onClick={() => onOpen(w.word)} className="min-w-0 flex-1 text-left">
                <div className="truncate text-[15px] font-semibold hover:text-accent">{w.word}</div>
                <div className="truncate text-xs text-muted">{w.meaningVi || "(chưa ghi nghĩa)"}</div>
              </button>
              {today && (
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${chipClass(w)}`}>
                  {describeSchedule(w, today)}
                </span>
              )}
              {w.status === "mastered" && today && (
                <button
                  type="button"
                  onClick={() => wordStore.replace(resetWord(w, today))}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-accent hover:bg-accent-soft"
                >
                  Học lại
                </button>
              )}
              <button
                type="button"
                aria-label={`Xóa từ ${w.word}`}
                onClick={() => {
                  if (window.confirm(`Xóa “${w.word}” khỏi sổ từ?`)) wordStore.remove(w.id);
                }}
                className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-bad-soft hover:text-bad"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stat({ value, label, className }: { value: number; label: string; className: string }) {
  return (
    <div className={`rounded-[10px] p-2.5 ${className}`}>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

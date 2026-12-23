import { useSyncExternalStore } from "react";
import { todayKey } from "./srs";
import { isJunkTranslation } from "./translate";
import type { SavedWord } from "./types";

/**
 * Lưu từ vựng trong localStorage của trình duyệt.
 * Dữ liệu chỉ nằm trên trình duyệt này; sau này có thể thay bằng Supabase
 * mà không phải sửa giao diện, chỉ cần giữ nguyên các hàm bên dưới.
 */
const KEY = "so-tu-vung:words:v1";
const EMPTY: SavedWord[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: SavedWord[] = EMPTY;

/** Bỏ các mảnh nghĩa rác đã lỡ lưu từ bản dịch cũ, vd. "tÔM SÚ", "[object …]". */
function cleanMeaning(w: SavedWord): SavedWord {
  const parts = w.meaningVi.split(";").map((p) => p.trim().replace(/^[-–•*]\s*/, ""));
  const kept = parts.filter((p) => p && !isJunkTranslation(p));
  return kept.length === parts.length ? w : { ...w, meaningVi: kept.join("; ") };
}

function read(): SavedWord[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = Array.isArray(parsed) ? (parsed as SavedWord[]).map(cleanMeaning) : EMPTY;
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function write(words: SavedWord[]) {
  const raw = JSON.stringify(words);
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // hết dung lượng hoặc trình duyệt chặn: vẫn giữ trong bộ nhớ cho phiên này
  }
  cachedRaw = raw;
  cached = words;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // đồng bộ khi mở app ở nhiều tab
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Danh sách từ đã lưu, mới nhất lên đầu. Lúc render phía server luôn là []. */
export function useWords(): SavedWord[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const normalizeWord = (w: string) => w.trim().toLowerCase().replace(/\s+/g, " ");

export const wordStore = {
  find(word: string): SavedWord | undefined {
    const key = normalizeWord(word);
    return read().find((w) => w.word === key);
  },

  /** Thêm từ mới, hoặc cập nhật nghĩa / ví dụ nếu từ đã có (giữ nguyên lịch ôn). */
  save(data: Omit<SavedWord, "id" | "status" | "intervalDays" | "nextReview" | "createdAt">) {
    const words = read();
    const word = normalizeWord(data.word);
    const existing = words.find((w) => w.word === word);
    if (existing) {
      write(words.map((w) => (w.id === existing.id ? { ...w, ...data, word } : w)));
      return;
    }
    const fresh: SavedWord = {
      ...data,
      word,
      id: crypto.randomUUID(),
      status: "new",
      intervalDays: 0,
      nextReview: todayKey(),
      createdAt: new Date().toISOString(),
    };
    write([fresh, ...words]);
  },

  replace(updated: SavedWord) {
    write(read().map((w) => (w.id === updated.id ? updated : w)));
  },

  remove(id: string) {
    write(read().filter((w) => w.id !== id));
  },

  /** Xuất toàn bộ dữ liệu ra JSON để sao lưu. */
  exportJson(): string {
    return JSON.stringify(read(), null, 2);
  },
};

/** Ngày hôm nay (YYYY-MM-DD) chỉ tính trên trình duyệt; tự cập nhật khi qua ngày mới. */
export function useToday(): string | null {
  return useSyncExternalStore(
    (cb) => {
      const t = window.setInterval(cb, 60_000);
      return () => window.clearInterval(t);
    },
    todayKey,
    () => null,
  );
}

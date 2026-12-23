import type { SavedWord } from "./types";

/** Các mốc ôn lại (ngày). "Nhớ" sẽ đẩy từ lên mốc kế tiếp. */
export const INTERVALS = [1, 3, 7, 14, 30, 60];

export type ReviewResult = "forgot" | "remembered" | "mastered";

/** Ngày theo giờ máy, dạng YYYY-MM-DD. So sánh chuỗi = so sánh ngày. */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return toDateKey(new Date(y, m - 1, d + days));
}

/** Số ngày từ `from` đến `to` (âm nếu `to` ở quá khứ). */
export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function nextInterval(current: number): number {
  return INTERVALS.find((i) => i > current) ?? INTERVALS[INTERVALS.length - 1];
}

export function isDue(w: SavedWord, today: string): boolean {
  return w.status !== "mastered" && w.nextReview <= today;
}

/** Cập nhật một từ sau khi bấm Quên / Nhớ / Đã thuộc. */
export function applyReview(w: SavedWord, result: ReviewResult, today = todayKey()): SavedWord {
  if (result === "mastered") return { ...w, status: "mastered" };
  // "Nhớ" luôn xa hơn "Quên": từ mới nhớ được thì nhảy thẳng lên mốc 3 ngày
  const intervalDays =
    result === "forgot" ? INTERVALS[0] : nextInterval(Math.max(w.intervalDays, INTERVALS[0]));
  return { ...w, status: "learning", intervalDays, nextReview: addDays(today, intervalDays) };
}

/** Đưa từ đã thuộc quay lại vòng ôn từ đầu. */
export function resetWord(w: SavedWord, today = todayKey()): SavedWord {
  return { ...w, status: "learning", intervalDays: 0, nextReview: today };
}

/** Nhãn trạng thái ngắn, vd. "Ôn sau 3 ngày". */
export function describeSchedule(w: SavedWord, today: string): string {
  if (w.status === "mastered") return "Đã thuộc";
  const diff = daysBetween(today, w.nextReview);
  if (diff <= 0) return w.status === "new" ? "Mới · ôn hôm nay" : "Ôn hôm nay";
  if (diff === 1) return "Ôn ngày mai";
  return `Ôn sau ${diff} ngày`;
}

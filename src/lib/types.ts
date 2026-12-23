export type Example = { en: string; vi?: string };

export type WordStatus = "new" | "learning" | "mastered";

export type SavedWord = {
  id: string;
  word: string;
  phonetic?: string;
  partOfSpeech?: string; // vd. "verb, noun"
  meaningVi: string; // nghĩa tiếng Việt do bạn tự ghi
  definitionEn?: string; // định nghĩa tiếng Anh đầu tiên từ từ điển
  baseVerb?: string; // từ gốc nếu từ này là dạng đã chia, vd. "wrote" -> "write"
  examples: Example[];
  status: WordStatus;
  intervalDays: number; // khoảng cách ôn hiện tại (ngày)
  nextReview: string; // ngày ôn tiếp theo, dạng YYYY-MM-DD (giờ máy)
  createdAt: string; // ISO
};

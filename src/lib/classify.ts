import type { DictionaryEntry } from "./dictionary";

/**
 * Phân loại thứ bạn gõ vào để quyết định hiển thị gì:
 * - word: một từ                  -> tra từ điển, chia động từ nếu là động từ
 * - phrase: cụm 2–3 từ            -> tra từ điển; chỉ chia nếu là cụm động từ (give up, look after)
 * - sentence: câu (4 từ trở lên, hoặc có dấu câu) -> chỉ dịch
 */
export type InputKind = "word" | "phrase" | "sentence";

// Tiểu từ thường đi sau động từ trong cụm động từ
const PARTICLES = new Set([
  "about", "across", "after", "against", "ahead", "along", "apart", "around", "aside", "at",
  "away", "back", "by", "down", "for", "forth", "forward", "from", "in", "into", "of", "off",
  "on", "onto", "out", "over", "round", "through", "to", "together", "under", "up", "upon", "with",
]);

const SENTENCE_MIN_WORDS = 4;

export function tokenize(text: string): string[] {
  return text.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function classifyInput(text: string): InputKind {
  const tokens = tokenize(text);
  if (tokens.length >= SENTENCE_MIN_WORDS || /[.?!,;:"]/.test(text)) return "sentence";
  return tokens.length === 1 ? "word" : "phrase";
}

/** "give up", "look after", "put up with": từ đầu + toàn tiểu từ phía sau. */
export function looksLikePhrasalVerb(text: string): boolean {
  const [head, ...rest] = tokenize(text);
  return rest.length > 0 && /^[a-z]+$/.test(head) && rest.every((t) => PARTICLES.has(t));
}

export type VerbRole =
  | "primary" // chủ yếu là động từ: hiện bảng chia
  | "secondary" // chủ yếu là loại từ khác nhưng cũng dùng như động từ: cho phép mở bảng chia
  | "unknown" // không tra được từ điển: cho phép mở bảng chia nếu muốn
  | "none"; // không phải động từ: không hiện

/**
 * Động từ là "chính" khi nó có nhiều nghĩa nhất (hoặc bằng) trong từ điển.
 * vd. "write", "run" -> primary; "book", "water" -> secondary; "beautiful" -> none.
 */
export function verbRole(kind: InputKind, text: string, entry: DictionaryEntry | null): VerbRole {
  if (kind === "sentence") return "none";
  if (!entry) {
    if (kind === "phrase") return looksLikePhrasalVerb(text) ? "primary" : "none";
    return "unknown";
  }
  const verb = entry.meanings.find((m) => m.partOfSpeech === "verb");
  if (!verb) return "none";
  const maxOther = Math.max(
    0,
    ...entry.meanings.filter((m) => m.partOfSpeech !== "verb").map((m) => m.definitions.length),
  );
  return verb.definitions.length >= maxOther ? "primary" : "secondary";
}

const POS_VI: Record<string, string> = {
  verb: "động từ",
  noun: "danh từ",
  adjective: "tính từ",
  adverb: "trạng từ",
  pronoun: "đại từ",
  preposition: "giới từ",
  conjunction: "liên từ",
  interjection: "thán từ",
  determiner: "từ hạn định",
  article: "mạo từ",
  numeral: "số từ",
  phrase: "cụm từ",
  idiom: "thành ngữ",
  "phrasal verb": "cụm động từ",
  sentence: "câu",
};

export const posVi = (pos: string) => POS_VI[pos] ?? pos;

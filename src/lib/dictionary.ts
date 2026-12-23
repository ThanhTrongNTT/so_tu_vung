/**
 * Tra từ qua Free Dictionary API (https://dictionaryapi.dev):
 * miễn phí, không cần đăng ký hay API key. Trả về null nếu không có từ này.
 */
export type DictionaryMeaning = {
  partOfSpeech: string;
  definitions: { en: string; example?: string }[];
};

export type DictionaryEntry = {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryMeaning[];
};

type ApiEntry = {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech: string;
    definitions?: { definition: string; example?: string }[];
  }[];
};

export async function lookupDictionary(word: string, signal?: AbortSignal): Promise<DictionaryEntry | null> {
  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
    { signal },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Từ điển trả lỗi ${res.status}`);

  const entries = (await res.json()) as ApiEntry[];
  const phonetics = entries.flatMap((e) => e.phonetics ?? []);
  const merged = new Map<string, DictionaryMeaning>();

  for (const e of entries) {
    for (const m of e.meanings ?? []) {
      const target = merged.get(m.partOfSpeech) ?? { partOfSpeech: m.partOfSpeech, definitions: [] };
      for (const d of m.definitions ?? []) {
        target.definitions.push({ en: d.definition, example: d.example });
      }
      merged.set(m.partOfSpeech, target);
    }
  }

  return {
    word: entries[0]?.word ?? word,
    phonetic: entries.find((e) => e.phonetic)?.phonetic ?? phonetics.find((p) => p.text)?.text,
    audioUrl: phonetics.find((p) => p.audio)?.audio || undefined,
    meanings: [...merged.values()],
  };
}

/** Lấy tối đa `limit` câu ví dụ, ưu tiên nghĩa động từ. */
export function pickExamples(entry: DictionaryEntry, limit = 3): string[] {
  const ordered = [...entry.meanings].sort(
    (a, b) => Number(b.partOfSpeech === "verb") - Number(a.partOfSpeech === "verb"),
  );
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of ordered) {
    for (const d of m.definitions) {
      if (d.example && !seen.has(d.example)) {
        seen.add(d.example);
        out.push(d.example);
        if (out.length === limit) return out;
      }
    }
  }
  return out;
}

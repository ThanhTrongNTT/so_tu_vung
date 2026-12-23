import { getVerbForms } from "./conjugate";
import { lookupDictionary, type DictionaryEntry } from "./dictionary";
import { IRREGULAR_VERBS } from "./irregular-verbs";

/**
 * Tìm động từ gốc khi bạn gõ một dạng đã chia:
 *   wrote -> write, written -> write, walked -> walk, running -> run, goes -> go.
 */
export type Lemma = {
  base: string;
  formVi: string;
  /** Có khi bạn chia sai một động từ bất quy tắc, vd. "feeded": cách chia đúng là "fed / fed". */
  correction?: string;
};

const PAST_AND_PART = "quá khứ và phân từ II";

// dạng bất quy tắc -> động từ gốc
const IRREGULAR_REVERSE = new Map<string, Lemma>();
for (const [base, [past, participle]] of Object.entries(IRREGULAR_VERBS)) {
  const pasts = past.split("/");
  const parts = participle.split("/");
  for (const form of new Set([...pasts, ...parts])) {
    // bỏ qua dạng trùng chính nó (cut, put, become…) hoặc là một động từ gốc khác (lay, found…)
    if (form === base || IRREGULAR_VERBS[form] || IRREGULAR_REVERSE.has(form)) continue;
    const isPast = pasts.includes(form);
    const isPart = parts.includes(form);
    const formVi = isPast && isPart ? PAST_AND_PART : isPast ? "quá khứ (V2)" : "phân từ II (V3)";
    IRREGULAR_REVERSE.set(form, { base, formVi });
  }
}

const SPECIAL: Record<string, Lemma> = {
  am: { base: "be", formVi: "hiện tại (ngôi 1)" },
  is: { base: "be", formVi: "ngôi 3 số ít" },
  are: { base: "be", formVi: "hiện tại (số nhiều)" },
  has: { base: "have", formVi: "ngôi 3 số ít" },
  does: { base: "do", formVi: "ngôi 3 số ít" },
};

// "simple past tense and past participle of walk", "present participle of run"…
const DEFINITION_PATTERN =
  /\b(simple past|past tense|past participle|present participle|third-person singular|gerund)[a-z\s,-]*?\bof\s+(?:to\s+)?([a-z]+)\b/i;

function formViFromDefinition(def: string): string {
  const d = def.toLowerCase();
  const past = /simple past|past tense/.test(d);
  const pastPart = d.includes("past participle");
  if (past && pastPart) return PAST_AND_PART;
  if (past) return "quá khứ (V2)";
  if (pastPart) return "phân từ II (V3)";
  if (/present participle|gerund/.test(d)) return "V-ing";
  return "ngôi 3 số ít";
}

const hasVowel = (s: string) => /[aeiouy]/.test(s);
const isDoubled = (s: string) => s.length > 2 && s[s.length - 1] === s[s.length - 2];

/**
 * Các từ gốc có thể có theo quy tắc chia có quy tắc, đã kiểm tra ngược:
 * chia lại từ gốc đó phải ra đúng từ bạn gõ. vd. walked -> [walk, walke].
 */
export function regularCandidates(word: string): { base: string; formVi: string }[] {
  const w = word.toLowerCase();
  // bản thân đã là động từ gốc bất quy tắc (feed, speed, bring…): không đoán ngược
  if (IRREGULAR_VERBS[w]) return [];
  const raw: string[] = [];
  if (w.endsWith("ing")) {
    const s = w.slice(0, -3);
    if (isDoubled(s)) raw.push(s.slice(0, -1)); // running -> run (ưu tiên)
    raw.push(s, s + "e"); // walking -> walk, making -> make
    if (s.endsWith("y")) raw.push(s.slice(0, -1) + "ie"); // dying -> die
    if (s.endsWith("ck")) raw.push(s.slice(0, -1)); // panicking -> panic
  } else if (w.endsWith("ed")) {
    const s = w.slice(0, -2);
    if (isDoubled(s)) raw.push(s.slice(0, -1)); // stopped -> stop
    raw.push(s, s + "e"); // walked -> walk, hoped -> hope
    if (s.endsWith("i")) raw.push(s.slice(0, -1) + "y"); // studied -> study
    if (s.endsWith("ck")) raw.push(s.slice(0, -1)); // panicked -> panic
  } else if (w.endsWith("s") && !w.endsWith("ss")) {
    if (w.endsWith("ies")) raw.push(w.slice(0, -3) + "y"); // studies -> study
    raw.push(w.slice(0, -1)); // walks -> walk
    if (w.endsWith("es")) raw.push(w.slice(0, -2)); // watches -> watch
  }

  const out: { base: string; formVi: string }[] = [];
  for (const base of new Set(raw)) {
    if (base.length < 2 || !hasVowel(base) || base === w) continue;
    const f = getVerbForms(base);
    const has = (form: string) => form.split("/").includes(w);
    if (has(f.past) && has(f.participle)) out.push({ base, formVi: PAST_AND_PART });
    else if (has(f.past)) out.push({ base, formVi: "quá khứ (V2)" });
    else if (has(f.participle)) out.push({ base, formVi: "phân từ II (V3)" });
    else if (has(f.ing)) out.push({ base, formVi: "V-ing" });
    else if (has(f.third)) out.push({ base, formVi: "ngôi 3 số ít" });
  }
  return out;
}

/** Phần làm được ngay, không cần mạng: dạng bất quy tắc, am/is/are…, hoặc từ điển ghi rõ. */
export function findLemma(word: string, entry: DictionaryEntry | null): Lemma | null {
  const w = word.trim().toLowerCase();
  if (w.includes(" ")) {
    // cụm động từ: "gave up" -> "give up"
    const [head, ...rest] = w.split(" ");
    const lemma = findLemma(head, null);
    return lemma ? { ...lemma, base: [lemma.base, ...rest].join(" ") } : null;
  }

  const known = SPECIAL[w] ?? IRREGULAR_REVERSE.get(w);
  if (known) return known;

  const verbDefs = entry?.meanings.find((m) => m.partOfSpeech === "verb")?.definitions ?? [];
  for (const d of verbDefs.slice(0, 3)) {
    const m = d.en.match(DEFINITION_PATTERN);
    if (m && m[2].toLowerCase() !== w) return { base: m[2].toLowerCase(), formVi: formViFromDefinition(d.en) };
  }

  return null;
}

/**
 * Chia sai động từ bất quy tắc theo kiểu có quy tắc: feeded, goed, writed, runned, teached…
 * Chỉ dùng khi từ điển không có từ này (để không bắt nhầm "bed", "seed"…).
 */
export function wrongIrregularForm(word: string): Lemma | null {
  const w = word.trim().toLowerCase();
  if (!w.endsWith("ed")) return null;
  const s = w.slice(0, -2);
  const bases = [s, s + "e", isDoubled(s) ? s.slice(0, -1) : "", s.endsWith("i") ? s.slice(0, -1) + "y" : ""];
  for (const base of bases) {
    const irr = base && IRREGULAR_VERBS[base];
    if (!irr) continue;
    const [past, participle] = irr;
    if (past.split("/").includes(w) || participle.split("/").includes(w)) return null; // vẫn đúng (vd. burned)
    return { base, formVi: "quá khứ", correction: `${past} / ${participle}` };
  }
  return null;
}

const isVerbEntry = (e: DictionaryEntry | null) => !!e?.meanings.some((m) => m.partOfSpeech === "verb");

/**
 * Đầy đủ: thêm bước đoán theo quy tắc (-ed, -ing, -s) rồi hỏi từ điển xem
 * từ gốc nào thật sự là động từ. vd. walked -> walk (vì "walke" không có).
 */
export async function resolveLemma(
  word: string,
  entry: DictionaryEntry | null,
  signal?: AbortSignal,
): Promise<Lemma | null> {
  const w = word.trim().toLowerCase();
  const quick = findLemma(w, entry);
  if (quick) return quick;
  if (!entry && !w.includes(" ")) {
    const wrong = wrongIrregularForm(w);
    if (wrong) return wrong;
  }
  // từ điển nói đây không phải động từ (vd. "books" chỉ là danh từ số nhiều): thôi
  if (entry && !isVerbEntry(entry)) return null;

  if (w.includes(" ")) {
    const [head, ...rest] = w.split(" ");
    const lemma = await resolveLemma(head, null, signal);
    return lemma ? { ...lemma, base: [lemma.base, ...rest].join(" ") } : null;
  }

  const candidates = regularCandidates(w);
  if (candidates.length === 0) return null;

  const checks = await Promise.all(
    candidates.map((c) =>
      lookupDictionary(c.base, signal).then(
        (e) => isVerbEntry(e),
        () => null, // lỗi mạng: không biết
      ),
    ),
  );
  const confirmed = candidates.find((_, i) => checks[i] === true);
  if (confirmed) return confirmed;
  // từ điển không trả lời được: chỉ nhận khi chỉ có một khả năng
  if (checks.every((c) => c === null) && candidates.length === 1) return candidates[0];
  return null;
}

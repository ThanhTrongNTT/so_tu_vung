import { IRREGULAR_VERBS } from "./irregular-verbs";

/** 5 dạng của một động từ. Dạng có hai cách viết giữ dấu "/" (vd. "learned/learnt"). */
export type VerbForms = {
  base: string; // nguyên mẫu: write
  third: string; // ngôi 3 số ít: writes
  past: string; // quá khứ (V2): wrote
  participle: string; // phân từ II (V3): written
  ing: string; // V-ing: writing
  irregular: boolean;
};

export type TenseGroup = "present" | "past" | "future";
export type Aspect = "simple" | "continuous" | "perfect" | "perfectContinuous";

export type TenseRow = {
  group: TenseGroup;
  aspect: Aspect;
  nameVi: string; // vd. "Hiện tại hoàn thành"
  i: string; // chủ ngữ I
  she: string; // chủ ngữ She (ngôi 3 số ít)
};

const VOWELS = "aeiou";

// Động từ nhiều âm tiết có trọng âm ở âm cuối nên gấp đôi phụ âm: prefer -> preferred.
const DOUBLE_FINAL = new Set([
  "begin", "forbid", "forget", "upset", // bất quy tắc nhưng V-ing vẫn gấp đôi
  "abhor", "acquit", "admit", "allot", "annul", "commit", "compel", "confer",
  "control", "defer", "deter", "dispel", "embed", "emit", "equip", "excel",
  "expel", "extol", "format", "incur", "infer", "kidnap", "occur", "omit",
  "outwit", "overlap", "patrol", "permit", "prefer", "program", "propel",
  "rebel", "recur", "refer", "regret", "repel", "submit", "transfer",
  "transmit", "unplug",
]);

// Kết thúc bằng -c thì thêm -k: panic -> panicked, panicking.
const ADD_K = new Set(["panic", "picnic", "mimic", "traffic", "frolic"]);

const isVowel = (ch: string) => VOWELS.includes(ch);

function syllableCount(word: string): number {
  return (word.match(/[aeiouy]+/g) ?? []).length || 1;
}

/** Có gấp đôi phụ âm cuối không (stop -> stopped, plan -> planning). */
function shouldDouble(verb: string): boolean {
  if (DOUBLE_FINAL.has(verb)) return true;
  if (syllableCount(verb) !== 1) return false;
  const n = verb.length;
  if (n < 3) return false;
  const [a, b, c] = [verb[n - 3], verb[n - 2], verb[n - 1]];
  // phụ âm + 1 nguyên âm + phụ âm (không phải w, x, y); "qu" coi như phụ âm
  const aIsConsonant = !isVowel(a) || (a === "u" && verb[n - 4] === "q");
  return aIsConsonant && isVowel(b) && !isVowel(c) && !"wxy".includes(c);
}

const endsWithConsonantY = (v: string) =>
  v.length > 1 && v.endsWith("y") && !isVowel(v[v.length - 2]);

function thirdPerson(v: string): string {
  if (v === "have") return "has";
  if (v === "be") return "is";
  if (endsWithConsonantY(v)) return v.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh|o)$/.test(v)) return v + "es";
  return v + "s";
}

function pastRegular(v: string): string {
  if (ADD_K.has(v)) return v + "ked";
  if (v.endsWith("e")) return v + "d";
  if (endsWithConsonantY(v)) return v.slice(0, -1) + "ied";
  if (shouldDouble(v)) return v + v[v.length - 1] + "ed";
  return v + "ed";
}

function ingForm(v: string): string {
  if (v === "be") return "being";
  if (ADD_K.has(v)) return v + "king";
  if (v.endsWith("ie")) return v.slice(0, -2) + "ying"; // die -> dying
  if (v.endsWith("e") && !/(ee|ye|oe)$/.test(v)) return v.slice(0, -1) + "ing";
  if (shouldDouble(v)) return v + v[v.length - 1] + "ing";
  return v + "ing";
}

/**
 * Tính 5 dạng của động từ. Hỗ trợ cụm động từ: "give up" -> "gave up".
 */
export function getVerbForms(input: string): VerbForms {
  const cleaned = input.trim().toLowerCase().replace(/^to\s+/, "").replace(/\s+/g, " ");
  const [head, ...rest] = cleaned.split(" ");
  const tail = rest.length ? " " + rest.join(" ") : "";
  const irr = IRREGULAR_VERBS[head];

  const withTail = (form: string) =>
    form.split("/").map((f) => f + tail).join("/");

  return {
    base: cleaned,
    third: withTail(thirdPerson(head)),
    past: withTail(irr ? irr[0] : pastRegular(head)),
    participle: withTail(irr ? irr[1] : pastRegular(head)),
    ing: withTail(ingForm(head)),
    irregular: Boolean(irr),
  };
}

/** Dạng đầu tiên khi có nhiều cách viết: "learned/learnt" -> "learned". */
const first = (form: string) => form.split("/")[0];

const GROUP_VI: Record<TenseGroup, string> = {
  present: "Hiện tại",
  past: "Quá khứ",
  future: "Tương lai",
};
const ASPECT_VI: Record<Aspect, string> = {
  simple: "đơn",
  continuous: "tiếp diễn",
  perfect: "hoàn thành",
  perfectContinuous: "hoàn thành tiếp diễn",
};

/**
 * Ghép 12 thì cơ bản (dạng khẳng định) cho chủ ngữ I và She.
 */
export function conjugate(input: string): { forms: VerbForms; tenses: TenseRow[] } {
  const f = getVerbForms(input);
  const V = f.base;
  const V2 = first(f.past);
  const V3 = first(f.participle);
  const ing = f.ing;
  const isBe = V === "be" || V.startsWith("be ");
  const tail = V.includes(" ") ? V.slice(V.indexOf(" ")) : "";

  const row = (group: TenseGroup, aspect: Aspect, i: string, she: string): TenseRow => ({
    group,
    aspect,
    nameVi: `${GROUP_VI[group]} ${ASPECT_VI[aspect]}`,
    i: `I ${i}`,
    she: `She ${she}`,
  });

  return {
    forms: f,
    tenses: [
      row("present", "simple", isBe ? "am" + tail : V, f.third),
      row("present", "continuous", `am ${ing}`, `is ${ing}`),
      row("present", "perfect", `have ${V3}`, `has ${V3}`),
      row("present", "perfectContinuous", `have been ${ing}`, `has been ${ing}`),
      row("past", "simple", isBe ? "was" + tail : V2, isBe ? "was" + tail : V2),
      row("past", "continuous", `was ${ing}`, `was ${ing}`),
      row("past", "perfect", `had ${V3}`, `had ${V3}`),
      row("past", "perfectContinuous", `had been ${ing}`, `had been ${ing}`),
      row("future", "simple", `will ${V}`, `will ${V}`),
      row("future", "continuous", `will be ${ing}`, `will be ${ing}`),
      row("future", "perfect", `will have ${V3}`, `will have ${V3}`),
      row("future", "perfectContinuous", `will have been ${ing}`, `will have been ${ing}`),
    ],
  };
}

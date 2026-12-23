/**
 * Dịch Anh -> Việt bằng MyMemory (https://mymemory.translated.net):
 * miễn phí, không cần đăng ký hay key, gọi thẳng từ trình duyệt.
 * Tài khoản ẩn danh có hạn mức mỗi ngày; điền NEXT_PUBLIC_MYMEMORY_EMAIL
 * trong .env.local để được hạn mức cao hơn (không bắt buộc).
 *
 * Kết quả được lưu lại trong localStorage nên mỗi câu chỉ dịch một lần.
 */

export class TranslateQuotaError extends Error {
  constructor() {
    super("Đã hết lượt dịch miễn phí hôm nay");
  }
}

type ApiResponse = {
  responseStatus: number | string;
  responseData?: { translatedText?: string };
  matches?: { translation?: string; match?: number | string }[];
};

// v2: bản v1 có thể đã lưu bản dịch rác, nên bỏ đi và dịch lại
const CACHE_KEY = "so-tu-vung:translations:v2";
const OLD_CACHE_KEYS = ["so-tu-vung:translations:v1"];
const EMAIL = process.env.NEXT_PUBLIC_MYMEMORY_EMAIL;

function readCache(): Record<string, string> {
  try {
    OLD_CACHE_KEYS.forEach((k) => window.localStorage.removeItem(k));
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function writeCache(key: string, value: string) {
  try {
    const cache = readCache();
    cache[key] = value;
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // không lưu được cache thì lần sau dịch lại, không sao
  }
}

async function callApi(text: string, signal?: AbortSignal): Promise<ApiResponse> {
  const params = new URLSearchParams({ q: text, langpair: "en|vi" });
  if (EMAIL) params.set("de", EMAIL);
  const res = await fetch(`https://api.mymemory.translated.net/get?${params}`, { signal });
  if (res.status === 429) throw new TranslateQuotaError();
  if (!res.ok) throw new Error(`Dịch lỗi ${res.status}`);

  const data = (await res.json()) as ApiResponse;
  const translated = data.responseData?.translatedText ?? "";
  if (/MYMEMORY WARNING/i.test(translated)) throw new TranslateQuotaError();
  if (Number(data.responseStatus) !== 200 || !translated) {
    throw new Error(translated || "Không dịch được");
  }
  return data;
}

/** Bỏ dấu gạch đầu dòng, dấu chấm cuối và khoảng trắng thừa. */
const tidy = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[-–•*]\s*/, "")
    .replace(/[.。!]+$/, "")
    .trim();

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Kết quả rác hay gặp trong kho dịch cộng đồng:
 * "[object HTMLTextAreaElement]", thẻ HTML, đường link, chữ hoa lẫn lộn kiểu "tÔM SÚ".
 */
export function isJunkTranslation(s: string): boolean {
  return (
    !s ||
    /\[object\s|<\/?[a-z][^>]*>|https?:\/\/|\{\{|\}\}/i.test(s) ||
    /\p{Ll}\p{Lu}/u.test(s)
  );
}

/** Dịch một câu. Trả về "" nếu bản dịch trông như rác. */
export async function translateText(text: string, signal?: AbortSignal): Promise<string> {
  const key = `t:${text}`;
  const cached = readCache()[key];
  if (cached) return cached;
  const data = await callApi(text, signal);
  const out = tidy(data.responseData!.translatedText!);
  if (isJunkTranslation(out)) return "";
  writeCache(key, out);
  return out;
}

/**
 * Dịch một từ / cụm từ. Chỉ dùng bản dịch máy chính của MyMemory: các gợi ý
 * khác trong kho dịch là do người dùng đóng góp và thường lẫn rác.
 */
export async function translateWord(word: string, signal?: AbortSignal): Promise<string> {
  const key = `w:${word}`;
  const cached = readCache()[key];
  if (cached) return cached;

  const data = await callApi(word, signal);
  const out = lowerFirst(tidy(data.responseData!.translatedText!));
  // bỏ kết quả rác, quá dài, hoặc chỉ lặp lại chính từ tiếng Anh
  if (isJunkTranslation(out) || out.length > 60 || out.toLowerCase() === word.toLowerCase()) return "";
  writeCache(key, out);
  return out;
}

export type LookupTranslation = {
  meaning: string; // nghĩa của từ, có thể rỗng
  examples: Record<string, string>; // câu tiếng Anh -> bản dịch
};

/**
 * Dịch từ (hoặc cả câu) và các câu ví dụ cùng lúc. Lỗi ở một câu không làm hỏng các câu khác.
 * mode "sentence": dịch nguyên câu, không gộp nhiều nghĩa như với từ đơn.
 */
export async function translateLookup(
  word: string,
  examples: string[],
  signal?: AbortSignal,
  mode: "word" | "sentence" = "word",
): Promise<LookupTranslation> {
  const [meaning, ...exampleResults] = await Promise.allSettled([
    mode === "sentence" ? translateText(word, signal) : translateWord(word, signal),
    ...examples.map((ex) => translateText(ex, signal)),
  ]);

  // nếu hết lượt thì báo cho giao diện biết
  const all = [meaning, ...exampleResults];
  const quota = all.find((r) => r.status === "rejected" && r.reason instanceof TranslateQuotaError);
  const allFailed = all.every((r) => r.status === "rejected");
  if (quota && allFailed) throw new TranslateQuotaError();
  if (allFailed) throw (meaning as PromiseRejectedResult).reason;

  const out: LookupTranslation = {
    meaning: meaning.status === "fulfilled" ? meaning.value : "",
    examples: {},
  };
  exampleResults.forEach((r, i) => {
    if (r.status === "fulfilled") out.examples[examples[i]] = r.value;
  });
  return out;
}

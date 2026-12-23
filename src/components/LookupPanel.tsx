"use client";

import { useState } from "react";
import { looksLikePhrasalVerb, posVi, verbRole, type InputKind } from "@/lib/classify";
import { conjugate, type TenseGroup } from "@/lib/conjugate";
import { pickExamples, type DictionaryEntry } from "@/lib/dictionary";
import type { Lemma } from "@/lib/lemma";
import { describeSchedule } from "@/lib/srs";
import type { LookupTranslation } from "@/lib/translate";
import type { SavedWord } from "@/lib/types";
import { wordStore } from "@/lib/word-store";

export type TranslationState =
  | { status: "loading" }
  | { status: "done"; data: LookupTranslation }
  | { status: "error"; message: string };

export type LookupState =
  | { status: "idle" }
  | { status: "loading"; word: string }
  | {
      status: "done";
      word: string; // dạng chuẩn hóa (chữ thường), dùng làm khóa lưu
      text: string; // đúng như bạn gõ
      kind: InputKind;
      entry: DictionaryEntry | null;
      lemma: Lemma | null; // từ gốc nếu đây là dạng đã chia (wrote -> write)
      offline: boolean;
      translation: TranslationState;
    };

type Props = {
  query: string;
  onQueryChange: (q: string) => void;
  onSearch: (q: string) => void;
  lookup: LookupState;
  words: SavedWord[];
  today: string | null;
};

const GROUP_ORDER: TenseGroup[] = ["present", "past", "future"];
const GROUP_VI: Record<TenseGroup, string> = { present: "Hiện tại", past: "Quá khứ", future: "Tương lai" };
const FORM_LABELS = [
  ["base", "Nguyên mẫu"],
  ["third", "Ngôi 3 số ít"],
  ["past", "Quá khứ (V2)"],
  ["participle", "Phân từ II (V3)"],
  ["ing", "V-ing"],
] as const;

function speak(text: string, audioUrl?: string) {
  const tts = () => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };
  if (audioUrl) new Audio(audioUrl).play().catch(tts);
  else tts();
}

export default function LookupPanel({ query, onQueryChange, onSearch, lookup, words, today }: Props) {
  return (
    <section id="tra-tu" className="flex min-w-0 flex-[999_1_560px] scroll-mt-32 sm:scroll-mt-24 flex-col gap-5">
      <form
        role="search"
        className="flex gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch(query);
        }}
      >
        <label htmlFor="q" className="sr-only">Nhập từ, cụm từ hoặc câu cần tra</label>
        <div className="flex h-13 min-w-0 flex-1 items-center gap-2.5 rounded-xl border-2 border-accent bg-white px-4">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="q"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Gõ từ, cụm từ hoặc cả câu tiếng Anh…"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-[#9aa1b2]"
          />
        </div>
        <button type="submit" className="h-13 shrink-0 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:bg-[#2443b0] sm:px-6">
          Tra từ
        </button>
      </form>

      {lookup.status === "idle" && (
        <div className="rounded-2xl border border-dashed border-[#c9cfdc] bg-white/60 p-8 text-center text-muted">
          Gõ một từ, cụm từ hoặc cả câu rồi bấm <b>Tra từ</b>. Động từ sẽ có thêm bảng chia theo 12 thì; câu dài chỉ hiện bản dịch.
        </div>
      )}

      {lookup.status === "loading" && (
        <div className="rounded-2xl border border-line bg-white p-8 text-muted" aria-live="polite">
          Đang tra “{lookup.word}”…
        </div>
      )}

      {lookup.status === "done" &&
        (lookup.kind === "sentence" ? (
          <SentenceCard
            key={lookup.word}
            word={lookup.word}
            text={lookup.text}
            translation={lookup.translation}
            saved={words.find((w) => w.word === lookup.word)}
            today={today}
          />
        ) : (
          <WordCard
            key={lookup.word}
            word={lookup.word}
            kind={lookup.kind}
            entry={lookup.entry}
            lemma={lookup.lemma}
            offline={lookup.offline}
            translation={lookup.translation}
            saved={words.find((w) => w.word === lookup.word)}
            today={today}
            onSearch={onSearch}
          />
        ))}
    </section>
  );
}

/** Câu dài: chỉ câu gốc + bản dịch. */
function SentenceCard({
  word,
  text,
  translation,
  saved,
  today,
}: {
  word: string;
  text: string;
  translation: TranslationState;
  saved?: SavedWord;
  today: string | null;
}) {
  const suggested = translation.status === "done" ? translation.data.meaning : "";

  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-7" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Chip>{posVi("sentence")}</Chip>
        {saved && today && <SavedBadge saved={saved} today={today} />}
      </div>

      <div className="flex items-start gap-3">
        <h1 className="font-display text-2xl leading-snug font-semibold break-words">{text}</h1>
        <SpeakButton text={text} />
      </div>

      <div className="rounded-xl bg-accent-soft px-5 py-4">
        <div className="text-[13px] font-semibold text-accent">Bản dịch</div>
        <p className="mt-1 text-lg">
          {suggested ||
            (translation.status === "loading" ? (
              <span className="text-muted">Đang dịch…</span>
            ) : translation.status === "error" ? (
              <span className="text-base text-warm">{translation.message}.</span>
            ) : (
              <span className="text-base text-muted">Chưa dịch được câu này.</span>
            ))}
        </p>
      </div>

      <SaveForm
        word={text}
        saved={saved}
        suggested={suggested}
        label="Lưu câu này vào sổ (bản dịch có thể sửa)"
        onSave={(meaningVi) =>
          wordStore.save({ word, meaningVi, partOfSpeech: "sentence", examples: saved?.examples ?? [] })
        }
      />
    </article>
  );
}

/** Từ hoặc cụm từ ngắn. */
function WordCard({
  word,
  kind,
  entry,
  lemma,
  offline,
  translation,
  saved,
  today,
  onSearch,
}: {
  word: string;
  kind: InputKind;
  entry: DictionaryEntry | null;
  lemma: Lemma | null;
  offline: boolean;
  translation: TranslationState;
  saved?: SavedWord;
  today: string | null;
  onSearch: (q: string) => void;
}) {
  // "wrote" -> chia theo "write", không chia "wrote" thành "wroted"
  const baseVerb = lemma?.base ?? word;
  const detectedRole = verbRole(kind, word, entry);
  const role = lemma && detectedRole !== "primary" && detectedRole !== "secondary" ? "primary" : detectedRole;
  // bảng chia: luôn hiện với động từ; với từ "cũng là động từ" thì bấm mới mở
  const [conjOpen, setConjOpen] = useState(false);
  const conj = role === "primary" || (role !== "none" && conjOpen) ? conjugate(baseVerb) : null;

  const tr = translation.status === "done" ? translation.data : null;
  const suggestedMeaning = tr?.meaning ?? "";
  // nghĩa hiển thị: ưu tiên nghĩa bạn đã lưu, sau đó tới bản dịch tự động
  const shownMeaning = saved?.meaningVi || suggestedMeaning;

  const phrasal = kind === "phrase" && looksLikePhrasalVerb(word);
  const partsOfSpeech = entry?.meanings.map((m) => m.partOfSpeech) ?? [];
  const fallbackPos = kind === "phrase" ? (phrasal ? "phrasal verb" : "phrase") : undefined;
  const chips = partsOfSpeech.length ? partsOfSpeech : fallbackPos ? [fallbackPos] : [];

  const examples = entry ? pickExamples(entry) : [];
  const firstDefinition = entry?.meanings[0]?.definitions[0]?.en;

  return (
    <article className="flex flex-col gap-6 rounded-2xl border border-line bg-white p-7" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-4xl leading-tight font-bold break-words">{word}</h1>
            {entry?.phonetic && <span className="text-[17px] text-[#4a5163]">{entry.phonetic}</span>}
            <SpeakButton text={word} audioUrl={entry?.audioUrl} />
          </div>
          <div className="flex flex-wrap gap-2">
            {chips.map((p) => (
              <Chip key={p}>{posVi(p)}</Chip>
            ))}
            {conj?.forms.irregular && <Chip tone="warm">bất quy tắc</Chip>}
          </div>
          <p className="mt-1 text-[17px]">
            {shownMeaning ? (
              shownMeaning
            ) : translation.status === "loading" ? (
              <span className="text-muted">Đang dịch sang tiếng Việt…</span>
            ) : translation.status === "error" ? (
              <span className="text-sm text-warm">{translation.message}. Bạn có thể tự ghi nghĩa ở cuối trang.</span>
            ) : (
              <span className="text-sm text-muted">Chưa tìm được nghĩa tiếng Việt, bạn tự ghi ở cuối trang nhé.</span>
            )}
          </p>
        </div>
        {saved && today && <SavedBadge saved={saved} today={today} />}
      </div>

      {lemma && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm ${
            lemma.correction ? "bg-warm-soft text-warm" : "bg-accent-soft"
          }`}
        >
          {lemma.correction ? (
            <p>
              “{word}” <b>không phải cách chia đúng</b>. “{lemma.base}” là động từ bất quy tắc: quá khứ / phân từ II là{" "}
              <b>{lemma.correction}</b>.
            </p>
          ) : (
            <p>
              “{word}” là dạng <b>{lemma.formVi}</b> của động từ <b>{lemma.base}</b>. Bảng chia bên dưới theo từ gốc.
            </p>
          )}
          <button
            type="button"
            onClick={() => onSearch(lemma.base)}
            className="rounded-lg bg-accent px-3.5 py-2 font-semibold text-white hover:bg-[#2443b0]"
          >
            Tra “{lemma.base}”
          </button>
        </div>
      )}
      {offline && (
        <p className="rounded-lg bg-warm-soft px-4 py-3 text-sm text-warm">
          Không kết nối được từ điển nên chưa có phiên âm, định nghĩa và ví dụ.
        </p>
      )}
      {!offline && !entry && kind === "word" && !lemma && (
        <p className="rounded-lg bg-warm-soft px-4 py-3 text-sm text-warm">
          Từ điển không có “{word}”. Bạn kiểm tra lại chính tả nhé.
        </p>
      )}

      {entry && (
        <Block title="Định nghĩa (tiếng Anh)">
          <ul className="flex flex-col gap-2 text-[15px]">
            {entry.meanings.slice(0, 3).map((m) => (
              <li key={m.partOfSpeech}>
                <span className="mr-2 text-[13px] font-semibold text-muted">{posVi(m.partOfSpeech)}</span>
                {m.definitions[0]?.en}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {(role === "secondary" || role === "unknown") && (
        <button
          type="button"
          aria-expanded={conjOpen}
          onClick={() => setConjOpen((v) => !v)}
          className="self-start rounded-lg border border-line px-3.5 py-2.5 text-sm font-semibold text-accent hover:bg-accent-soft"
        >
          {conjOpen
            ? "Ẩn cách chia động từ"
            : role === "secondary"
              ? "Từ này cũng dùng như động từ · Xem cách chia"
              : "Xem cách chia (nếu đây là động từ)"}
        </button>
      )}

      {conj && <Conjugation conj={conj} />}

      {examples.length > 0 && (
        <Block title="Câu ví dụ">
          <ul className="flex flex-col gap-2.5">
            {examples.map((ex) => (
              <li key={ex} className="rounded-[10px] bg-[#fafbfd] px-4 py-3">
                <div className="text-[15px]">{ex}</div>
                <div className="mt-1 text-[13px] text-muted">
                  {tr?.examples[ex] ?? (translation.status === "loading" ? "Đang dịch…" : "")}
                </div>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <SaveForm
        word={word}
        saved={saved}
        suggested={suggestedMeaning}
        label={`Nghĩa tiếng Việt của “${word}” (đã dịch tự động, bạn sửa lại cho đúng ý mình)`}
        onSave={(meaningVi) =>
          wordStore.save({
            word,
            meaningVi,
            phonetic: entry?.phonetic,
            partOfSpeech: partsOfSpeech.join(", ") || fallbackPos,
            definitionEn: firstDefinition,
            baseVerb: lemma?.base,
            // giữ bản dịch cũ nếu lần này dịch lỗi
            examples: examples.length
              ? examples.map((en) => ({
                  en,
                  vi: tr?.examples[en] ?? saved?.examples.find((e) => e.en === en)?.vi,
                }))
              : (saved?.examples ?? []),
          })
        }
      />
    </article>
  );
}

function Conjugation({ conj }: { conj: ReturnType<typeof conjugate> }) {
  return (
    <>
      <Block title="5 dạng của động từ">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {FORM_LABELS.map(([key, label]) => (
            <div key={key} className="rounded-xl border border-line bg-[#fafbfd] p-3">
              <div className="text-xs text-muted">{label}</div>
              <div className="mt-1 text-[17px] font-semibold break-words">{conj.forms[key]}</div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Chia theo 12 thì (chủ ngữ I / She)">
        <div className="grid overflow-hidden rounded-xl border border-line md:grid-cols-3">
          {GROUP_ORDER.map((g) => (
            <div key={g} className="border-line not-last:border-b md:not-last:border-r md:not-last:border-b-0">
              <div className="bg-canvas px-3.5 py-2.5 text-[13px] font-bold">{GROUP_VI[g]}</div>
              {conj.tenses
                .filter((t) => t.group === g)
                .map((t) => {
                  const sameForBoth = t.i.slice(2) === t.she.slice(4);
                  return (
                    <div key={t.aspect} className="border-t border-[#edf0f5] px-3.5 py-2.5">
                      <div className="text-xs text-muted">{t.nameVi}</div>
                      <div className="mt-0.5 text-sm">{t.i}</div>
                      {!sameForBoth && <div className="text-sm">{t.she}</div>}
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      </Block>
    </>
  );
}

function SaveForm({
  word,
  saved,
  suggested,
  label,
  onSave,
}: {
  word: string;
  saved?: SavedWord;
  suggested: string;
  label: string;
  onSave: (meaningVi: string) => void;
}) {
  // null = bạn chưa sửa gì: hiện nghĩa đã lưu hoặc bản dịch tự động (bản dịch có thể đến sau)
  const [edited, setEdited] = useState<string | null>(null);
  const meaning = edited ?? (saved?.meaningVi || suggested);
  const [justSaved, setJustSaved] = useState(false);

  return (
    <form
      className="flex flex-col gap-2 rounded-xl bg-canvas p-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(meaning.trim());
        setJustSaved(true);
      }}
    >
      <label htmlFor="meaning-vi" className="text-sm font-semibold break-words">
        {label}
      </label>
      <div className="flex flex-wrap gap-2.5">
        <input
          id="meaning-vi"
          value={meaning}
          onChange={(e) => {
            setEdited(e.target.value);
            setJustSaved(false);
          }}
          placeholder={`Nghĩa của “${word}”`}
          className="h-11 min-w-0 flex-[1_1_240px] rounded-[10px] border border-[#d5dbe7] bg-white px-3.5 outline-accent"
        />
        <button type="submit" className="flex h-11 items-center gap-2 rounded-[10px] bg-ink px-4.5 text-sm font-semibold text-white hover:bg-black">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {saved ? "Cập nhật" : "Lưu vào sổ từ"}
        </button>
      </div>
      {justSaved && (
        <p className="text-sm text-good" role="status">
          Đã lưu. Mục này sẽ xuất hiện trong phần Ôn hôm nay.
        </p>
      )}
    </form>
  );
}

function SpeakButton({ text, audioUrl }: { text: string; audioUrl?: string }) {
  return (
    <button
      type="button"
      aria-label={`Nghe phát âm “${text}”`}
      onClick={() => speak(text, audioUrl)}
      className="flex size-9 shrink-0 items-center justify-center self-center rounded-full border border-[#d5dbe7] hover:bg-canvas"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H2v6h4l5 4z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      </svg>
    </button>
  );
}

function Chip({ children, tone = "accent" }: { children: React.ReactNode; tone?: "accent" | "warm" }) {
  const cls = tone === "warm" ? "bg-warm-soft text-warm" : "bg-accent-soft text-accent";
  return <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${cls}`}>{children}</span>;
}

function SavedBadge({ saved, today }: { saved: SavedWord; today: string }) {
  return (
    <span className="rounded-full bg-good-soft px-3 py-1.5 text-[13px] font-semibold text-good">
      Đã có trong sổ · {describeSchedule(saved, today)}
    </span>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-[15px] font-semibold text-[#4a5163]">{title}</h2>
      {children}
    </div>
  );
}

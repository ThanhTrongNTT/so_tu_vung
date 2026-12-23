-- Dán toàn bộ vào Supabase > SQL Editor > Run

create table if not exists words (
  id uuid primary key default gen_random_uuid(),
  word text unique not null,
  phonetic text,
  part_of_speech text,
  meaning_vi text,
  forms jsonb,                         -- {base, third, past, participle, ing, irregular} (chỉ với động từ)
  examples jsonb default '[]'::jsonb,  -- [{"en": "...", "vi": "..."}]
  status text not null default 'new'
    check (status in ('new', 'learning', 'mastered')),
  interval_days int not null default 0,
  next_review date not null default current_date,
  created_at timestamptz not null default now()
);

-- Tìm nhanh các từ đến hạn ôn
create index if not exists words_due_idx on words (next_review) where status <> 'mastered';

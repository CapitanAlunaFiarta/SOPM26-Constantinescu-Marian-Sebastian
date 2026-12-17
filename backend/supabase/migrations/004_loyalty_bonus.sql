create table cinema.loyalty_bonus (
  user_id uuid primary key references auth.users (id) on delete cascade,
  points int not null check (points between 0 and 100000),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);

alter table cinema.loyalty_bonus enable row level security;
revoke all on cinema.loyalty_bonus from public, anon, authenticated;

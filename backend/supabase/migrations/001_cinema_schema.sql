create extension if not exists pgcrypto with schema extensions;

create schema if not exists cinema;
revoke all on schema cinema from public, anon, authenticated;

create table cinema.config (
  key text primary key,
  value text not null
);

create table cinema.tickets (
  id text primary key,
  movie_title text not null check (char_length(movie_title) between 1 and 120),
  format text not null check (format in ('IMAX', '4DX', 'VIP')),
  show_date text not null check (char_length(show_date) between 1 and 60),
  show_time text not null check (show_time ~ '^\d{2}:\d{2}$'),
  seats text[] not null check (cardinality(seats) between 1 and 8),
  snacks_text text not null default '' check (char_length(snacks_text) <= 200),
  price numeric(8,2) not null check (price >= 0 and price <= 5000),
  email text not null check (char_length(email) <= 200),
  slot_key text not null check (char_length(slot_key) between 1 and 200),
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create table cinema.booked_seats (
  slot_key text not null,
  seat text not null check (seat ~ '^R[1-7]L([1-9]|1[0-2])$'),
  ticket_id text not null references cinema.tickets (id) on delete cascade,
  primary key (slot_key, seat)
);
create index booked_seats_ticket_idx on cinema.booked_seats (ticket_id);

create table cinema.pin_failures (
  at timestamptz not null default now()
);

alter table cinema.config enable row level security;
alter table cinema.tickets enable row level security;
alter table cinema.booked_seats enable row level security;
alter table cinema.pin_failures enable row level security;

revoke all on all tables in schema cinema from public, anon, authenticated;

insert into cinema.config (key, value)
values ('ticket_secret', encode(extensions.gen_random_bytes(32), 'hex'));

-- PIN-ul personalului: înlocuiește 123456 cu PIN-ul tău de 6 cifre.
insert into cinema.config (key, value)
values ('staff_pin_hash', encode(extensions.digest('123456', 'sha256'), 'hex'));

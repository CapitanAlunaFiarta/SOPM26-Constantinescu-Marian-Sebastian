create table cinema.holds (
  id text primary key,
  slot_key text not null check (char_length(slot_key) between 1 and 200),
  expires_at timestamptz not null
);

create table cinema.held_seats (
  slot_key text not null,
  seat text not null check (seat ~ '^R[1-7]L([1-9]|1[0-2])$'),
  hold_id text not null references cinema.holds (id) on delete cascade,
  expires_at timestamptz not null,
  primary key (slot_key, seat)
);
create index held_seats_hold_idx on cinema.held_seats (hold_id);

alter table cinema.tickets add column user_id uuid references auth.users (id) on delete set null;
alter table cinema.tickets add column stripe_session text unique;
create index tickets_user_idx on cinema.tickets (user_id);

create table cinema.checkouts (
  session_id text primary key,
  hold_id text not null,
  user_id uuid,
  return_url text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table cinema.movies (
  id serial primary key,
  title text not null check (char_length(title) between 1 and 120),
  genre text not null check (char_length(genre) between 1 and 40),
  format text not null check (format in ('IMAX', '4DX', 'VIP')),
  rating text not null default '8.0' check (char_length(rating) <= 4),
  description text not null default '' check (char_length(description) <= 1000),
  poster text not null default '' check (char_length(poster) <= 500),
  trailer text not null default '' check (char_length(trailer) <= 500),
  wiki text not null default '' check (char_length(wiki) <= 200),
  imdb text not null default '' check (char_length(imdb) <= 300),
  times text[] not null check (cardinality(times) between 1 and 12),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table cinema.holds enable row level security;
alter table cinema.held_seats enable row level security;
alter table cinema.checkouts enable row level security;
alter table cinema.movies enable row level security;
revoke all on all tables in schema cinema from public, anon, authenticated;

insert into cinema.movies (id, title, genre, format, rating, description, poster, trailer, wiki, imdb, times) values
  (1, $q$Dune: Part Two$q$, $q$Sci-Fi$q$, $q$IMAX$q$, $q$9.4$q$, $q$Paul Atreides se unește cu Chani și fremenii pe calea răzbunării împotriva conspiratorilor care i-au distrus familia.$q$, $q$https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg$q$, $q$/dune.mp4$q$, $q$Dune:_Part_Two$q$, $q$https://www.imdb.com/title/tt15239678/$q$, array[$q$14:00$q$, $q$16:30$q$, $q$19:00$q$, $q$21:30$q$]),
  (2, $q$Interstellar$q$, $q$Sci-Fi$q$, $q$IMAX$q$, $q$9.2$q$, $q$O echipă de exploratori călătorește printr-o gaură de vierme în spațiu pentru a asigura supraviețuirea umanității.$q$, $q$https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg$q$, $q$/interstellar.mp4$q$, $q$Interstellar_(film)$q$, $q$https://www.imdb.com/title/tt0816692/$q$, array[$q$12:00$q$, $q$16:30$q$, $q$18:00$q$, $q$20:30$q$]),
  (3, $q$The Dark Knight$q$, $q$Acțiune$q$, $q$VIP$q$, $q$9.5$q$, $q$Când amenințarea cunoscută sub numele de Joker face ravagii în Gotham, Batman trece prin cel mai mare test.$q$, $q$https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_FMjpg_UX1000_.jpg$q$, $q$/batman_dk.mp4$q$, $q$The_Dark_Knight$q$, $q$https://www.imdb.com/title/tt0468569/$q$, array[$q$14:00$q$, $q$18:00$q$, $q$19:00$q$, $q$21:30$q$]),
  (4, $q$Inception$q$, $q$Thriller$q$, $q$4DX$q$, $q$9.0$q$, $q$Un hoț care fură secrete corporative prin tehnologia viselor primește sarcina de a planta o idee în mintea unui CEO.$q$, $q$https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_FMjpg_UX1000_.jpg$q$, $q$/inception.mp4$q$, $q$Inception$q$, $q$https://www.imdb.com/title/tt1375666/$q$, array[$q$12:00$q$, $q$14:00$q$, $q$16:30$q$, $q$19:00$q$]),
  (5, $q$Avatar: The Way of Water$q$, $q$Sci-Fi$q$, $q$4DX$q$, $q$8.7$q$, $q$Jake Sully trăiește cu noua sa familie pe planeta Pandora și luptă pentru a-și proteja tribul în adâncurile oceanului.$q$, $q$https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg$q$, $q$/avatar.mp4$q$, $q$Avatar:_The_Way_of_Water$q$, $q$https://www.imdb.com/title/tt1630029/$q$, array[$q$12:00$q$, $q$16:30$q$, $q$18:00$q$, $q$20:30$q$]),
  (6, $q$Oppenheimer$q$, $q$Biografic$q$, $q$IMAX$q$, $q$9.1$q$, $q$Povestea fizicianului J. Robert Oppenheimer și rolul său decisiv în dezvoltarea primei bombe atomice.$q$, $q$https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg$q$, $q$/oppenheimer.mp4$q$, $q$Oppenheimer_(film)$q$, $q$https://www.imdb.com/title/tt15398776/$q$, array[$q$14:00$q$, $q$18:00$q$, $q$19:00$q$, $q$21:30$q$]),
  (7, $q$Spider-Man: Across the Spider-Verse$q$, $q$Animație$q$, $q$4DX$q$, $q$9.3$q$, $q$Miles Morales călătorește prin Multivers, unde întâlnește o nouă echipă de Oameni-Păianjen.$q$, $q$https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg$q$, $q$/spiderman.mp4$q$, $q$Spider-Man:_Across_the_Spider-Verse$q$, $q$https://www.imdb.com/title/tt9362722/$q$, array[$q$12:00$q$, $q$14:00$q$, $q$16:30$q$, $q$19:00$q$]),
  (8, $q$The Batman$q$, $q$Acțiune$q$, $q$VIP$q$, $q$8.8$q$, $q$Când un criminal sadic lasă în urmă indicii criptice, Batman investighează lumea interlopă din Gotham.$q$, $q$https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg$q$, $q$/the_batman.mp4$q$, $q$The_Batman_(film)$q$, $q$https://www.imdb.com/title/tt1877830/$q$, array[$q$16:30$q$, $q$18:00$q$, $q$20:30$q$, $q$21:30$q$]);
select setval('cinema.movies_id_seq', 100);

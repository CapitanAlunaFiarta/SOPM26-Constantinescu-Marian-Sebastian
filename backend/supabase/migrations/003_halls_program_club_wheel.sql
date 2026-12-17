-- Săli noi, proiecții pe săli, 14 filme noi, clubul de membri și Roata Norocului.
-- Coloanele vechi (format, times) rămân, pentru că aplicația de telefon le folosește în continuare.

alter table cinema.movies drop constraint if exists movies_format_check;
alter table cinema.movies add constraint movies_format_check check (format in ('IMAX', '4DX', 'VIP'));
alter table cinema.movies alter column format drop not null;
alter table cinema.movies drop constraint if exists movies_times_check;
alter table cinema.movies add constraint movies_times_check check (cardinality(times) <= 12);
alter table cinema.movies alter column times set default '{}';
alter table cinema.movies add column genres text[] not null default '{}';
alter table cinema.movies add column duration int check (duration between 1 and 600);
alter table cinema.movies add column age text check (age in ('G', 'PG', 'PG-13', 'R', 'NC-17'));
alter table cinema.movies add column showtimes jsonb not null default '[]' check (jsonb_typeof(showtimes) = 'array');
alter table cinema.movies add column position int not null default 1000;

alter table cinema.tickets drop constraint if exists tickets_format_check;
alter table cinema.tickets add constraint tickets_format_check check (format in ('IMAX', '4DX', '3D', '2D', 'VIP'));
alter table cinema.tickets drop constraint if exists tickets_snacks_text_check;
alter table cinema.tickets add constraint tickets_snacks_text_check check (char_length(snacks_text) <= 4000);
alter table cinema.tickets drop constraint if exists tickets_price_check;
alter table cinema.tickets add constraint tickets_price_check check (price >= 0 and price <= 100000);
alter table cinema.tickets add column hall int check (hall between 1 and 99);
alter table cinema.tickets add column points int not null default 0 check (points >= 0);

alter table cinema.booked_seats drop constraint if exists booked_seats_seat_check;
alter table cinema.booked_seats add constraint booked_seats_seat_check check (seat ~ '^R[1-9][0-9]?L[1-9][0-9]?$');
alter table cinema.held_seats drop constraint if exists held_seats_seat_check;
alter table cinema.held_seats add constraint held_seats_seat_check check (seat ~ '^R[1-9][0-9]?L[1-9][0-9]?$');

create table cinema.wheel_spins (
  id text primary key,
  day text not null check (day ~ '^\d{4}-\d{2}-\d{2}$'),
  device_id text not null check (char_length(device_id) <= 40),
  user_id uuid references auth.users (id) on delete cascade,
  percent int not null check (percent between 1 and 100),
  hold_id text not null default '',
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (day, device_id)
);
create unique index wheel_spins_user_day_idx on cinema.wheel_spins (day, user_id) where user_id is not null;

alter table cinema.wheel_spins enable row level security;
revoke all on all tables in schema cinema from public, anon, authenticated;

update cinema.movies set genres = array[genre] where genres = '{}';

-- Cele 8 filme vechi nu primesc proiecții noi: nu apar pe site, dar rămân în lista aplicației de telefon.

insert into cinema.movies (id, position, title, genre, genres, duration, age, rating, description, poster, wiki, imdb, showtimes) values
  (11, 0, 'Dune: Part Three', 'Sci-Fi', array['Sci-Fi', 'Aventură', 'Dramă'], 150, 'PG-13', '8.0',
   'Ajuns împărat, Paul Atreides înfruntă urmările propriei ascensiuni și o revoltă care îi amenință domnia.',
   'https://image.tmdb.org/t/p/w500/4JUv2TCQ8nOE5joqLvmBc4KTv9.jpg', 'Dune:_Part_Three', 'https://www.imdb.com/title/tt31378509/',
   '[{"time":"11:30","hall":6,"format":"2D"},{"time":"14:15","hall":10,"format":"IMAX"},{"time":"17:15","hall":10,"format":"IMAX"},{"time":"20:00","hall":11,"format":"VIP"},{"time":"20:15","hall":10,"format":"IMAX"},{"time":"20:30","hall":6,"format":"2D"}]'),
  (10, 1, 'Avengers: Doomsday', 'Acțiune', array['Acțiune', 'Aventură', 'Sci-Fi'], 150, 'PG-13', '7.2',
   'Eroi din universuri diferite își unesc forțele în fața lui Doctor Doom, în timp ce multiversul se prăbușește.',
   'https://image.tmdb.org/t/p/w500/jzPwsojjFStf5lR5Nm07w2hH56G.jpg', 'Avengers:_Doomsday', 'https://www.imdb.com/title/tt21357150/',
   '[{"time":"11:00","hall":5,"format":"3D"},{"time":"14:00","hall":5,"format":"2D"},{"time":"16:00","hall":8,"format":"4DX"},{"time":"17:30","hall":6,"format":"2D"},{"time":"19:00","hall":8,"format":"4DX"},{"time":"20:15","hall":5,"format":"3D"}]'),
  (12, 2, 'The Hunger Games: Sunrise on the Reaping', 'Acțiune', array['Acțiune', 'Aventură', 'Sci-Fi'], 158, 'PG-13', '7.4',
   'Cu 24 de ani înaintea lui Katniss, tânărul Haymitch Abernathy din Districtul 12 este trimis în a 50-a ediție a Jocurilor Foamei.',
   'https://image.tmdb.org/t/p/w500/5ffVOGY3x3Sn3jovzvycJeizpks.jpg', 'The_Hunger_Games:_Sunrise_on_the_Reaping', 'https://www.imdb.com/title/tt32558705/',
   '[{"time":"11:45","hall":4,"format":"2D"},{"time":"14:30","hall":6,"format":"2D"},{"time":"17:00","hall":5,"format":"2D"},{"time":"19:15","hall":7,"format":"2D"}]'),
  (13, 3, 'Spider-Man: Brand New Day', 'Acțiune', array['Acțiune', 'Aventură', 'Sci-Fi'], 145, 'PG-13', '7.8',
   'Uitat de toți, Peter Parker apără singur străzile din New York, până când apare o amenințare capabilă să citească gânduri.',
   'https://image.tmdb.org/t/p/w500/bjiS5ipwxb9JFy3XRRN4OAilSeX.jpg', 'Spider-Man:_Brand_New_Day', 'https://www.imdb.com/title/tt22084616/',
   '[{"time":"11:00","hall":9,"format":"4DX"},{"time":"14:00","hall":7,"format":"3D"},{"time":"17:00","hall":9,"format":"4DX"},{"time":"20:30","hall":3,"format":"2D"}]'),
  (9, 4, 'The Odyssey', 'Aventură', array['Aventură', 'Fantasy', 'Istoric'], 173, 'R', '8.3',
   'După Războiul Troian, Odiseu, regele Itacăi, înfruntă zei, monștri și mări necunoscute ca să ajungă acasă, la soția și fiul său.',
   'https://image.tmdb.org/t/p/w500/5rhTDKUhPYvpdQIijFIs5VoWsON.jpg', 'The_Odyssey_(2026_film)', 'https://www.imdb.com/title/tt33764258/',
   '[{"time":"11:00","hall":10,"format":"IMAX"},{"time":"15:30","hall":2,"format":"2D"},{"time":"19:00","hall":4,"format":"2D"}]'),
  (14, 5, 'Toy Story 5', 'Animație', array['Animație', 'Familie', 'Comedie'], 102, 'PG', '7.3',
   'Woody, Buzz și Jessie se trezesc cu un rival neașteptat: Lilypad, tableta care devine noua jucărie preferată a lui Bonnie.',
   'https://image.tmdb.org/t/p/w500/sfQtVlIHljToOwYjhe21KPGzZWK.jpg', 'Toy_Story_5', 'https://www.imdb.com/title/tt29355505/',
   '[{"time":"11:00","hall":1,"format":"2D"},{"time":"13:00","hall":1,"format":"3D"},{"time":"17:00","hall":7,"format":"3D"}]'),
  (15, 6, 'Focker In-Law', 'Comedie', array['Comedie', 'Familie'], 105, 'PG-13', '6.3',
   'Familiile Byrnes și Focker se reunesc pentru al patrulea film din seria „Un socru de coșmar”, cu un nou membru care dă totul peste cap.',
   'https://image.tmdb.org/t/p/w500/bZhYdECsSuCrmbfYhKAc2bgsNz.jpg', 'Focker_In-Law', 'https://www.imdb.com/title/tt34966140/',
   '[{"time":"13:15","hall":2,"format":"2D"},{"time":"15:00","hall":1,"format":"2D"},{"time":"19:45","hall":1,"format":"2D"}]'),
  (16, 7, 'Violent Night 2', 'Acțiune', array['Acțiune', 'Comedie'], 110, 'R', '6.4',
   'Trecut pe lista celor neascultători, Moș Crăciun se ascunde într-un mall și îi ajută pe angajați să țină piept unui șef mafiot.',
   'https://image.tmdb.org/t/p/w500/7HPvgItDw9NgW3iy4tFRRuGNbuN.jpg', 'Violent_Night_2', 'https://www.imdb.com/title/tt32432428/',
   '[{"time":"14:45","hall":4,"format":"2D"},{"time":"20:15","hall":9,"format":"4DX"},{"time":"22:15","hall":4,"format":"2D"}]'),
  (17, 8, 'Michael', 'Biografic', array['Biografic', 'Dramă', 'Muzical'], 127, 'PG-13', '7.3',
   'Povestea lui Michael Jackson, de la primii pași alături de Jackson 5 până la turneul mondial „Bad”.',
   'https://image.tmdb.org/t/p/w500/dueFqKLvjftnELZaGYwY7xinfaI.jpg', 'Michael_(2026_film)', 'https://www.imdb.com/title/tt11378946/',
   '[{"time":"14:00","hall":11,"format":"VIP"},{"time":"17:15","hall":1,"format":"2D"}]'),
  (18, 9, 'Project Hail Mary', 'Sci-Fi', array['Sci-Fi', 'Aventură', 'Dramă'], 156, 'PG-13', '8.2',
   'Un profesor de științe se trezește singur pe o navă spațială, fără să-și amintească cine este sau cum a ajuns acolo.',
   'https://image.tmdb.org/t/p/w500/kWZ7RkvFqxjgmSzveIF4NwOG9qW.jpg', 'Project_Hail_Mary_(film)', 'https://www.imdb.com/title/tt12042730/',
   '[{"time":"13:00","hall":8,"format":"4DX"},{"time":"17:30","hall":3,"format":"2D"}]'),
  (19, 10, 'The Super Mario Galaxy Movie', 'Animație', array['Animație', 'Aventură', 'Familie'], 98, 'PG', '6.2',
   'Mario, Luigi și prietenii lor pornesc prin galaxie ca să o salveze pe Rosalina de Bowser și Bowser Jr.',
   'https://image.tmdb.org/t/p/w500/eJGWx219ZcEMVQJhAgMiqo8tYY.jpg', 'The_Super_Mario_Galaxy_Movie', 'https://www.imdb.com/title/tt28650488/',
   '[{"time":"11:30","hall":3,"format":"3D"},{"time":"14:30","hall":9,"format":"4DX"},{"time":"15:30","hall":3,"format":"2D"}]'),
  (20, 11, 'The Devil Wears Prada 2', 'Comedie', array['Comedie', 'Dramă'], 119, 'PG-13', '6.3',
   'După două decenii, Andy Sachs o reîntâlnește pe Miranda Priestly, care luptă să salveze revista Runway într-o lume dominată de online.',
   'https://image.tmdb.org/t/p/w500/fCAURTUx3YfsJ8k9I0UamjSILiR.jpg', 'The_Devil_Wears_Prada_2', 'https://www.imdb.com/title/tt33612209/',
   '[{"time":"17:00","hall":11,"format":"VIP"},{"time":"18:45","hall":2,"format":"2D"}]'),
  (21, 12, 'Minions & Monsters', 'Animație', array['Animație', 'Comedie', 'Familie'], 90, 'PG', '6.3',
   'Hollywood, 1927: o gașcă de minioni se apucă să facă propriul film cu monștri.',
   'https://image.tmdb.org/t/p/w500/4LwvU9SZc8QQzW1X1FAPhNbXnEU.jpg', 'Minions_&_Monsters', 'https://www.imdb.com/title/tt32890033/',
   '[{"time":"11:15","hall":2,"format":"3D"},{"time":"13:30","hall":3,"format":"2D"},{"time":"17:00","hall":4,"format":"2D"}]'),
  (22, 13, 'Obsession', 'Horror', array['Horror', 'Thriller'], 109, 'R', '7.8',
   'Un vânzător își dorește, cu ajutorul unei jucării magice, ca prietena lui să-l iubească, iar dorința se împlinește mult prea bine.',
   'https://image.tmdb.org/t/p/w500/bRwnj8WEKBCvmfeUNOukJPwB43K.jpg', 'Obsession_(2025_film)', 'https://www.imdb.com/title/tt37287335/',
   '[{"time":"21:15","hall":2,"format":"2D"},{"time":"22:00","hall":1,"format":"2D"}]')
on conflict (id) do nothing;

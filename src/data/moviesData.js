import { HALLS, FORMATS, showFormat } from "./catalog";

const TMDB = "https://image.tmdb.org/t/p/w500";
const imdbUrl = (id) => `https://www.imdb.com/title/${id}/`;

// Fiecare proiecție: "HH:MM", numărul sălii și, la sălile 1-7, formatul. Programul se repetă zilnic.
//
// Cum se alege sala pentru proiecțiile 2D și 3D (regula este verificată în catalog.test.js):
//   cerere = popularity (1-5) + ora: 2 la vârf (17:00-21:59), 1 după-amiaza (14:00-16:59), 0 în rest
//   cerere de la 5 în sus -> sală mare (5-7); sub 5 -> sală mică (1-4)
// Dacă toate sălile mari sunt ocupate de filme cel puțin la fel de cerute, filmul trece într-o sală mică.
// popularity: 5 = premiera momentului, 4 = foarte cerut acum, 3 = succes al anului, 2 = spre finalul rulării, 1 = public restrâns.
//
// Id-urile 1-8 sunt ale filmelor vechi, pe care aplicația de telefon încă le folosește. Nu le refolosiți.
// Duratele, ratingurile americane și notele sunt luate de pe IMDb (decembrie 2026).
const RAW_MOVIES = [
  {
    id: 11, title: "Dune: Part Three", genres: ["Sci-Fi", "Aventură", "Dramă"], duration: 150, age: "PG-13", rating: "8.0", popularity: 5,
    wiki: "Dune:_Part_Three", imdb: imdbUrl("tt31378509"), trailer: "NdvqHc56lE0",
    poster: `${TMDB}/4JUv2TCQ8nOE5joqLvmBc4KTv9.jpg`,
    desc: "Ajuns împărat, Paul Atreides înfruntă urmările propriei ascensiuni și o revoltă care îi amenință domnia.",
    shows: [["11:30", 6, "2D"], ["14:15", 10], ["17:15", 10], ["20:00", 11], ["20:15", 10], ["20:30", 6, "2D"]]
  },
  {
    id: 10, title: "Avengers: Doomsday", genres: ["Acțiune", "Aventură", "Sci-Fi"], duration: 150, age: "PG-13", rating: "7.2", popularity: 5,
    wiki: "Avengers:_Doomsday", imdb: imdbUrl("tt21357150"), trailer: "irVNGjRFZGk",
    poster: `${TMDB}/jzPwsojjFStf5lR5Nm07w2hH56G.jpg`,
    desc: "Eroi din universuri diferite își unesc forțele în fața lui Doctor Doom, în timp ce multiversul se prăbușește.",
    shows: [["11:00", 5, "3D"], ["14:00", 5, "2D"], ["16:00", 8], ["17:30", 6, "2D"], ["19:00", 8], ["20:15", 5, "3D"]]
  },
  {
    id: 12, title: "The Hunger Games: Sunrise on the Reaping", genres: ["Acțiune", "Aventură", "Sci-Fi"], duration: 158, age: "PG-13", rating: "7.4", popularity: 4,
    wiki: "The_Hunger_Games:_Sunrise_on_the_Reaping", imdb: imdbUrl("tt32558705"), trailer: "fS35YSjopjE",
    poster: `${TMDB}/5ffVOGY3x3Sn3jovzvycJeizpks.jpg`,
    desc: "Cu 24 de ani înaintea lui Katniss, tânărul Haymitch Abernathy din Districtul 12 este trimis în a 50-a ediție a Jocurilor Foamei.",
    shows: [["11:45", 4, "2D"], ["14:30", 6, "2D"], ["17:00", 5, "2D"], ["19:15", 7, "2D"]]
  },
  {
    id: 13, title: "Spider-Man: Brand New Day", genres: ["Acțiune", "Aventură", "Sci-Fi"], duration: 145, age: "PG-13", rating: "7.8", popularity: 4,
    wiki: "Spider-Man:_Brand_New_Day", imdb: imdbUrl("tt22084616"), trailer: "8TZMtslA3UY",
    poster: `${TMDB}/bjiS5ipwxb9JFy3XRRN4OAilSeX.jpg`,
    desc: "Uitat de toți, Peter Parker apără singur străzile din New York, până când apare o amenințare capabilă să citească gânduri.",
    shows: [["11:00", 9], ["14:00", 7, "3D"], ["17:00", 9], ["20:30", 3, "2D"]]
  },
  {
    id: 9, title: "The Odyssey", genres: ["Aventură", "Fantasy", "Istoric"], duration: 173, age: "R", rating: "8.3", popularity: 3,
    wiki: "The_Odyssey_(2026_film)", imdb: imdbUrl("tt33764258"), trailer: "Mzw2ttJD2qQ",
    poster: `${TMDB}/5rhTDKUhPYvpdQIijFIs5VoWsON.jpg`,
    desc: "După Războiul Troian, Odiseu, regele Itacăi, înfruntă zei, monștri și mări necunoscute ca să ajungă acasă, la soția și fiul său.",
    shows: [["11:00", 10], ["15:30", 2, "2D"], ["19:00", 4, "2D"]]
  },
  {
    id: 14, title: "Toy Story 5", genres: ["Animație", "Familie", "Comedie"], duration: 102, age: "PG", rating: "7.3", popularity: 3,
    wiki: "Toy_Story_5", imdb: imdbUrl("tt29355505"), trailer: "c51ND9Hdbw0",
    poster: `${TMDB}/sfQtVlIHljToOwYjhe21KPGzZWK.jpg`,
    desc: "Woody, Buzz și Jessie se trezesc cu un rival neașteptat: Lilypad, tableta care devine noua jucărie preferată a lui Bonnie.",
    shows: [["11:00", 1, "2D"], ["13:00", 1, "3D"], ["17:00", 7, "3D"]]
  },
  {
    id: 15, title: "Focker In-Law", genres: ["Comedie", "Familie"], duration: 105, age: "PG-13", rating: "6.3", popularity: 3,
    wiki: "Focker_In-Law", imdb: imdbUrl("tt34966140"), trailer: "vyISuWUWcFs",
    poster: `${TMDB}/bZhYdECsSuCrmbfYhKAc2bgsNz.jpg`,
    desc: "Familiile Byrnes și Focker se reunesc pentru al patrulea film din seria „Un socru de coșmar”, cu un nou membru care dă totul peste cap.",
    shows: [["13:15", 2, "2D"], ["15:00", 1, "2D"], ["19:45", 1, "2D"]]
  },
  {
    id: 16, title: "Violent Night 2", genres: ["Acțiune", "Comedie"], duration: 110, age: "R", rating: "6.4", popularity: 3,
    wiki: "Violent_Night_2", imdb: imdbUrl("tt32432428"), trailer: "FmM2giDwLAE",
    poster: `${TMDB}/7HPvgItDw9NgW3iy4tFRRuGNbuN.jpg`,
    desc: "Trecut pe lista celor neascultători, Moș Crăciun se ascunde într-un mall și îi ajută pe angajați să țină piept unui șef mafiot.",
    shows: [["14:45", 4, "2D"], ["20:15", 9], ["22:15", 4, "2D"]]
  },
  {
    id: 17, title: "Michael", genres: ["Biografic", "Dramă", "Muzical"], duration: 127, age: "PG-13", rating: "7.3", popularity: 3,
    wiki: "Michael_(2026_film)", imdb: imdbUrl("tt11378946"), trailer: "mbtgEE6rkxw",
    poster: `${TMDB}/dueFqKLvjftnELZaGYwY7xinfaI.jpg`,
    desc: "Povestea lui Michael Jackson, de la primii pași alături de Jackson 5 până la turneul mondial „Bad”.",
    shows: [["14:00", 11], ["17:15", 1, "2D"]]
  },
  {
    id: 18, title: "Project Hail Mary", genres: ["Sci-Fi", "Aventură", "Dramă"], duration: 156, age: "PG-13", rating: "8.2", popularity: 3,
    wiki: "Project_Hail_Mary_(film)", imdb: imdbUrl("tt12042730"), trailer: "m08TxIsFTRI",
    poster: `${TMDB}/kWZ7RkvFqxjgmSzveIF4NwOG9qW.jpg`,
    desc: "Un profesor de științe se trezește singur pe o navă spațială, fără să-și amintească cine este sau cum a ajuns acolo.",
    shows: [["13:00", 8], ["17:30", 3, "2D"]]
  },
  {
    id: 19, title: "The Super Mario Galaxy Movie", genres: ["Animație", "Aventură", "Familie"], duration: 98, age: "PG", rating: "6.2", popularity: 3,
    wiki: "The_Super_Mario_Galaxy_Movie", imdb: imdbUrl("tt28650488"), trailer: "GuCejewteF8",
    poster: `${TMDB}/eJGWx219ZcEMVQJhAgMiqo8tYY.jpg`,
    desc: "Mario, Luigi și prietenii lor pornesc prin galaxie ca să o salveze pe Rosalina de Bowser și Bowser Jr.",
    shows: [["11:30", 3, "3D"], ["14:30", 9], ["15:30", 3, "2D"]]
  },
  {
    id: 20, title: "The Devil Wears Prada 2", genres: ["Comedie", "Dramă"], duration: 119, age: "PG-13", rating: "6.3", popularity: 2,
    wiki: "The_Devil_Wears_Prada_2", imdb: imdbUrl("tt33612209"), trailer: "e9HXmMnUEdE",
    poster: `${TMDB}/fCAURTUx3YfsJ8k9I0UamjSILiR.jpg`,
    desc: "După două decenii, Andy Sachs o reîntâlnește pe Miranda Priestly, care luptă să salveze revista Runway într-o lume dominată de online.",
    shows: [["17:00", 11], ["18:45", 2, "2D"]]
  },
  {
    id: 21, title: "Minions & Monsters", genres: ["Animație", "Comedie", "Familie"], duration: 90, age: "PG", rating: "6.3", popularity: 2,
    wiki: "Minions_&_Monsters", imdb: imdbUrl("tt32890033"), trailer: "lK-Eqbv7-CY",
    poster: `${TMDB}/4LwvU9SZc8QQzW1X1FAPhNbXnEU.jpg`,
    desc: "Hollywood, 1927: o gașcă de minioni se apucă să facă propriul film cu monștri.",
    shows: [["11:15", 2, "3D"], ["13:30", 3, "2D"], ["17:00", 4, "2D"]]
  },
  {
    id: 22, title: "Obsession", genres: ["Horror", "Thriller"], duration: 109, age: "R", rating: "7.8", popularity: 2,
    wiki: "Obsession_(2025_film)", imdb: imdbUrl("tt37287335"), trailer: "gMC8kkwbIQQ",
    poster: `${TMDB}/bRwnj8WEKBCvmfeUNOukJPwB43K.jpg`,
    desc: "Un vânzător își dorește, cu ajutorul unei jucării magice, ca prietena lui să-l iubească, iar dorința se împlinește mult prea bine.",
    shows: [["21:15", 2, "2D"], ["22:00", 1, "2D"]]
  }
];

/** Aduce un film la forma folosită în site, indiferent dacă vine din cod sau de pe server. */
export function normalizeMovie(movie) {
  const showtimes = (movie.showtimes || [])
    .filter((s) => HALLS[s.hall])
    .map((s) => ({ time: s.time, hall: Number(s.hall), format: showFormat(HALLS[s.hall], s.format) }))
    .sort((a, b) => a.time.localeCompare(b.time) || a.hall - b.hall);
  const genres = movie.genres?.length ? movie.genres : [movie.genre].filter(Boolean);
  const formats = FORMATS.filter((f) => showtimes.some((s) => s.format === f));
  return { ...movie, genres, genre: genres.join(" / "), formats, showtimes };
}

export const MOVIES_DATA = RAW_MOVIES.map(({ shows, ...movie }) =>
  normalizeMovie({ ...movie, showtimes: shows.map(([time, hall, format]) => ({ time, hall, format })) })
);

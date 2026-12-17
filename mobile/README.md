# Cinema NIII7 — aplicația mobilă (Expo / React Native)

Aplicația telefonului pentru Cinema NIII7 Brașov: același program ca site-ul (14 filme în 11 săli), rezervare în 3 pași (locuri, snack bar, plată), AI care alege locurile ideale, unghiul de vizionare, card de membru, Roata Norocului, bilet cu QR și scanner de bilete.
Sălile, prețurile, meniurile, nivelurile cardului și AI-ul vin din același fișier ca la site și server (`backend/supabase/functions/cinema-api/catalog.js`), iar programul de rezervă din `src/data/moviesData.js`; `metro.config.js` le face vizibile pentru Expo.

## Pornire

```bash
cd mobile
npm install
npx expo start
```

Instalează **Expo Go** pe telefon și scanează codul QR afișat în terminal. Telefonul și calculatorul trebuie să fie în aceeași rețea (sau folosește `npx expo start --tunnel`).

Teste: `npm test`.

## Ce face aplicația pe telefon

| Funcție | Cum funcționează |
| --- | --- |
| Notificare cu o oră înainte | După cumpărare, biletul programează o notificare locală la ora filmului minus 1 h. Este gestionată de sistemul de operare, deci ajunge și cu aplicația închisă. Dacă filmul începe în mai puțin de o oră, notificarea vine în 5 secunde; dacă a început deja, nu se programează nimic. Butonul „Trimite o notificare de test” o arată fără să aștepți. |
| Adăugare în calendarul telefonului | Creează direct evenimentul (titlu, loc, durată 2 h 30, note cu locurile) cu alarmă cu o oră înainte. Dacă nu există un calendar scriibil sau permisiunea e refuzată, deschide ecranul de adăugare al sistemului. |
| Salvare bilet în galerie | Capturează cardul biletului (cu QR) ca imagine PNG și o salvează în galeria telefonului. |
| Scanner de bilete | Camera citește codul QR și întreabă serverul: **BILET VALID**, **BILET DEJA FOLOSIT** sau **BILET INVALID**, cu motivul. Nu depinde de adresa IP a calculatorului. Acceptă și linkurile `.../validare?...` generate de site. Biletele vechi, cu sumă de control locală, se verifică fără server. |
| Mod personal la intrare | Pornești „Mod personal la intrare” în scanner și introduci PIN-ul de 6 cifre: fiecare scanare valabilă marchează biletul ca folosit, iar a doua scanare a aceluiași bilet arată „DEJA FOLOSIT”. PIN-ul se schimbă din baza de date (vezi `backend/README.md`). |
| Rezervare în 3 pași | Alegi ziua, sala și ora (IMAX 48, 4DX 52, 3D 36, 2D 30, VIP 60 RON), apoi locurile pe harta reală a sălii, snack bar-ul (meniuri, mărimi, gusturi; la VIP doar extra) și plata. |
| AI și unghi de vizionare | „Alege locurile ideale (AI)” caută locuri libere alăturate, pe mijloc, la două treimi din sală. Pentru locul ales, ecranul din previzualizare se rotește și se micșorează, cu distanța, unghiul și cât din privire ocupă ecranul. |
| Card de membru și roată | Tab-ul Cont arată cardul (nivel, puncte, avantaje). Roata din Program dă 5, 10 sau 15% o dată pe zi; premiul îl alege serverul. |
| Rezervare temporară a locurilor | Când treci la plată, locurile se blochează pe server 5 minute, iar fereastra de plată arată cronometrul. Dacă le-a luat altcineva între timp, afli înainte să plătești. La anulare sau la expirare se eliberează. |
| Conturi | Tab-ul **Cont**: înregistrare și autentificare. Biletele cumpărate din cont apar automat pe orice telefon și pe site. |
| Panou administrator | În tab-ul Cont introduci PIN-ul personalului și contul devine administrator. Apoi „Panou administrator” arată vânzările, încasările și biletele folosite, și permite adăugarea filmelor, schimbarea orelor și scoaterea lor din program. Filmele vin din baza de date. |
| Plată Stripe (test) | Când serverul are cheia Stripe, „Plătește cu cardul” deschide pagina Stripe. Card de test: 4242 4242 4242 4242, orice dată viitoare, orice CVC. După plată revii în aplicație și biletul se emite. Fără cheie, plata rămâne simulată. |
| Bilete comune între dispozitive | Biletele și locurile ocupate sunt pe server (Supabase). Un bilet cumpărat pe PC se adaugă pe telefon din „Biletele mele” cu codul biletului (sau din scanner, butonul „Adaugă la biletele mele”). Locurile luate de alții apar blocate în harta de locuri. |

Permisiunile (notificări, calendar, galerie, cameră) se cer abia când folosești funcția respectivă.

## Structură

- `src/app/` — ecrane (Expo Router): Program, Biletele mele, Scanner, Cont, Rezervare, Bilet, Admin, Plată.
- `src/lib/` — logica: `catalog.js` și `movies.js` (reexportă regulile și programul comune), `cart.js`, `tickets.js` (ID, semnătură, QR), `reminders.js`, `calendar.js`, `gallery.js`, `dates.js`, `validation.js`.
- `src/components/` — hartă de locuri, unghi de vizionare, snack bar, roată, fereastră de plată, card de bilet.
- `src/__tests__/` — teste pentru logică și pentru ecranele de rezervare, bilet și scanner.

## Limitări cunoscute

- Verificat doar prin teste automate și prin generarea bundle-urilor Android și iOS. Nu a fost încercat pe un telefon fizic: dacă ceva nu arată sau nu se comportă bine în Expo Go, spune-mi exact ce.
- Pe Android, Expo Go poate limita accesul la galerie și la notificări. Dacă se întâmplă, o aplicație instalabilă (`npx eas-cli build --profile development --platform android`) rezolvă problema.
- Biletele noi sunt semnate pe server (HMAC). Fără internet la cumpărare, biletul se emite local, rămâne doar pe telefon și nu poate fi validat la intrare (aplicația îl marchează clar).
- Adresa serverului vine din `EXPO_PUBLIC_BACKEND_URL` (implicit proiectul Supabase al acestui repo).
- Oricine are codul unui bilet îl poate adăuga la lista lui (contul nu e obligatoriu).
- Trailerele și paginile IMAX / 4DX / VIP nu sunt în aplicația mobilă.

# Cinema NIII7 — aplicația mobilă (Expo / React Native)

Aplicația telefonului pentru Cinema NIII7 Brașov: program, rezervare locuri, snacks, plată simulată, bilet cu QR și scanner de bilete.
Logica de bilete (ID, semnătura QR, locuri ocupate, reduceri) este aceeași cu cea din versiunea web, deci un bilet cumpărat pe PC se poate valida cu scannerul din aplicație.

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
| Scanner de bilete | Camera citește codul QR și arată **BILET VALID** sau **BILET INVALID** cu motivul. Verificarea se face local, fără internet și fără adresa IP a calculatorului. Acceptă și linkurile `.../validare?...` generate de versiunea web. |

Permisiunile (notificări, calendar, galerie, cameră) se cer abia când folosești funcția respectivă.

## Structură

- `src/app/` — ecrane (Expo Router): Program, Biletele mele, Scanner, Rezervare, Bilet.
- `src/lib/` — logica: `tickets.js` (ID, semnătură, QR), `reminders.js`, `calendar.js`, `gallery.js`, `pricing.js`, `dates.js`, `validation.js`, `movies.js`.
- `src/components/` — hartă de locuri, fereastră de plată, card de bilet.
- `src/__tests__/` — teste pentru logică și pentru ecranele de rezervare, bilet și scanner.

## Limitări cunoscute

- Verificat doar prin teste automate și prin generarea bundle-urilor Android și iOS. Nu a fost încercat pe un telefon fizic: dacă ceva nu arată sau nu se comportă bine în Expo Go, spune-mi exact ce.
- Pe Android, Expo Go poate limita accesul la galerie și la notificări. Dacă se întâmplă, o aplicație instalabilă (`npx eas-cli build --profile development --platform android`) rezolvă problema.
- Semnătura QR este o sumă de control cu sare, calculată pe client: prinde modificările accidentale, nu oprește un atacator hotărât. Securitatea reală cere un server care semnează biletele.
- Biletele sunt păstrate doar pe telefon (AsyncStorage); nu se sincronizează cu versiunea web.
- Scannerul nu marchează biletele ca folosite, deci același cod valid poate fi scanat de mai multe ori.
- Plata este simulată. Trailerele și paginile IMAX / 4DX / VIP / admin nu sunt în aplicația mobilă.

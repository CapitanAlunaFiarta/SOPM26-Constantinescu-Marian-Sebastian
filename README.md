# Cinema NIII7 Brașov — versiunea React

Aplicație de rezervare bilete pentru Cinema NIII7 (Corpul N, Universitatea Transilvania Brașov), construită cu Vite, React 18 și React Router 6. Datele (bilete, încasări, locuri ocupate, temă, card de membru) se păstrează în `localStorage`, iar comenzile trec prin serverul comun când acesta este disponibil.

## Backend comun

Biletele, locurile ocupate și validarea de la intrare trec printr-un API Supabase ([`backend/`](backend/README.md)), folosit de site și de aplicația mobilă. Dacă serverul nu răspunde, site-ul continuă local, ca înainte.

Sălile, prețurile, snack bar-ul, nivelurile de membru și premiile roții sunt definite o singură dată, în [`catalog.js`](backend/supabase/functions/cinema-api/catalog.js), folosit și de site, și de server.

Site-ul are nevoie de versiunea 2 a API-ului (`GET /config` → `"api": 2`). Cât timp serverul publicat este mai vechi, `npm run dev` merge în mod demonstrativ (biletele rămân doar în browser), iar site-ul construit cu `npm run build` afișează programul, dar oprește rezervările. Pașii de publicare sunt în [`backend/README.md`](backend/README.md#publicare).

## Aplicația mobilă

În folderul [`mobile/`](mobile/README.md) este aplicația Expo / React Native: notificări programate, adăugare în calendarul telefonului, salvare bilet în galerie și scanner QR cu validare offline.

## Pornire

```bash
npm install
npm run dev
npm run test:run
npm run build
```

Fișierele video cu trailere (`dune.mp4`, `interstellar.mp4`, `inception.mp4`, `avatar.mp4`, `oppenheimer.mp4`, `spiderman.mp4`, `the_batman.mp4`, `batman_dk.mp4`) se pun în folderul `public/`. Sunt trailerele filmelor vechi; pentru cele din programul actual puneți fișierul în `public/` și calea lui în câmpul `trailer` din `moviesData.js`. Dacă un trailer lipsește, pagina filmului afișează un mesaj și un link de căutare.

## Variabile de mediu (opțional)

Copiază `.env.example` în `.env.local`. Aplicația funcționează și fără ele.

| Variabilă | Rol |
| --- | --- |
| `VITE_TMDB_API_KEY` | încarcă filmele „now playing” de la TMDB |
| `VITE_EMAILJS_*` | trimite biletul pe email prin EmailJS (altfel trimiterea este simulată) |
| `VITE_PUBLIC_URL` | adresa folosită în QR-ul de validare; are prioritate față de detectarea automată din rețeaua locală |

## Scanarea QR de pe telefon

`npm run dev` și `npm run preview` pornesc serverul accesibil din rețea. Dacă site-ul e deschis pe `localhost`, QR-ul folosește automat adresa IP a calculatorului din rețeaua locală (detectată la pornirea serverului), deci un bilet cumpărat pe PC poate fi scanat cu telefonul conectat la același Wi-Fi și arată „BILET VALID”. Dacă firewall-ul Windows întreabă, permite accesul pe rețele private. Dacă IP-ul detectat nu este cel bun (VPN, mai multe plăci de rețea), setează `VITE_PUBLIC_URL=http://IP:5173` în `.env.local`. Biletele cumpărate înainte de această schimbare păstrează vechiul link.

## Funcționalități

- 14 filme cu durată, rating de vârstă american (MPA) și proiecții pe săli; calendar pe 30 de zile, fără orele trecute
- căutare după titlu (cu sau fără diacritice), filtre după dată și format
- 11 săli: IMAX, VIP, 2 x 4DX, 3 mari și 4 mici (ultimele 7 pot rula și 2D, și 3D); fiecare tip are harta lui, iar prețul depinde de formatul proiecției
- sălile mari sunt pentru orele de vârf și filmele populare, cele mici pentru restul; regula este scrisă în [`moviesData.js`](src/data/moviesData.js)
- rezervare în 3 pași: locuri, snack bar, plată; câte un card pentru fiecare sală, cu planul ei la scară, hartă accesibilă de la tastatură (săgeți și Enter), maximum 8 locuri pe comandă
- AI care alege locurile ideale (libere, alăturate, pe mijloc, la două treimi din sală) și unghiul de vizionare: ecranul se rotește după locul ales, cu distanța și unghiul în grade
- snack bar cu popcorn, nachos, sucuri, dulciuri și 4 meniuri; meniul potrivit este recomandat după numărul de locuri, iar la VIP se vinde doar ce nu este inclus în bilet
- card de membru gratuit, odată cu contul: 1 punct la fiecare leu plătit și 3 niveluri (0 / 300 / 800 de puncte) cu 10% / 15% / 25% reducere la snack bar, refill gratuit de la nivelul 2 și 10% la bilete la nivelul 3
- locuri ocupate deterministe pentru fiecare proiecție (film, sală, dată, oră), salvate după cumpărare
- coduri promoționale (`STUDENT20`, `CORPULN`, `VIP15`, `NIII7PRO`, `FREEVIP2`), plată simulată cu validare și protecție la dublu-click
- bilet cu cod unic, QR semnat, descărcare PNG, Google Calendar, fișier `.ics` cu alarmă, reminder prin notificări
- pagina `/validare` verifică semnătura din QR și respinge datele modificate
- Roata Norocului (o învârtire pe zi, 5% / 10% / 15% aplicat automat comenzii, tasta `G`), panou admin la `Ctrl+Shift+A` cu resetare date
- temă întunecată/luminoasă, conversie RON/EUR/USD, meteo și dată prin API-uri cu timeout și valori de rezervă

## Limitări cunoscute

- Cu serverul activ, biletele sunt semnate și verificate pe server (HMAC). Fără server (sau fără internet la cumpărare) site-ul revine la o sumă de control calculată în browser, care nu este securitate reală.
- Panoul admin nu are autentificare și plata este doar simulată.
- Reminderul din browser funcționează doar cât timp pagina rămâne deschisă; `.ics` și Google Calendar sunt varianta sigură.
- Pentru rutele directe (`/validare`, `/film/1`) serverul de hosting trebuie să redirecționeze către `index.html`.

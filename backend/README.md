# Backend Cinema NIII7 (Supabase)

Baza de date și API-ul comun pentru site și aplicația mobilă.

- `supabase/migrations/001_cinema_schema.sql` — schema `cinema` (bilete, locuri rezervate, configurație). Tabelele au RLS activ și nicio politică, deci nu sunt accesibile din API-ul public; doar funcția edge le atinge, printr-o conexiune directă la bază.
- `supabase/migrations/002_holds_accounts_movies_stripe.sql` — rezervări temporare de locuri, legătura bilet–cont, filmele în bază, plățile Stripe.
- `supabase/functions/cinema-api/index.ts` — funcția edge (`verify_jwt` oprit; își face propriile verificări).

## Endpoint-uri

| Metodă | Cale | Rol |
| --- | --- | --- |
| GET | `/config` | dacă plata Stripe e activă și cât durează rezervarea |
| GET | `/movies` | filmele active din program |
| GET | `/slot?key=` | locurile vândute sau rezervate acum pentru o proiecție |
| POST | `/holds` | ține locurile 5 minute cât durează plata (409 dacă sunt luate) |
| DELETE | `/holds/:id` | eliberează rezervarea (la anularea plății) |
| POST | `/tickets` | creează biletul (plată simulată); prețul se calculează pe server; 402 dacă Stripe e activ |
| POST | `/checkout` | pornește plata Stripe Checkout (rezervarea se prelungește la 30 de minute) |
| GET | `/checkout/return` | Stripe trimite aici; redirecționează înapoi în aplicație sau pe site |
| POST | `/checkout/confirm` | verifică plata la Stripe și emite biletul; dacă locurile s-au pierdut, returnează banii |
| POST | `/auth/register`, `/auth/login`, `/auth/refresh` | conturi (Supabase Auth) |
| GET | `/me/tickets` | biletele contului |
| POST | `/admin/claim` | contul curent devine administrator cu PIN-ul personalului |
| GET | `/admin/stats` | vânzări, încasări, bilete folosite (doar admin) |
| GET/POST/PUT | `/admin/movies`, `/admin/movies/:id` | listează, adaugă, modifică sau scoate filme din program (doar admin) |
| GET | `/tickets/:id` | datele biletului (pentru adăugarea lui pe alt dispozitiv) |
| GET | `/validate?id=&sig=` | verifică semnătura pe server și spune dacă biletul a fost folosit |
| POST | `/checkin` | marchează biletul ca folosit; cere antetul `x-staff-pin` |

## Securitate

- Semnătura este HMAC-SHA256 cu un secret generat în baza de date (`cinema.config`), trunchiată la 24 de caractere hex. Secretul nu pleacă niciodată din server.
- ID-urile de bilet sunt aleatoare (10 caractere, ~50 de biți), deci nu se pot ghici.
- PIN-ul personalului se păstrează ca hash SHA-256. După 5 PIN-uri greșite în 10 minute, `/checkin` se blochează 10 minute.
- Schimbarea PIN-ului: `update cinema.config set value = encode(extensions.digest('NOUL_PIN', 'sha256'), 'hex') where key = 'staff_pin_hash';`

- Prețul nu vine de la client: serverul îl calculează din locuri, format, snacks și codul promoțional.
- Stripe: pune cheia secretă de test în Supabase → Edge Functions → Secrets, cu numele `STRIPE_SECRET_KEY`. Fără ea, plata rămâne simulată. Cu ea, biletele cu preț se emit doar după plata confirmată la Stripe. Card de test: `4242 4242 4242 4242`, orice dată viitoare, orice CVC.
- Administrator: te înregistrezi normal, apoi în pagina Cont introduci PIN-ul personalului.

## Limitări

- Fără cheie Stripe, oricine poate crea bilete prin API (nu există limită pe IP).
- Site-ul web nu are ecran pentru adăugarea biletelor după cod; aplicația mobilă are (cu un cont, biletele apar oricum pe ambele).
- Dacă nu există internet la cumpărare, biletul se emite local, fără semnătură de server, și nu poate fi validat la intrare.

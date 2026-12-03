# Backend Cinema NIII7 (Supabase)

Baza de date și API-ul comun pentru site și aplicația mobilă.

- `supabase/migrations/001_cinema_schema.sql` — schema `cinema` (bilete, locuri rezervate, configurație). Tabelele au RLS activ și nicio politică, deci nu sunt accesibile din API-ul public; doar funcția edge le atinge, printr-o conexiune directă la bază.
- `supabase/functions/cinema-api/index.ts` — funcția edge (`verify_jwt` oprit; își face propriile verificări).

## Endpoint-uri

| Metodă | Cale | Rol |
| --- | --- | --- |
| GET | `/slot?key=` | locurile deja rezervate pentru o proiecție |
| POST | `/tickets` | creează biletul; rezervă locurile atomic (409 dacă sunt luate); întoarce id-ul și semnătura HMAC |
| GET | `/tickets/:id` | datele biletului (pentru adăugarea lui pe alt dispozitiv) |
| GET | `/validate?id=&sig=` | verifică semnătura pe server și spune dacă biletul a fost folosit |
| POST | `/checkin` | marchează biletul ca folosit; cere antetul `x-staff-pin` |

## Securitate

- Semnătura este HMAC-SHA256 cu un secret generat în baza de date (`cinema.config`), trunchiată la 24 de caractere hex. Secretul nu pleacă niciodată din server.
- ID-urile de bilet sunt aleatoare (10 caractere, ~50 de biți), deci nu se pot ghici.
- PIN-ul personalului se păstrează ca hash SHA-256. După 5 PIN-uri greșite în 10 minute, `/checkin` se blochează 10 minute.
- Schimbarea PIN-ului: `update cinema.config set value = encode(extensions.digest('NOUL_PIN', 'sha256'), 'hex') where key = 'staff_pin_hash';`

## Limitări

- Plata rămâne simulată; oricine poate crea bilete prin API (nu există conturi și nici limită pe IP).
- Site-ul web nu are ecran pentru adăugarea biletelor de pe alte dispozitive; aplicația mobilă are.
- Dacă nu există internet la cumpărare, biletul se emite local, fără semnătură de server, și nu poate fi validat la intrare.

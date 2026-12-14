# generace.work

One-page landing pro **generace.work** — sub-brand Než zazvoní pro firemní klienty (HR, management, employer branding).

## Stack
- Pure HTML + CSS + Vanilla JS (žádné build tooling, žádné dependencies)
- Google Fonts: Gabarito + Sanchez
- Kontaktní formulář: vlastní serverová funkce `api/contact.js` (Vercel) + Cloudflare Turnstile + odesílání přes Resend
- Static hosting přes Vercel

## Lokální vývoj
```bash
python3 -m http.server 8000
# nebo: npx serve
```

## Deploy
```bash
vercel --prod
```

## Struktura
- `index.html` — single-page markup
- `styles.css` — všechny styly (BEM)
- `app.js` — interakce (nav scroll, form submit, fade-in observer)
- `assets/` — logo, foto kontaktní osoby

## Brand
- Vychází z NZ brand manuálu (Gabarito + Sanchez, navy `#04193c`, červená `#f0324b`, oranžová `#ffa000`, světle modrá `#c9e8fb`)
- Sub-brand vůči Než zazvoni, s.r.o. (IČO 03741561)

## Form
Formulář odesílá na `/api/contact` (`api/contact.js`). Antispam: skryté pole, minimální čas 20 s, Cloudflare Turnstile. E-mail odchází přes Resend.

Proměnné prostředí ve Vercelu: `RESEND_API_KEY`, `TURNSTILE_SECRET`, `MAIL_FROM` (z ověřené domény v Resendu), `MAIL_TO` (výchozí `vancurova@nezzazvoni.cz`). V `index.html` je veřejný site key Turnstile v `data-sitekey` (nyní zástupný `TURNSTILE_SITE_KEY`).

## Domain
`generace.work` (custom doména přes Vercel)

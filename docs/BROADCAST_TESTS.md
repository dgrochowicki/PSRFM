# Pulsar FM — wyniki testów transmisji

Plan: `docs/BROADCAST.md`. Pliki: `broadcast.html` + `js/broadcast.js` (strona do transmisji), `tools/broadcast.mjs`
(wirtualny ekran, Chrome, ffmpeg, pomiar), `.github/workflows/broadcast-pomiar.yml` (pomiar na maszynie GitHuba),
`tools/pfm-broadcast.service` (nadawanie 24/7 na serwerze).

## Jak uruchomić

- **Podgląd w przeglądarce:** `broadcast.html?psr=B0329&style=ridges` (kliknięcie startuje dźwięk; `&clean` bez napisów, `&genre=Experimental Ambient` własna nazwa gatunku jak `--genre` w render.mjs). Napisy 1:1 jak na filmach (drawOverlay w tools/render.mjs); u góry LIVE DATA albo RECORDED DATA.
- **Test do pliku (Linux):** `node tools/broadcast.mjs --min 5 --out /tmp/test.mp4 --style ridges`. Co 10 s pomiar,
  na końcu `WYNIK {…}` z werdyktem. Próg „OK”: strona ≥ 27 kl./s, ffmpeg nadąża (tempo ≥ 0,98), CPU średnio ≤ 85%,
  zero spóźnionych kroków dźwięku.
- **Test bez serwera:** zmienić zamówienie `tools/broadcast-pomiar.json` (`styles`, `cores`, `psr`, `size`, `min`) na gałęzi
  `broadcast` i wysłać; `cores` 2 udaje najtańszy VPS. Wynik w adnotacjach przebiegu „Broadcast – pomiar”.
- **Nadawanie:** `PFM_RTMP=rtmps://a.rtmps.youtube.com/live2/KLUCZ node tools/broadcast.mjs --style ridges` albo usługa
  systemd (`tools/pfm-broadcast.service`, instrukcja w pliku). Klucz nigdy w repo ani w logach (skrypt go ukrywa).

## 18.12.2026 — pierwszy pomiar (kontener testowy, 2 rdzenie, bez karty graficznej)

Stacja B0329+54 (Ambient), 1280x720, 30 kl./s, H.264 veryfast 3000k + AAC 160k, 1 min na styl. Bez sieci NOAA,
więc grało nagranie z 18.10 (obciążenie to samo). Dźwięk w pliku: −14,0 LUFS, szczyt −0,95 dBFS.

| Styl | Strona kl./s | ffmpeg tempo | Spóźnione kroki | CPU śr. | Werdykt |
|---|---|---|---|---|---|
| ridges | 27,9 | 1,00 | 0 | 61% | OK |
| waves | 28,1 | 1,00 | 0 | 71% | OK |
| strings | 3,5 | 1,00 | 182 | 93% | za ciężki |
| aurora | 3,8 | 1,00 | 217 | 95% | za ciężki |
| ridges, 1 rdzeń | 15,5 | 0,72 | 26 | 100% | za słabo |

Wnioski:
- Na serwerze bez karty graficznej transmisja idzie stylem **Ridges albo Waves**. Marble i Cymatics (WebGL) odpadają
  (na procesorze ok. 1 kl./s, pomiar z `tools/render.mjs --cpu`).
- Przeciążony procesor psuje nie tylko obraz, ale i muzykę (spóźnione kroki), więc zapas CPU jest ważny.
- **2 rdzenie wystarczają** na jedną stację w 720p z Ridges; 4 rdzenie to zapas na Waves, 1080p albo drugą stację.
- Do zrobienia: ten sam pomiar w Actions (`cores` 2 i 4, 5 min), potem tydzień niepublicznego streamu na VPS
  z rozliczeniem godzinowym i odsłuch z telefonu.

## 18.12.2026 — przełączanie stacji z pliku broadcast.json

Ten sam kontener (2 rdzenie), 2,6 min: start w trybie „niebo” (grupa ambient, Szczecin) → B0329; po 45 s plik zmieniony
na `jedna`/B1541/waves → przełączone przy najbliższym odczycie (≤ 60 s), cisza przy zmianie 0,68 s, obraz zmieniony;
potem plik z nieznaną stacją B9999 → odrzucony, gra dalej B1541. Przez cały test 28 kl./s, 0 spóźnionych kroków, CPU 59%.

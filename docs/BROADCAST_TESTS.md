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

## 18.12.2026 — Lot i Marmur na GitHubie (B0809, 1280x720, 5 min, dane na żywo)

Maszyna GitHuba, 4 rdzenie bez karty graficznej; 2 rdzenie udawane przez `taskset`.

| Styl | Rdzenie | Strona kl./s | CPU śr. | Spóźnione kroki | Werdykt |
|---|---|---|---|---|---|
| Lot | 2 | 25,6 | 77% | 1 | trochę za słabo |
| Lot | 4 | 27,9 i 28,1 (dwie rundy) | 44% i 47% | 0 | **OK**, głośność −14,0 i −14,3 LUFS |
| Marmur 960 (jak w aplikacji) | 4 | 6 | 88% | 407 | za ciężki |
| Marmur 480 | 4 | 19,5 | 73% | 0 | za wolno |
| Marmur 320 | 4 | 21,7 | 70% | 0 | za wolno |
| Marmur 320 | 2 | 12,8 | 99% | 54 | za słabo |

- Wygląd: autor przyjął 960 („w miarę ok”, 1280 „super, bo ostre”); niższe odrzucił (rozmyte, żyłki „jakby z pikseli”).
- Marmur z tańszym rozciąganiem (`low`) przy 320–640 dawał pusty obraz mimo 30 kl./s (przyczyna nieustalona), wyniki nieważne;
  przy 960 obraz był, 8 kl./s. Od tej pory pomiar sprawdza kontrast i ruch obrazu.
- Marmur z miękkim polem w małej rozdzielczości i osobno rysowanymi żyłkami (e1b0fff): autor odrzucił („wygląda tanio”), cofnięty.
- **Wniosek:** Lot na 4 rdzeniach przechodzi. Marmur w przyjętej jakości nie mieści się na 4 rdzeniach bez karty graficznej.

## 21.12.2026 — serwer OVH VPS-2 (B0809, Lot, 1280x720, 5 min, dane na żywo)

OVH VPS-2 2027, 4 vCPU (Intel Haswell), 8 GB, Ubuntu 24.04, 44,53 zł z VAT za miesiąc (Hetzner CX33 był niedostępny).

| Strona kl./s | min. | ffmpeg tempo | Spóźnione kroki | CPU śr. / maks. | Głośność | Szczyt | Werdykt skryptu |
|---|---|---|---|---|---|---|---|
| 26,7 | 26,1 | 1,00 | 0 | 57% / 60% | −14,0 LUFS | −0,8 dBFS | za słabo (próg 27) |

- Dźwięk bez spóźnień, zapas procesora jest; do progu płynności brakuje 0,3 kl./s. Decyzja o przejściu dalej: Dom.
- Pierwsza próba padła na dźwięku: systemowa usługa PulseAudio gryzła się z kopią uruchamianą przez skrypt.
  Poprawka w instalacji (`tools/pfm-broadcast.service`): `systemctl --global mask pulseaudio.service pulseaudio.socket`.

### Pierwszy niepubliczny stream, 21.12.2026: trzaski i przycinanie (zgłoszenie Doma)

Pomiar wyżej nie wykrył trzasków, bo liczył tylko głośność i spóźnione nuty. Nowy pomiar dziur: `tools/dziury.py`.

| Zmiana (narastająco) | Dziury w dźwięku na minutę | Strona kl./s |
|---|---|---|
| przed | 53 (łącznie 3 s ciszy) | 26,7 |
| bufor dźwięku 8192 zamiast ok. 512 próbek, nuty planowane 0,6 s naprzód | 2 | 24 |
| filtry liczone co 128 próbek (k-rate) | 0 (także przez 5 min) | 24 |
| klatki liczone od początku rysowania | 5, pod koniec minuty | 30 |
| wątek dźwięku z pierwszeństwem (nice −10), ffmpeg nice 5 | 0 | 30 |

- Dźwięk B0809 zajmuje na tym serwerze ok. 65–75% jednego rdzenia. Cięższe stacje zmierzyć `tools/dziury.py` przed puszczeniem.
- Wszystkie zmiany są tylko w transmisji, aplikacja bez zmian.
- 10 minut po tych zmianach: jeszcze 2 dziury (0,2 i 0,6 s). Przyczyna: ogranicznik w AudioWorklet przełącza Chrome na osobny
  wątek dźwięku, w którym spóźnienie to od razu cisza, mimo ok. 0,7 s zapasu w PulseAudio. W transmisji ogranicznik robi więc
  ffmpeg (`alimiter`, −1 dBFS), a strona gra o 6 dB ciszej. Stacje z BitCrusherem (Vela, Krab, J0437) nadal włączają ten
  osobny wątek: przed puszczeniem ich na stream zamienić go na WaveShaper jak w `terzan3`.
- Obraz (błyski, nuty) ma w transmisji własny zegar z `getOutputTimestamp`: przy dużym buforze Tone.Draw gubił spóźnione nuty.
- Bufor powyżej 8192 próbek nic nie daje (Chrome go nie przyjmuje). Koszt dźwięku: pogłos ok. 1/3, reszta rozłożona równo.
- Uwagi Doma po odsłuchu: trzasków nie słychać (przed ostatnią zmianą), obraz „w miarę”, za dużo świecących nieruchomych
  gwiazd (zmniejszone w `js/broadcast.js`), zapalania nut nie widać (oznaczenie do zmiany, pomysł do ustalenia).

### 21.12.2026, dalej: przerwy do 11 s i spóźnione nuty

- Dozór (`tools/dozor.py`) złapał w 25 minut 12 przerw, najdłuższa 11,4 s. Profil wątku dźwięku: w ciężkich chwilach wszystko liczy
  się ok. 1/3 dłużej, bez jednego winowajcy; najpewniej rdzeń zwalnia przez sąsiadów na maszynie (nie do potwierdzenia od środka).
- Próbkowanie na stronie 32 kHz zamiast 44,1: wątek dźwięku 47% rdzenia zamiast 70%. B0809 nie ma prawie nic ponad 2 kHz.
- Muzyka wyprzedzała obraz: ffmpeg otwiera dźwięk ok. 1 s po obrazie i zaczynał oba od zera (teraz `-isync 0`), a zegar obrazu
  skakał. Teraz po ok. 20 s od startu różnica do 25 ms (`tools/zgranie.py`).

### 21.12.2026, wieczór: dozór i próby awarii (wersja 4dccbd7)

- Dozór przez 45 minut (15:20–16:05 UTC): **0 przerw**, wątek dźwięku średnio 48% rdzenia, najwyżej 60%.
- Przy samym starcie transmisji dozór liczy kilkanaście przerw po 1–2 ms (razem 20 ms); w trakcie grania ich nie ma.

| Próba | Serwer nadaje znowu po | YouTube |
|---|---|---|
| ubity Chrome | ok. 40 s | patrz niżej |
| brak sieci przez 45 s | 10–15 s od powrotu sieci | patrz niżej |
| restart całego serwera | poniżej minuty | patrz niżej |
| jeden restart usługi (16:43:51 UTC) | 8 s | obraz stanął, plansza startowa, potem **wrócił sam** |

- Po trzech pierwszych próbach, robionych jedna po drugiej, YouTube Studio zostało na „Przygotowuję transmisję” mimo sygnału
  „Doskonały”. Pomogło: `systemctl stop pfm-broadcast`, 60 s ciszy, `start`, odświeżenie strony. Nie wiadomo, która próba to zrobiła.
- Przełącznika automatycznego kończenia w Studio przy tej transmisji nie znaleźliśmy; po zwykłym restarcie nie jest potrzebny.
- Do sprawdzenia po nocy: przerwy, klatki, liczba restartów, zużycie pamięci (w ciągu dnia urosło z 1411 do 1717 MB,
  restart o 16:43 UTC zaczyna liczenie od nowa).

## 22.12.2026 — pierwsza noc (OVH, B0809, Lot)

- 17 h nadawania: 0 przerw w dźwięku w trakcie grania, 6074 pomiary po 10 s, 14 razy chwilowo poniżej 29 kl./s, CPU średnio 51%,
  najwyżej 73%. Dom: na YouTube „leci, gra elegancko”.
- O 7:20 transmisja się zrestartowała: automatyczne poprawki Ubuntu (krb5) i `needrestart` restartował usługi z nowymi bibliotekami.
  Wyłączone tylko dla transmisji: `/etc/needrestart/conf.d/pfm.conf` (`$nrconf{override_rc}{qr(^pfm-broadcast)} = 0;`).
- **Pamięć:** proces strony w Chrome rośnie o ok. 300 MB na godzinę (pamięć JS stoi na 25–50 MB, inne procesy Chrome stoją).
  Przez noc zajęta pamięć 1,2 → 3,5 GB; przy 8 GB padłoby po ok. dobie. Przyczyna (dźwięk czy obraz) do znalezienia w chmurze.
- Na razie: odświeżanie strony o 4:00, 12:00 i 20:00 czasu polskiego (`PFM_ODSWIEZ`, Dom: „nawet 3 razy na 24h”). ffmpeg nadaje
  dalej, stara strona ścisza się i pokazuje planszę „PSR.fm · back in a moment”, nowa wczytuje się w świeżym procesie.
  Próba 10:14 UTC: nowa strona po 7,8 s, bez restartu usługi, potem 30 kl./s i 0 spóźnionych kroków.

### 22.12.2026 — skąd rośnie pamięć (chmura, `broadcast-pamiec.yml`, po 12–20 min, przyrost procesu strony w MB/h)

| Próba | MB/h |
|---|---|
| całość B0809 + Lot | 874 (powtórki 769, 745) |
| bez napisów | 821 |
| B0329 + Lot | 652 |
| B0809 + Grzbiety | 416 |
| bez nut (sam obraz) | 367, 360 |
| bez obrazu (same nuty) | 329 |
| całość, wymuszone sprzątanie co 60 s | 400 |

- W chmurze rośnie ok. 3 razy szybciej niż na serwerze (szybsza maszyna rysuje więcej). Pamięć JS stoi.
- Zrzut memory-infra: rośnie tylko `partition_alloc/partitions/buffer` w procesie strony (94 → 137 MB w 10 min);
  płótna, GPU, V8 i dźwięk stoją. Około połowy to śmieci, które Chrome sprząta rzadko (mała sterta JS), reszta rośnie też
  przy samym Locie, najpewniej w rysowaniu płótna 2D. Dokładnego miejsca nie szukaliśmy.
- Bez sprzątania co minutę (Dom: co minutę to za często; razem uznaliśmy, że niepotrzebne): wystarcza odświeżanie strony 3 razy na dobę (świeży proces, cała pamięć wraca;
  12:00: 2074 → 1404 MB). Przełączniki prób zostają: `PFM_EXTRA` (novis, nomusic, clean), `PFM_GC`, `PFM_DUMP`.
- Odświeżanie o 20:00 (19:00 UTC): nowa strona po 7,4 s, Chrome 4284 → 1403 MB (po 8 h, ok. 360 MB/h). Od 14:27 do 20:02
  2009 pomiarów, 16 chwilowo poniżej 29 kl./s, 0 spóźnionych kroków, 0 restartów usługi; przerwy w dźwięku tylko w minucie wymiany.
- **22.12.2026 wieczorem: transmisja publiczna** (Dom).

### 23.12.2026 — pierwsza publiczna noc (serwer OVH)

- 21:12–6:54 UTC: 3488 pomiarów, 6 chwilowo poniżej 29 kl./s, 0 spóźnionych kroków, CPU średnio 51%, najwyżej 76%.
- **3:08 czasu polskiego (02:08:49 UTC): YouTube zerwał połączenie** (ffmpeg: `Broken pipe`, „session has been invalidated”).
  Po naszej stronie nic się nie działo (29,5 kl./s, CPU 50%, Chrome 4,1 GB). systemd uruchomił usługę po 10 s, ffmpeg nadawał
  znowu o 02:09:07, czyli ok. 18 s przerwy. Wygląda na zwykłe rozłączenie po stronie YouTube; jeśli będzie się powtarzać,
  ffmpeg może łączyć się ponownie sam, bez restartu strony.
- Restart serwera o 4:00 (03:00 UTC, po aktualizacji jądra): system wstał w 4 s, jądro 6.8.0-155, `reboot-required` zniknął,
  `pfm-broadcast` i `pfm-dozor` ruszyły same (transmisja od 03:00:13). Zaraz potem odświeżanie o 4:00 (nowa strona po 7,0 s).
- Dozór: przerwy w dźwięku tylko w minutach restartu (02:09) i rozruchu (03:00), poza nimi 0.
- Pamięć po 4 h od rozruchu: Chrome 3,2 GB (jak wcześniej: ok. 400 MB/h, odświeżanie o 12:00 ją oddaje).
- Odświeżanie o 12:00 (11:00 UTC): nowa strona po 7,4 s, Chrome 4326 → 1414 MB (po 8 h od rozruchu). Bez restartu usługi,
  przerwy w dźwięku tylko w minucie wymiany. Od 7:54 do 13:12: 1911 pomiarów, 0 spóźnionych kroków, CPU średnio 53%.
- Chwilowe spadki poniżej 29 kl./s (70 pomiarów, najniżej 28,5; ffmpeg cały czas 30) zbierały się przy starzejącej się
  stronie: po kilka na godzinę do 10:00, 7–13 na 10 minut od 11:10 do 12:00. Po wymianie strony 0. Odświeżanie
  co 8 h pomaga więc też płynności, nie tylko pamięci. Po wymianie znowu ok. +600 MB w pierwszej godzinie, potem wolniej.
- Odświeżanie o 20:00 (19:00 UTC): nowa strona po 7,3 s, Chrome 4414 → 1397 MB. 0 restartów usługi od 4:00.
- **Pierwsze przerwy w dźwięku poza wymianą strony** (dozór, czas polski): 17:06 (0,8 s), 18:46 (0,4 s), 19:01 (kilka po
  0,2–0,6 s w 3 s), 19:05 (0,9 + 0,6 + 0,4 s), 19:18 (0,7 s). Wtedy strona 28,2–29,7 kl./s, CPU 55–61%, Chrome 3,6–4,2 GB,
  0 spóźnionych kroków. Chwilowe spadki poniżej 29 kl./s na godzinę (UTC): 15 → 4, 16 → 18, 17 → 63, 18 → 74; po wymianie
  o 20:00 jeden na 105 pomiarów. Wniosek: strona starsza niż ok. 5 h zaczyna gubić dźwięk; w nocy i rano (ta sama długość)
  przerw nie było, więc nie zawsze. Od 13:12 do 20:00: 2447 pomiarów, 159 poniżej 29 kl./s, 0 spóźnionych kroków, CPU średnio 55%.
- Decyzja (Dom, 23.12.2026): odświeżanie co 6 h, 4:00, 10:00, 16:00 i 22:00. Nowy rozkład wchodzi z restartem usługi
  o 22:00 (zamiast wymiany strony, jednorazowo; YouTube wznawia sam).

### 24.12.2026 — noc z odświeżaniem co 6 h

- Restart o 22:00 (21:00 UTC): nadawanie po 7 s, zaraz potem odświeżanie z nowego rozkładu. Odświeżanie o 4:00 (po 7,7 s,
  Chrome 3806 → 1414 MB) i o 10:00 (7,4 s, 3823 → 1406 MB). 0 restartów usługi.
- 22:01–11:40: 4914 pomiarów, **0 poniżej 29 kl./s**, 0 spóźnionych kroków, CPU średnio 53%, najwyżej 69%.
- **Przerwy w dźwięku dalej są** (poza wymianą strony ok. 30 w 13 h, 1–7 na godzinę; 14 × 184 ms, 3 × 370, 2 × 742, raz 1142 ms).
  Długości to wielokrotności ok. 185 ms, czyli całe bufory dźwięku (8192 próbek) wypadają naraz. Przy świeżej stronie też,
  więc to nie wiek strony.
- Wątek dźwięku Chrome (dozór, „liczy”, średnio na godzinę): 21–23.12 ok. 45%, od 23.12 ok. 16:00 UTC 52–56%, skoki
  do 65–92% przy przerwach; „czeka” ok. 1,5–2,7%, „steal” najwyżej 1,8% (host nie zabiera procesora).
- W tym samym czasie wiatr słoneczny przyspieszył: 326 km/s (23.12, 12 UTC) → 408 (16 UTC) → 545 (24.12, 4 UTC) → 660 (8 UTC).
  Prawdopodobna przyczyna: przy szybkim wietrze B0809 liczy więcej (jaśniejsze filtry, więcej zmian nut), a wątek dźwięku
  i tak pracuje na połowie rdzenia. Do potwierdzenia pomiarem w chmurze (B0809, wiatr 350 i 650 km/s).
- **Pomiar kosztu dźwięku B0809 w chmurze** (`tests/koszt.mjs`, workflow „Koszt dźwięku”; offline, 32 kHz, lżejsze filtry jak
  w transmisji; część rdzenia runnera potrzebna do grania na żywo): wiatr 350 km/s 25,7%, 650 km/s 25,2%, 650 km/s i gęstość 15
  26,1%. **Sam dźwięk przy szybkim wietrze nie liczy więcej.** Wspólne efekty (pogłos, chorusy, echo, mastering; wszystkie głosy
  odłączone) 17,2%, czyli dwie trzecie. Głosy: Akordy 2,5, Melodia 2,4, Tło 1,4, Bas 0,3, Stopa 0,1 pkt%.
  Wniosek: wzrost obciążenia wątku dźwięku na serwerze od 23.12 po południu to nie więcej pracy dźwięku, tylko najpewniej
  wolniejsze liczenie przy zajętym procesorze (Lot przy szybkim wietrze rysuje więcej) — do sprawdzenia.

## 26.12.2026: przerwy w dźwięku poza odświeżaniem, 24.12 16:00 – 26.12 11:00

Serwer OVH (4 rdzenie), B0809, Lot. 43 h bez zerwania połączenia, 0 spóźnionych kroków, obraz 28,4–30 kl./s.
Dozór: 524 przerwy, z czego ok. 500 to 1–11 ms w kilku sekundach odświeżania strony (co 6 h). Poza odświeżaniem 24,
w tym dłuższe: 1737 ms (24.12 18:35 UTC), 2000 ms (25.12 11:30), 927, 742 ×3, 623, 556 ms; prawie zawsze 3.–7. sekunda minuty.

Sprawdzone: to nie pobieranie danych NOAA (strona pobiera ok. 12–20 s po pełnej minucie) ani ustawień z GitHuba
(ok. 12–15 s po minucie, `git fetch` 0,4 s, 12% rdzenia). Procesora nie brakuje: „czeka” i „steal” w normie, CPU 51–61%.
Za to wątek dźwięku przy każdej dłuższej przerwie liczy więcej: 79% (zwykle 46–52), 67, 63, 56%. **Wniosek: chwilami sama
muzyka jest cięższa do policzenia i Chrome nie zdąża**; dlaczego przy początku minuty, nie wiadomo.

Następny krok (autor: „dopisz zapis zdarzeń i włącz o 16:00”): `js/broadcast.js` co 10 s pisze do logu linię
„zdarzenia: nut/s szczyt N o MM:SS, średnio X · akord, dane, forma, rozbłysk” (wyłączenie `&bez-zdarzen`). Wchodzi przy
odświeżeniu strony o 16:00 bez restartu transmisji. Odczyt: `journalctl -u pfm-broadcast -o cat | grep zdarzenia`
obok `journalctl -u pfm-dozor -o cat | grep PRZERWA`.

## 26.12.2026, wieczór: pierwsza dłuższa przerwa z zapisem zdarzeń (15:00 – 22:20 UTC)

Serwer OVH, B0809, Lot. Bez zerwania, 0 spóźnionych kroków, obraz 29,8–30 kl./s, CPU 48–62%.
Dozór: 100 przerw, prawie wszystkie drobne przy odświeżeniu strony (15:00:18 i 21:00:06, najdłuższe 1106 i 1226 ms, jak zwykle).
Poza odświeżeniem jedna dłuższa: **742 ms o 16:52:05**, znowu w 4.–5. sekundzie minuty, wątek dźwięku 59,5% (zwykle 42–46).
Zdarzenia wokół niej nic szczególnego: nuty 2–2,5/s (szczyt 5 o 51:57), akord 51:58, dane dopiero 52:16, forma 52:18.
**Wniosek: przerwy nie wywołuje zmiana akordu, nowa nuta ani dane**; zbieramy dalej, transmisja się nie tnie (autor: reagujemy przy groźbie cięcia).

## 27.12.2026: odświeżanie nie rusza, bo jsDelivr blokuje serwer (26.12 22:20 – 27.12 21:30 UTC)

OVH, B0809, Lot. Usługa od 23.12 21:00 UTC bez restartu, rozłączeń 0, spóźnione kroki 0, strona 27,5–29,4 kl./s, ffmpeg 30,
CPU do 65%. Przerwy w dźwięku (dozór): 280 przez dobę, prawie wszystkie przy odświeżaniu (najdłuższe 1146 ms o 03:00, 1088 ms
o 09:00, 1171 ms o 15:00, 1007 ms o 21:00), poza nim jedna: 742 ms o 01:30:03.

**Odświeżenia o 15:00 i 21:00 UTC nie ruszyły** („błąd strony: Tone is not defined”, `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`):
jsDelivr (Cloudflare) zwraca adresowi serwera 403 z `cf-mitigated: challenge` (z innej sieci 200). Transmisja grała dalej
na starej stronie (tak ma działać), ale ta rośnie: o 21:30 Chrome 5,2 GB przy 7,7 GB RAM (po udanym odświeżeniu ok. 1,4 GB),
więc przy kolejnych nieudanych odświeżeniach groziło zabraknięcie pamięci.

Wniosek i zmiana: `broadcast.html` bierze Tone.js 14.8.49 z kopii w repo (`vendor/tone-14.8.49.js`, ten sam plik, MIT),
nie z jsDelivr. Serwer podaje go z dysku, więc zadziała przy najbliższym odświeżeniu (03:00 UTC) bez restartu usługi.
Aplikacja dla słuchaczy dalej bierze Tone z jsDelivr (u nich działa).

Sprawdzenie 28.12.2026, 03:00 UTC: odświeżanie z Tone.js z repo ruszyło („nowa strona po 7.7 s, Chrome 6371 → 1425 MB”),
usługa bez restartu. Przed nim Chrome urósł do 6,4 GB (18 h bez odświeżenia).

## 30.12.2026: przerwa 5,5 s o 17:43 UTC (wątek dźwięku 97,5%)

OVH, B0809, Lot. Usługa od 23.12 21:00 UTC bez restartu, 0 spóźnionych kroków, obraz 29,4–30 kl./s, CPU ok. 55%, pamięć jak
zwykle (odświeżanie co 6 h, Chrome ok. 3,8 → 1,4 GB). Przerwy ≥ 1 s w 7 dni: 21, prawie wszystkie przy odświeżaniu (ok. 1–1,2 s).
Dziś poza odświeżaniem: 01:52 (1152 ms), 14:09 (1520), 16:44 (1405), **17:43 (5478 ms, słyszalne cięcie)**.
Wątek dźwięku Chrome (dozór, „liczy”): przed 17:43 66,9%, w trakcie przerwy **97,5%** (zwykle ok. 50%); „czeka” i „steal” w normie,
brak zadań cyklicznych w tej chwili, cały procesor 45% wolny. Przed każdą z czterech przerw, 3–8 s wcześniej, B0809 zmieniał akord
w najgęstszym miejscu melodii (zapis zdarzeń: szczyt 8–9 nut/s i „akord”). Przy zmianie akordu stary gaśnie 7 s, a nowy narasta,
a każda nuta Rhodesa (FM) brzmi jeszcze 2,5 s po puszczeniu: naraz ok. 25 nut melodii. (Wniosek z 26.12 „nie wywołuje zmiana
akordu” był z jednej przerwy; przy czterech wzór jest wyraźny, ale nie każdy taki moment kończy się przerwą.)

Zmiana (autor: „wprowadź ograniczenie nut w transmisji”): w `js/broadcast.js` nuta melodii B0809 wybrzmiewa 0,8 s zamiast 2,5 s
(tylko transmisja). Wchodzi przy najbliższym odświeżeniu strony, bez restartu. Do sprawdzenia: przerwy poza odświeżaniem i „liczy”
przy zmianach akordu przez kolejną dobę.

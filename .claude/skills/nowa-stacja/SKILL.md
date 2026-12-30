---
name: nowa-stacja
description: Budowa nowej stacji (gatunku na pulsarze) albo przeróbka brzmienia istniejącej w Pulsar FM. Użyć ZAWSZE przed pisaniem lub zmianą gatunku w js/audio/genres.js, przy nowym pulsarze na mapie, przy pracy z nagraniem-przykładem autora i przy uwagach autora do brzmienia stacji.
---

# Nowa stacja w jakości „pro”

Autor ocenia stację uchem, od pierwszego odsłuchu. Stacje, które od razu mu się podobały (Ambient, Hip-hop, Trip-hop, Downtempo, Deep house, House, Dub, B0809), stały na **prawdziwych próbkach** albo na **zaprojektowanych brzmieniach**. Stacje, które grzęzły w poprawkach (Electro v1–v3, Space rock, Folktronica, B1133), stały na gołych syntezatorach Tone.js dopasowanych do pomiaru. Autor (29.12.2026): „brzmią źle syntetycznie, jak tani syntezator, to ma być pro”, „czasem robisz utwór zajebisty od razu, a tu znowu grzęźniemy w bylejakości”.

## 1. Najpierw rozmowa, nie budowanie

- **Przykład od autora (nagranie w `docs/research/examples/`) to tylko daleka referencja, żeby zobaczyć, o co chodzi w stylu** (autor, 30.12.2026: „jak robisz sam, to wychodzi to lepiej o 1000 razy, niż jak staramy się odwzorować przykład”). Electro v1–v4 odwzorowywało przykład (warstwy, nazwy, kroki, brzmienia z pomiaru) i grzęzło; v5 zrobione po swojemu („jedna idea zamiast pięciu warstw”) autor uznał za „zajebiste”. Nie mierzyć przykładu krok po kroku, nie kopiować jego warstw, wzorów ani brzmień. Autor: „to ma być nasza stacja, nasz utwór”.
- **Jedna wyraźna idea**, wokół której kręci się utwór (Electro: jeden riff z wiatru; Dub: bas gra melodię; B0809: wiolonczele), zamiast wielu warstw grających każda swoje. Do tego forma: zejście, narastanie, wejście (autor o przejściu w Electro: „mega”).
- Zanim powstanie kod, krótko: co jest charakterystyczne dla gatunku, skąd weźmiemy każde brzmienie (punkt 2), co gra wiatr, a co pulsar.
- Pulsar z ATNF (tempo 1:1 z błysków, bez mnożenia), sprawdzić, że tempo nie dubluje innej stacji.

## 2. Skąd brzmienie (najważniejsze)

Dla każdej warstwy wybrać źródło w tej kolejności:

1. **Prawdziwe próbki CC0** (VCSL, FreePats, `audio/`, opis w `audio/README.md`). Instrumenty akustyczne zawsze z próbek.
2. **Emulacja konkretnego sprzętu**, jeśli gatunek na nim stoi (TR-808/909, TB-303, Juno, string machine): odtworzyć jego układ (np. hi-hat 808 = 6 kwadratów 205,3/304,4/369,6/522,7/540/800 Hz → pasmowy → obwiednie), a nie „coś podobnego”.
3. **Zaprojektowana synteza**: kilka warstw na brzmienie (transjent + ciało + ogon), rozstrojenie, ruch filtra, nasycenie, przestrzeń.

Nie wolno: jeden `Tone.Synth`/`MonoSynth` z domyślną barwą jako instrument; brzmienie „dopasowane do widma” bez projektu; ten sam pad co w innych stacjach (autor: „pad jest ten sam gdzie wszędzie i już jest nudny”). **Każda stacja ma własne instrumenty** (zasada z 3.11.2026).

Perkusja nie może być „zachowawcza”: stopa z atakiem (szybki spadek wysokości, klik), werbel z wyraźnym szumem („snappy”), hi-haty żywe (losowa siła, akcenty, otwarte, przejścia, rolki).

## 3. Reguły jakości (CLAUDE.md, 7.12.2026)

Chorus albo pogłos na akordach, tle i melodii; nasycenie basu (po nim głośność, nie przed); pełne akordy (septyma, nona; w house bez prymy); tło z górnoprzepustowym ok. 150 Hz; swing i losowa siła; pompowanie pod stopą; syntezatory z sustain 0 krótsze niż odstęp uderzeń.

## 4. Dane

Melodia z wiatru (`windMelody()`, `E.mel(i,t)`), Bz zmienia skalę i nic nie ucina, gęstość wyznacza ilość. Pulsar robi styl, ton i brzmienie; Słońce dodaje melodię.

## 5. Technika w kodzie

- Gatunek w `GENRES` (`js/audio/genres.js`), `make(B)` → `{ mix, nodes, tun, step, pulse }`.
- Wpis w `mix`: syntezator albo `{ output: Tone.Volume }` (inaczej test dymny pada na `volume.value`).
- Nazwy warstw to role po polsku (Melodia, Akordy, Tło, Bas, Stopa…); wyjątek: Electro (nazwy z nagrania). Nowe nazwy perkusji dopisać do `DRUM_ROLES` w `js/audio/player.js` i do wyrażenia w `js/visual/tracks.js`.
- Nowa stacja: `dev: true` w `js/pulsars.js`; przeróbka: `devGenre`. Na mapę dla wszystkich dopiero po akceptacji autora.
- Kolory w `MARBLE_PAL` (`js/visual/marble.js`).

## 6. Pomiar i wydanie (w chmurze, nigdy lokalnie)

1. `STACJA` w `.github/workflows/loudness.yml` → wysłać na `techno` → czekać `sleep 300` → tabela warstw względem stopy z adnotacji; proporcje (house/techno: bas −3, akordy −8, melodia −10, tło/klaps/otwarty hi-hat −12, hi-hat −14), potem `level`; zwykle 2 rundy.
2. Zielony test dymny → podbić `?v=` → commit „Wydanie: …” → `git push origin techno:main` → sprawdzić curlem.
3. `node tools/stacje.mjs`, opis w `docs/DZWIEK.md` i wiersz w tabeli w `CLAUDE.md`.
4. Autorowi link `https://dgrochowicki.github.io/PSRFM/?dev&psr=<ID>`.

## 7. Przed wysłaniem autorowi zapytaj siebie

Czy każda warstwa brzmiałaby dobrze sama, solo, na dobrych słuchawkach? Czy któryś instrument jest gołym oscylatorem? Czy coś jest skopiowane z przykładu albo z innej stacji? Jeśli tak, poprawić przed wysłaniem.

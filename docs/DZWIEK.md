# Jak powstaje dźwięk w Pulsar FM

**W skrócie:** każdy dźwięk jest syntezowany na żywo w przeglądarce, przez Web Audio API i bibliotekę Tone.js. Nie ma nagrań, sampli ani modelu AI. Przeglądarka liczy falę dźwiękową matematycznie, w czasie rzeczywistym, z kilku prostych klocków. To, *co* grają te klocki, decydują reguły kompozycji napisane w kodzie, a dane z kosmosu przestawiają ich parametry.

## 1. Klocki, z których składa się każdy dźwięk

| Klocek | Co to jest | Przykład w aplikacji |
|---|---|---|
| **Oscylator** | generator czystej fali o danej częstotliwości: sinus (gładki), piła (jasna, „brzęcząca”), prostokąt (pusty, „8-bitowy”), trójkąt (miękki) | bas w techno i dubie (sinus), plamy syntezatora (piła) |
| **Oscylator „fat”** | kilka lekko rozstrojonych oscylatorów naraz; daje szeroki, chóralny dźwięk | pad w ambiencie, chór, akord „braam” |
| **Oscylator z harmonicznymi** | własna mieszanka tonu podstawowego i alikwotów | organy w chorale (7 harmonicznych) |
| **Ciąg impulsów** | wąskie impulsy o zadanej częstotliwości | **sam pulsar**: Vela, Krab, J0437 i Terzan 5 grają swoją prawdziwą częstotliwością obrotu |
| **Synteza FM** | jeden oscylator moduluje częstotliwość drugiego; daje metaliczne, dzwonkowe i szklane barwy | melodia Terzana 5, dzwon w drone |
| **Membrana** | sinus z gwałtownie opadającą wysokością | stopa w techno, kotły w chorale, trailerowe „buuum” |
| **Szum** | biały (ostry) albo różowy (głębszy) | hi-hat, klaps, trzaski, wiatr w drone, „szum” przy rozbłysku X |
| **Obwiednia** | kształt głośności w czasie: atak, opadanie, podtrzymanie, wybrzmienie | ta sama piła z długim atakiem to plama, z krótkim to stab |

## 2. Obróbka (efekty)

| Efekt | Do czego |
|---|---|
| **Filtr** (dolno-, górno-, pasmowoprzepustowy) | jasność dźwięku. Główne „pokrętło” sterowane prędkością wiatru. Filtr pasmowy imituje samogłoskę w chórze. |
| **Pogłos** (9 s) | przestrzeń, wspólna dla wszystkiego |
| **Echo** (delay) | powtórzenia; w dubie bardzo długie, z dużym sprzężeniem |
| **Przester** | brud: glitch, akord „braam” przy rozbłysku |
| **Nasycenie** (Chebyshev) | dodaje harmoniczne do basu w techno, żeby był słyszalny na małych głośnikach |
| **Chorus, vibrato** | drżenie i szerokość: poświata Kp, szklana harmonijka, chór |
| **LFO** | powolna, ciągła zmiana parametru, np. filtra w drone |
| **Limiter** | na samym końcu, żeby nic nie przesterowało |

Droga sygnału: instrumenty gatunku → (echo / filtr / przester) → pogłos → limiter → głośnik.

### Mastering na wyjściu (6.12.2026)

Wszystkie gatunki przechodzą na końcu przez ten sam łańcuch (`initAudio()` w `js/audio/player.js`): podniesienie o `MASTER_GAIN`, górnoprzepustowy 28 Hz (porządek w najniższym basie), kompresor sklejający (próg −16 dB, 2:1, miękkie kolano), półka +1,5 dB od 9 kHz (powietrze) i ogranicznik z wyprzedzeniem 5 ms do −1 dBFS (`js/audio/limiter.worklet.js`). Przed nim każdy gatunek ma stałą poprawkę `level`, wyliczoną z pomiaru w chmurze (`tests/loudness.mjs`), więc każda stacja gra około −14 LUFS, jak w Spotify i YouTube, a różnią się najwyżej o 1 dB.

## 3. Kompozycja: kto decyduje, co zagrać

- **Zegar.** Tone.js odlicza szesnastki w tempie wyznaczonym przez pulsar. W każdej szesnastce gatunek decyduje, co zagrać (`step(t, s, bar)` w `GENRES`).
- **Puls pulsara.** Przy wolnych pulsarach osobny zegar uderza dokładnie co okres pulsara (np. co 0,7145 s) i gra stopę, głęboki bit, kocioł albo hi-hat, zależnie od gatunku.
- **Głośność warstw oceniać na wyjściu.** Pomiar przy źródle myli: nie widać filtrów, pogłosu i echa ani czułości ucha. Mierzyć każdą warstwę solo na `A.master`, z ważeniem A i przez pełny cykl filtra (Deep i Minimal techno 3.11.2026: stopa około -46 dB, tło około -60 dB).
- **Jedna melodia z wiatru (`windMelody()`, wszystkie gatunki).** Te same dane dają te same nuty i pauzy, nowy pomiar je zmienia. Gatunek dodaje tylko swój instrument, tempo, rytm, rejestr i skalę; dlatego słychać ten sam kształt, a nie te same częstotliwości. Bez danych, także w Burzy pod `?dev`, gra własny motyw.
- **Akordy z wiatru (Deep, Minimal techno).** Co 4 takty akord: średnia z kolejnych 4 z ostatnich 16 minut wybiera stopień z `WIND_CHORDS`, od ciemnego do jasnego. Za akordem idzie plama i bas.
- **Harmonia.** Każdy gatunek ma dwie skale (jasną i mroczną) i krótki ciąg akordów zapisany jako stopnie skali. Akordy buduje się z tercji.
- **Melodia.** Klasa `Motif`: krótka fraza (8–16 kroków), która się powtarza, a co kilka taktów zmienia jedną nutę. Co kilkanaście taktów powstaje nowa fraza. Dzięki temu słychać melodię, a nie losowe nuty.
- **Rytm.** Wzory perkusyjne to tablice „gra / nie gra” na 16 kroków, losowane od nowa co kilka taktów.
- **Forma.** W techno co 16 taktów są 2 takty bez stopy (oddech przed nową frazą).
- **Strojenie.** Przy szybkich pulsarach cały utwór jest transponowany do nuty najbliższej częstotliwości pulsara i dostrajany w centach. Np. J0437 (173,7 Hz) to F3 o 9 centów niżej, więc cała muzyka jest o 9 centów niżej niż czyste F.

### Jak wiatr pisze melodię (opis dla autora, 16.11.2026)

**Skąd 16 minut.** To decyzja muzyczna, nie fizyczna. Fraza ma 16 kroków, bo tak zwykle buduje się muzykę (16 ósemek to dwa takty na 4/4). Do tego jeden pomiar to jeden krok, a NOAA daje pomiar co minutę, więc 16 kroków to 16 minut wiatru. Pobieramy 17 wartości (`windTail`), bo o tym, które nuty grają, decyduje zmiana między kolejnymi minutami, a z 17 pomiarów wychodzi 16 zmian. Fraza 8- albo 32-krokowa dałaby okno 8 albo 32 minut; nic w danych nie wyróżnia 16 minut.

**Wysokość nuty (`windDegrees`).**
1. Z 16 minut bierzemy najwolniejszą i najszybszą prędkość.
2. Najwolniejsza to najniższy stopień skali (0), najszybsza to najwyższy (7, oktawa wyżej). Reszta rozkłada się proporcjonalnie między nimi.
3. Rozpiętość liczymy jako co najmniej 6 km/s, żeby drgania o 1–2 km/s nie rozciągały się na całą oktawę.
4. W `windMelody()` nuta skacze najwyżej o 2 stopnie od poprzedniej, żeby melodia płynęła.

Wysokość zależy więc od tego, jak wiatr zmieniał się względem siebie w tych 16 minutach, a nie od samej prędkości. Sama prędkość działa osobno, na jasność brzmienia (filtry).

**Które nuty grają (`windPeaks`).**
1. Dla każdego kroku liczymy, o ile wiatr zmienił się względem poprzedniej minuty (`windChange`).
2. Gra n kroków z największą zmianą, reszta to pauzy.
3. n zależy od gęstości w skali logarytmicznej (`melodyNotes()`, od 6.12.2026; wcześniej liniowo 1–20 p/cm³, więc prawie zawsze wychodziło 6): 0,5 p/cm³ → 4 nuty, 1 → 5, 2 → 6, 5 → 8, 15 i więcej → 10.

Przykład z 16.11.2026, 12:00 UTC (B0329+54, Ambient, Bz −3,1 nT, czyli skala ciemna, D aeolski): gęstość 1,1 p/cm³ dała 6 nut: `E · F · C A · · · B♭ · B♭ · · · ·`. Wiatr zmienił się w ostatniej minucie tylko o +0,5 km/s, co nie mieściło się w szóstce największych zmian, więc najnowszy krok był cichy.

**Co z tego wynika.**
- Melodia zawsze ma od 4 do 10 nut. Nawet w zupełnie spokojny dzień coś gra, bo wybieramy największe zmiany względem siebie, a nie powyżej progu. Plus: muzyka nigdy nie milknie. Minus: spokojny dzień brzmi podobnie jak burzliwy, różni się tylko liczbą nut.
- Gęstość rzadko przekracza 10 p/cm³, więc w praktyce grają zwykle 6–7 nut.
- Próg (zmiana poniżej np. 1 km/s nie daje nuty) **odrzucony** (autor, 16.11.2026): burze są rzadkie, więc przez większość czasu byłoby po prostu nudno. Melodia zostaje stałym głosem; spokój i burzę mają oddawać przestrzeń i barwa (Bt jako pogłos, temperatura jako tło, Bz, rozbłyski), nie liczba nut.

## 4. Instrumenty w każdym gatunku

### Pulsary, tempo i styl

Tempo (autor, 3.12.2026): **1:1, błysk to puls i tempo.** Każdy wolny pulsar gra jedno uderzenie na błysk, a tempo na karcie i w odtwarzaczu to błyski na minutę. Siatka nut w Transporcie (`bpmFor()`) nadal mnoży lub dzieli przez 2 do zakresu gatunku, ale robi to już tylko w Drone (×16) i Chorale (×2), gdzie jedynym uderzeniem i tak jest błysk (kocioł i akord w Chorale, głęboki bit w Drone), a drobniejsza siatka niesie tylko nuty. Techno i Deep przeniesione 3.12.2026 z Gemingi i B0950+08 (grały co drugi błysk) na pulsary, które same błyskają w ich tempie.

Styl to prawdziwy rodzaj muzyki, do którego dany gatunek ma się zbliżać, z hasłem i przykładami do researchu. Przykłady są z pamięci, do sprawdzenia przy słuchaniu.

| Pulsar | Gatunek | Tempo | Skąd tempo | Tonacja | Styl | Czego szukać |
|---|---|---|---|---|---|---|
| J2144−3933 | Drone | 7,05 BPM (siatka nut 112,8) | każdy błysk | D, stała | drone, dark ambient | Stars of the Lid, Éliane Radigue |
| B1919+21 | Chorał | 44,9 BPM (siatka nut 89,7) | każdy błysk | D, stała | sakralny ambient, muzyka chóralna | Arvo Pärt, Hildegarda z Bingen |
| B0329+54 | Ambient | 84,0 BPM | co błysk | D, stała | ambient, muzyka do skupienia | Brian Eno, Brain.fm |
| B0626+24 (od 3.12.2026, wcześniej Geminga) | Minimal techno | 125,9 BPM | każdy błysk (stopa) | D, stała | melodyjne techno, Berlin i Detroit | Robert Hood, Galeria Kaskada (nagranie autora) |
| B0727−18 (od 3.12.2026, wcześniej B0950+08) | Deep | 117,6 BPM | każdy błysk (stopa) | D, stała | dub techno, deep techno | Basic Channel, Deepchord |
| B2106+44 (od 6.12.2026, tylko pod `?dev`) | Hypnotic techno | 144,6 BPM | każdy błysk (stopa) | D, eolska, przy Bz frygijska | hipnotyczne techno, ciemne, cała energia w basie | Altinbas, Cirkle „Time in Motion” (nagranie autora; nastrój, bez kopiowania) |
| B0919+06 (od 6.12.2026, tylko pod `?dev`) | Industrial techno | 139,3 BPM | każdy błysk (stopa) | D, frygijska | industrial / hard techno | Surgeon, Ancient Methods, Perc (kierunek, bez kopiowania) |
| Vela (od 18.11.2026) | Eksperymentalna | bez BPM, 11,19 błysku/s | każdy błysk (krok = okres pulsara, `tempoFloor: 160`) | strój z wielokrotności 11,19 Hz | muzyka eksperymentalna, data music | Ryoji Ikeda (data.matrix), opis autora |
| Krab (od 18.11.2026) | Eksperymentalna | bez bitu, siatka 111,1 BPM | iskra co 4. obrót | strój z wielokrotności 29,5 Hz | fourth world, muzyka eksperymentalna | Jon Hassell, Nils Petter Molvær |
| B2255+58 (od 17.11.2026, wcześniej J0437) | Liquid | 162,9 BPM | każdy błysk | D | liquid drum and bass, jungle | LTJ Bukem (łamany bit, melodyczne tło, wyraźny, melodyczny bas), Calibre |
| B1706−16 (od 19.11.2026) | Hip-hop | 91,9 BPM | każdy błysk (ćwierćnuta) | D, stała | boom bap, lo-fi hip-hop | J Dilla (swing), A Tribe Called Quest (wibrafon), lo-fi beats |
| B1508+55 (od 19.11.2026) | Trip-hop | 81,1 BPM | każdy błysk (ćwierćnuta) | D, stała, zawsze molowa | trip-hop, Bristol | Massive Attack, Tricky (cechy stylu, bez kopiowania) |
| B0031−07 (od 19.11.2026) | Downtempo | 63,6 BPM | każdy błysk (ćwierćnuta), `tempoFloor: 60` | D, mixolidyjska, przy Bz doryjska | downtempo, organiczny chill | Bonobo, Nightmares on Wax, Thievery Corporation |
| Geminga (od 4.12.2026, do 3.12.2026 grała techno co drugi błysk) | Speedcore | 253,1 BPM | każdy błysk (ćwierćnuta, stopa), `tempoFloor: 160` | D, eolska, przy Bz frygijska | speedcore, hardcore | Liza 'N' Eliaz „Voyager” (nagranie autora), The Quick Brown Fox, Nasenbluten |
| B0823+26 (od 5.12.2026) | Folktronica | 113,1 BPM | każdy błysk (ćwierćnuta, stopa) | D, miksolidyjska, przy Bz doryjska | folktronica, ciepła elektronika | Four Tet („Watersynth”, przykład autora; kierunek, bez kopiowania) |
| B2224+65, Mgławica Gitara (od 5.12.2026) | Space rock | 87,9 BPM | każdy błysk (ćwierćnuta, cichy talerz) | D, eolska, przy Bz frygijska | space rock, psychodelia | Pink Floyd, „Shine On You Crazy Diamond” (kierunek autora, cechy stylu, bez kopiowania) |
| J1748−2446ad (Terzan 5) | Eksperymentalna | 83,9 BPM (bez bitu) | akord co 4096 obrotów, iskra co 128 | czyste interwały od 716,4 Hz | wolne akordy rozpływające się w następne | Aphex Twin, #3 (kierunek, bez kopiowania) |

### Instrumenty

| Gatunek (pulsar) | Instrumenty |
|---|---|
| **Drone** (J2144) | dwa długie, grube oscylatory (piła + sinus) przez wolno ruchomy filtr; różowy szum jak wiatr; głęboki bit co 8,5 s (membrana w D1, opada przez około 7 s; zamiast gongu, autor 16.11.2026); w dołku tła, gdy filtr jest najbardziej zamknięty (raz na około 33 s), szepty: krótkie kawałki prawdziwego szeptu, część od tyłu, obniżone, rozrzucone w stereo i prawie całe w pogłosie, im głębszy dołek, tym częściej (próba 17.11.2026; chór magnetosfery z NASA odrzucony: za głośny, „jak wieloryby”); rzadkie dzwony |
| **Chorał** (B1919+21) | organy (oscylator z harmonicznymi), chór (gruba piła przez vibrato i filtr samogłoski), kotły (membrana) |
| **Ambient** (B0329+54) | plama z grubych oscylatorów o barwie z wiatru (16 ostatnich minut to głośności 16 alikwotów, nowa barwa przy zmianie akordu; akord trwa 4 takty, około 11 s, i ma 6 dźwięków), basowy sinus, melodia na próbkach harfy przez echo (16 ostatnich minut wiatru, pomiar na ósemkę: wysokość z prędkości, nuta tylko przy zmianie od 4 km/s na minutę, mniej przy dużej gęstości), niska warstwa rytmiczna na próbkach kontrabasu pizzicato (krótkie nuty akordu w oktawie D1–A2 na ćwierćnuty, między nimi przy zmianie wiatru; dźwięk akordu wybiera wiatr), najcichszy werbel raz na takt, miękka, długo wybrzmiewająca stopa na każdy błysk |
| **Minimal techno** (B0626+24) | stopa (membrana) na każdy błysk pulsara, hi-hat na ósemkach (biały szum; do 3.12.2026 grały go błyski Gemingi), otwarty hi-hat, klaps (szum przez filtr pasmowy), bas: głęboki sinus idący za akordem, długie płynące akordy z grubej piły jako tło (przenikają się, filtr otwiera się co 8 taktów), cicha melodia z wiatru na organach (kilka harmonicznych, krótko), szepty: szum przez wąski filtr przez 4 takty po skoku wiatru od 5 km/s na minutę (imitacja, nie głos). Wzór: nagranie „Galeria Kaskada”. Usunięte 3.11.2026 na prośbę autora: Acid (piła, Q 12, poślizg 0,04, przester 0,55) i Bas górny (cicha piła nad sinusem) |
| **Deep** (B0727−18) | perkusja i bas jak w Minimal techno, ale głośne krótkie akordy z prostokątów (−10 dB, od 3.12.2026 o 8 dB ciszej: autor, „za głośno” wobec melodii), cicha plama jako tło, melodia brzmieniem akordów z nutami na miejscach największych zmian wiatru (4–7 nut w dwóch taktach, zależnie od gęstości), otwarty hi-hat na stałe |
| **Hypnotic techno** (B2106+44, 6.12.2026, tylko pod `?dev`, do odsłuchu autora; wersja 2 po uwadze autora „zachowawczo, brak mocy, ciemności, elektroniki”) | wszystko z syntezy, zawsze skala frygijska. Perkusja przez wspólną szynę z lekkim przesterem i kompresorem (sklejona, gęsta). Stopa na każdym błysku: długa membrana ze zjazdem wysokości, przesterowana, najgłośniejsza w stacji, z twardym klikiem. Stopa średnica: krótkie uderzenie ok. 150 Hz (60 ms), żeby stopę czuć bez podnoszenia głośności. Stopa 2 w tym samym czasie: prawdziwy bęben basowy z próbki VCSL (`hh-stopa-1`), obniżony o tercję, przez ten sam przester (autor, 6.12.2026). Dudnienie: druga membrana przez mocny przester i echo szesnastkowe (sprzężenie 0,68), z którego zostaje dół do 150 Hz, pompowane do zera. Bas: przesterowana gruba piła z rezonującym filtrem (otwiera się z wiatrem) i sinus pod nią, trzy szesnastki między stopami, wzór co 4 takty. Arpeggio: kwaśna piła z rezonującym filtrem (Q 9) i przesterem, oktawę niżej, trzy dźwięki akordu w poprzek taktu (3 na 4), filtr otwiera się i zamyka przez 16 taktów, najwyżej do ok. 600 Hz (autor: „jak schodzi niżej, jest mega; na wysokich brzmi średnio”). Melodia (v5, pomysł autora: „w tempie, jak w ReBirth RB-338”): 16 kroków wiatru to 16 szesnastek jednego taktu, fraza wraca co takt jak w sekwencerze TB-303; v6 „brudny acid” (autor: v5 wysoko „jak zabawka”): piła przez rezonujący filtr (Q 16) i mocny przester za nim, D4–D5, odcięcie filtra jeździ trójkątem przez 8 taktów (z wiatrem szerzej), akcent przy zmianie wiatru od 6 km/s, poślizg do nuty po nucie, echo. Odrzucone wcześniej: FM („pianino”), lead z pił („dominuje”), stab w głębi, klaster w średnicy („śmieszny klakson”). Wcześniej odrzucone: FM („pianino”), lead z pił („dominuje”), krótki stab w głębi („za mało elektroniki”). Tło: ciemny akord z pił za filtrem 250–900 Hz. Szum: narasta przez ostatnie 4 takty frazy, opada na jej początku. Hi-hat szesnastkami z akcentem, metaliczny otwarty hi-hat między stopami, ride na ćwierćnutach przy gęstszym wietrze, klaps z pogłosem na 2 i 4. Stopa mocno pompuje wszystko poza sobą |
| **Industrial techno** (B0919+06, 6.12.2026, tylko pod `?dev`, do odsłuchu autora) | wszystko z syntezy poza drugą stopą, zawsze skala frygijska; kierunek Surgeon, Ancient Methods, Perc. Perkusja przez szynę z mocnym przesterem i kompresorem. Stopa na każdym błysku: krótka membrana przez bardzo mocny przester, z klikiem; Stopa 2: próbka VCSL (`hh-stopa-2`). Dudnienie niesie bas: przesterowana stopa w echu szesnastkowym (sprzężenie 0,72), dół do 140 Hz, pompowany do zera. Bas: krótkie brudne uderzenie sinusa na „i”. Werbel: membrana i szum przez przester i pogłos na 2 i 4. Perkusjonalia: metaliczne uderzenia (szum przez trzy wąskie rezonujące pasma), synkopowany wzór od gęstości. Hi-hat szesnastkami, otwarty na „i”. Melodia (v2, autor: „mega nisko czymś”): niski, brudny syntezator w rejestrze basu (D2–D3), gruba piła przez przester i ciemny filtr z krótkim otwarciem, ósemkami z wiatru; gdy gra, offbeatowy bas milknie. Wcześniej: metaliczny dzwon FM. Tło: niski dron z podstawy i trytonu za wolnym filtrem, akord z wiatru co 4 takty, i brązowy szum jak wentylacja hali. Szum: uderzenie hałasu na raz co 8 taktów |
| **Eksperymentalna** (Vela, 18.11.2026) | bez perkusji. Impuls: wysoka iskra jak spięcie na każdy błysk (szum przez bitcrusher i filtr 7–11 kHz), na zmianę lewo/prawo wokół środka z By (wyjątek od zasady stereo). Bas: długi gładki sinus 45 Hz (4×F) z łagodną 2. harmoniczną, co 64 błyski i przy nowym pomiarze. Tło: ciche pady, nowy mroczny akord przy nowym pomiarze. Melodia: pojedynczy ping sonaru z wiatru co 16 błysków, z lekkim zjazdem wysokości. Piknięcie jak monitor w szpitalu co 64 błyski (podwójne przy nowym pomiarze). Wszystkie wysokości to wielokrotności częstotliwości Veli; zawsze mroczna skala; wspólny bas z Bz 6 dB ciszej. Odrzucone w próbach: pianino („jak jazz”), werbel i stopa, bas z drżeniem („bububu”) i jak bęben |
| **Eksperymentalna** (Krab, 18.11.2026) | bez perkusji. Melodia: trąbka z tłumikiem Harmon (próbki VSCO 2 CE, −18 dB), długie nuty z wiatru co pół taktu, echo i pogłos. Tło: miękkie, rozstrojone sinusy nisko i szeroko, prawie całe w pogłosie, akord co 4 takty, filtr oddycha raz na 256 obrotów (8,6 s), czwarty głos przy gęstym wietrze. Impuls: wysoka iskra jak w Veli (9–13 kHz), co 4. obrót (7,4 na sekundę), akcent co 4. iskrę, stereo krąży wokół środka z By. Odrzucone: syntetyczna trąbka, tło jak organy, terkot 30 Hz („pierdzenie”) |
| **Dub** (nieużywany, czeka na wolny pulsar) | pulsar jako ciąg impulsów 30 Hz, głęboki bas (sinus), akordy z prostokątów na słabą część taktu w długim echu, stopa i rimshot na trzy |
| **Eksperymentalna** (J0437, 18.11.2026) | bez perkusji. Tło: czysty sinus 173,69 Hz, prawdziwy obrót pulsara, bez żadnego ruchu. Melodia: pad z trzech niezależnie pływających głosów (prawie czyste tony z cichym ogonem alikwotów), akord z trzech bliskich dźwięków (150–300 Hz) co 4 takty, nad nim pojedyncze nuty z wiatru, pod akordem szum strojony do jego dźwięków; stroje czyste względem tonu pulsara. Bas: miękki, tylko w dłuższych przerwach melodii. Impuls: iskra jak w Krabie, raz na 32 obroty (5,4 na sekundę). Orbita 5,74 dnia (ATNF): jak daleko idzie akord i jak mocno pad odpływa od tonu (4–26 centów, najmocniej w połowie orbity). Wzór: Aphex Twin, #3 |
| **Liquid drum and bass** (B2255+58, do 17.11.2026 J0437) | każdy błysk to uderzenie, 162,9 BPM. Rytm z próbek: stopa prosta i cicha, łamie się werbel (spóźniony co drugi takt, między mocnymi uderzeniami ciche), hi-hat, otwarty hi-hat, shaker. Łagodny, melodyczny bas na wzór autora „buum buum bum bum bum buum” (nisko, około F1, wysokości z wiatru), chór z grubych sinusów jako tło z akordami z wiatru co 8 taktów, tło melodyczne idące po dźwiękach akordu, szklana harmonijka (sinus z vibrato, wiele głosów, nuty wybrzmiewają) z melodią z wiatru na ćwierćnutach |
| **Hip-hop** (B1706−16, 19.11.2026) | boom bap lo-fi, wszystko z próbek VCSL (CC0), żadnej wspólnej z Liquidem. Hi-hat na każdym błysku pulsara (ćwierćnuty) i ciszej na „i”, przy gęstym wietrze też szesnastki. Stopa na 1 i przed 3, co drugi takt przesunięta; werbel (rimshot) z klaśnięciem na 2 i 4; swing 28% szesnastki na nieparzystych. Bas 808: sinus z poślizgiem i lekkim nasyceniem, idzie za stopą. Akordy: pianino (upright) przez filtr 1,8 kHz i falowanie taśmy, na raz i co drugi takt spóźnione na „i” dwójki, akord z wiatru co 2 takty. Melodia: wibrafon miękkimi pałkami z echem, jedna nuta z wiatru na ćwierćnutę, co czwarta o ósemkę później. Tło: szum i trzaski płyty winylowej. Ostatni z 16 taktów bez bębnów |
| **Trip-hop** (B1508+55, 19.11.2026) | perkusja przez wspólny przybrudzony tor (filtr 6,5 kHz, lekki przester), jak spowolniony sampel: stopa z syntezy (membrana w D1, krótka; próbka koncertowego bębna odrzucona przez autora), stary werbel (VSCO 1) obniżony o ton z pogłosem na 2 i 4, cichy rimshot, tamburyn na każdym błysku i na „i”. Bas dubowy: długie nuty z poślizgiem, motyw na 2 takty. Akordy: wiolonczele i skrzypce (VSCO 2 CE), wolne wejście, dużo pogłosu, nowy akord z wiatru co 2 takty. Melodia: klawesyn (VCSL) z echem, ósemkami z wiatru. Ostatni z 16 taktów bez bębnów |
| **Downtempo** (B0031−07, 19.11.2026) | perkusja z rąk (VCSL): niski cajón na każdym błysku, mocniej na raz; wysoki cajón na 2 i 4; kongi zawsze, bongosy i dodatkowe uderzenia od gęstości wiatru; shaker ósemkami, szesnastkami przy gęstszym wietrze; lekki swing. Akordy: kalimba (VCSL, Tanzania; tradycyjny strój wyrównany do równych nut przy przygotowaniu próbek) we wzorze na takt, z echem. Melodia: flet (VSCO 2 CE), ćwierćnutami z wiatru, nuty trzymane prawie pół taktu. Bas: okrągły, z krótkim otwarciem filtra. Przy Bz na południe tylko kalimba, bas i bicie pulsara; ostatni z 16 taktów bez perkusji |
| **Folktronica** (B0823+26, 5.12.2026, do odsłuchu autora) | wszystko z próbek VCSL (CC0), żadnej wspólnej z innymi gatunkami. Stopa na każdym błysku: krótka okrągła membrana i pod nią bęben ramowy (Bęben), mocniej na raz. Werbel (Snare Modern 1) na 2 i 4. Shaker szesnastkami ze swingiem 22%, mocniej na „i”; cabasa na „i” (Perkusjonalia). Akordy: pętla marimby z dźwięków akordu, 12 szesnastek (trzy ćwierćnuty) w poprzek taktu, więc co takt wypada inaczej i wraca po trzech taktach, z echem. Melodia: cytra Dan Tranh, nuta z wiatru na ćwierćnutę, fraza na 4 takty, wybrzmiewa, pogłos i echo. Bas: okrągły sinus z 2. harmoniczną na „i”. Tło: ciepły cichy akord, akord z wiatru co 4 takty. Forma na 32 takty: najpierw marimba, shaker i stopa, od 5. taktu bas, werbel i cabasa, od 9. melodia, ostatnie dwa takty tylko marimba, melodia, bas i tło. Poziomy zmierzone osobno (LUFS): melodia −22,7, stopa −23,2, marimba −25,2, werbel −28,5, shaker −33,1, tło −35,1 |
| **Space rock** (B2224+65, 5.12.2026, do odsłuchu autora) | **Od wersji 2 (autor: gitara „dograna” nie idzie po nutach, będzie niezrozumiała; przez 10 minut grała to samo):** Melodia z wiatru dokładnie jak w panelu, od wersji 3 na Hammondzie z syntezy (suwaki 16′ 8′ 5⅓′ 4′, kliknięcie klawisza, lekki przester, Leslie wolny 0,8 Hz, przy gęstym wietrze szybki 6 Hz), ćwierćnutami, nuta do następnej, na wierzchu. Gitara to ciche Solo pod melodią (autor: „ścisz mocno gitarę, niech melodia wychodzi”), nie zapala nut w panelu; każda z 4 fraz bierze swój kawałek wiatru (4 kroki, jak akordy), kształt z przebiegu (opadający, wznoszący, łuk; 5 kształtów), kulminacja w 4. frazie. **Melodia od wersji 1 (na próbę, autor: nuty prosto z wiatru nie brzmią jak gitarzysta): wiatr daje szkielet, frazowanie dopisują reguły.** Fraza 4 takty planowana na początku: 2 takty gry, nuta lądowania trzyma się 2 takty z wibratem. Z wiatru: nuta startowa, szczyt (najwyższa nuta połowy wiatru), bend na szczycie przy dużej zmianie wiatru; rytm z jednego z 3 kształtów (rzadki przy małej gęstości, wznoszący, z powtórzonym szczytem), zejście po pentatonice; pytanie (pierwsza połowa wiatru, koniec na kwincie akordu) i odpowiedź (druga połowa, koniec na podstawie, ten sam rytm); druga para fraz to kulminacja (szczyt 2 stopnie pentatoniki wyżej, zawsze bend). Rejestr: szczyty około G4–D5. Opis niżej to poprzednia wersja tonów i efektów: Melodia: czysta gitara elektryczna (FreePats, Fender, CC0), tor jak u Gilmoura (autor): kompresor, lekki przester, phaser, chorus, echo na ćwierćnutę z długim powtarzaniem i duży pogłos; długie nuty wchodzą bendem o cały ton tam, gdzie wiatr zmienił się mocniej niż przy połowie nut frazy (w kulminacji: niż przy jednej czwartej; `_activeSources` Samplera, Tone 14.8.49); nuty w pentatonice molowej (1, b3, 4, 5, b7), długie na dźwiękach akordu pada (kierunek z wiatru, nuta do najbliższego takiego dźwięku); gitara rozwija temat z wiatru w cyklu 4 fraz (autor: ta sama fraza nie może się tak długo powtarzać): temat, temat z nutami przejściowymi w pauzach, temat od końca, temat o tercję wyżej z większą liczbą bendów; ćwierćnuty z wiatru, fraza na 4 takty. Pomysł autora: długość nuty to odstęp do następnej, więc nuty obok siebie są krótkie, a przed pauzą ostatnia ciągnie się (do 8 s) z wibratem narastającym po chwili. Tło: ciemne rozstrojone piły za filtrem 300–820 Hz, który oddycha raz na 22 s; akord z wiatru co 4 takty z długim przenikaniem (wejście 4 s, wybrzmienie 7 s). Bas: długie okrągłe nuty co 2 takty. Talerz (VCSL) na każdym błysku, mocniej na raz. Perkusja z gęstości: od `busy` 0,15 miękka stopa na raz i stary werbel z pogłosem na 3, od 0,3 dodatkowa stopa i tomy (VCSL) na końcu co 4. taktu; przy Bz na południe i w ostatnim z 16 taktów bez perkusji |
| **Speedcore** (nieużywany od 5.12.2026, Geminga zdjęta z mapy; v5, wzór autora Liza 'N' Eliaz „Voyager”) | Z pomiaru nagrania autora (ok. 187 BPM): stopa na każdej ćwierćnucie jest basem (klik, zjazd wysokości, prawie nie cichnie), klimat robią dwie przesterowane niskie syntezy. U nas zawsze skala frygijska. Stopa na każdym błysku: membrana ze zjazdem wysokości przez mocny przester (jak przesterowana 909), strojona do podstawy akordu z wiatru (40–70 Hz), plus twardy klik z próbki stopy przez filtr górny (v5, autor: „bit za miękki”). Bas „rum rum” (określenie autora): gruba piła przez przester, dwie szesnastki co dwa błyski. Melodia „trrrr”: piła przez przester, nuta z wiatru co dwa błyski pocięta na szesnastki (16,9 na sekundę); pauza w melodii to ta sama nuta ciszej; głośność dodana za przesterem (przed nim zmienia tylko brud), ok. 8 dB nad akordami. Akordy „wrrry wry wrrrr wry wry” (v5, autor: zamiast ciągłej ściany „laaa la la”): krótkie uderzenia akordu z wiatru oktawę niżej, wzór na 2 takty, przez tremolo 16,9 Hz, rezonujący filtr, który otwiera się i zamyka, i mocny przester. Bas, melodia i akordy przysiadają pod stopą. Hi-hat z próbek na „i”, przy gęstym wietrze szesnastki. Takty 15–16 z 16 bez stopy, werbel szesnastkami coraz głośniej na jednej wysokości. Odrzucone: breakcore z breakiem z próbek (v1, v2), kierunek Iglooghost (v3), ciągła ściana akordów z przodu i miękka stopa (v4) |
| **Eksperymentalna** (Terzan 5, 18.11.2026) | bez perkusji. Akordy: trzy głosy z rozstrojonych trójkątów, każdy pływa niezależnie, filtr otwiera się z narastaniem (3,2 s), wybrzmienie 6 s, nowy akord co 2 takty (5,7 s) w stronę zmiany wiatru. Bas: dolny głos, zmienia dźwięk także w połowie akordu. Melodia: miękki dźwięk FM z długim echem, jedna nuta z wiatru na takt. Tło: ton 716,4 Hz cicho wewnątrz akordu. Impuls: iskra co 128 obrotów (5,6 na sekundę), filtr na całkowitej wielokrotności obrotu |

**Warstwy wspólne dla wszystkich gatunków:** niski bas, który rośnie przy Bz na południe; wysoka poświata przy Kp ≥ 4; trailerowe uderzenie przy rozbłysku (membrana opadająca z wysokości + przesterowany akord „braam” z otwierającym się filtrem).

## 5. Co dane z kosmosu zmieniają w dźwięku

| Dane | Zmiana |
|---|---|
| Prędkość wiatru | otwarcie filtrów (jaśniej), wysokość motywów, długość echa, jasność melodii w techno |
| Gęstość wiatru | jak często grają nuty motywu, dodatkowe warstwy rytmu, sprzężenie echa w dubie |
| Bz < −2 nT | mroczna skala, wspólny niski bas; skręt na południe jako drop (niżej, „Forma z danych”) |
| By (pole w bok, GSM) | stereo głosu melodii (`byPan()`, `B.side()`): dodatnie w prawo, ujemne w lewo, najwyżej 70% w bok (`0,7·tanh(By/6)`, By = 2 nT to około 0,2, 5 nT to około 0,5); zmiana płynna w 2 s. W bok idzie tylko melodia (Ambient harfa, Chorał chór, Drone dzwon, Techno i Deep melodia, Vela sonar, Liquid szkło, Terzan 5 melodia i akordy; w Dubie akordy, bo melodia jest w basie). Bas, stopa, puls pulsara, rozbłyski i wspólny bas zostają na środku. Wyjątek: iskry Veli skaczą lewo/prawo, a iskry Kraba krążą wokół środka wyznaczonego przez By. Nagranie z 18.10 nie ma By, więc gra na środku. |
| Kp | wysoka poświata nad akordami, druga linia szklanej harmonijki |
| Rozbłysk C / M / X | bęben wielki (uderzenie, po 2 s pocieranie) i „buuum” / + „braam” / pełny „braam” z tercją + szum |

### Forma z danych (19.11.2026)

Wcześniej budowę utworu wyznaczał tylko zegar (frazy co 4 i 16 taktów), a skręt Bz przełączał skalę z taktu na takt. Teraz dane układają formę we wszystkich gatunkach (`formBar()` w `js/audio/player.js`):

- **Skręt Bz na południe (poniżej −2 nT) to drop.** Przez dwa takty narasta różowy szum z filtrem otwierającym się od 250 Hz do 5 kHz, a perkusja odchodzi w ciągu taktu. Ostatnia ćwierćnuta przed wejściem to cisza (zostaje tło i puls pulsara). Potem wszystko wraca naraz w mrocznej skali, z cichym niskim uderzeniem (wspólne „buuum” z rozbłysku, siła 0,35).
- **Powrót na północ (Bz powyżej 0)**: jasna skala od razu i jeden takt oddechu bez perkusji.
- Drop i oddech najwyżej raz na 3 minuty (pod `?dev` raz na 20 s). Częstsze skręty przełączają skalę po cichu, jak wcześniej. W pierwszych 4 taktach po Play albo zmianie pulsara skala ustawia się od razu, bez dropu.
- **Przerzedzenie z gęstości**, tylko w gatunkach z bitem (techno, Deep, Liquid, hip-hop, trip-hop, downtempo): gdy średnia gęstość z ostatnich 3 minut spada poniżej 85% mediany z 30 minut, perkusja odchodzi na 8 taktów; potem co najmniej 24 takty pełne. Sprawdzane co 8 taktów.
- Warstwa, która gra sam błysk pulsara (`pulseRole` gatunku: Stopa w Drone, Chorale, Ambiencie i downtempo; Hi-hat w techno, Deep i hip-hopie; Impuls w trip-hopie i Veli), nie odchodzi nigdy.
- Pod `?dev`: przycisk „Przerzedź” (wymusza przerzedzenie), stan formy i gęstość względem mediany obok włączników, włącznik „Narastanie przed dropem”. Drop słychać po przesunięciu suwaka Bz poniżej −2.

Zmiany są celowo wygładzane, więc przy spokojnym Słońcu są subtelne. Żeby je usłyszeć, użyj trybu „Burza” albo suwaków „Steruj ręcznie”.

## 6. Ograniczenia i możliwe kierunki

- Instrumenty „akustyczne” (organy, chór, pozytywka) brzmią syntetycznie, bo syntezą trudno je udać. Rozwiązanie: `Tone.Sampler` z darmowymi samplami (np. chór, celesta). Jedyny wyjątek od zasady „bez nagrań”, do decyzji autora.
- Zmiany z danych mogłyby być słyszalne wyraźniej: przejście przy zmianie nastroju, „podmuch” przy skoku prędkości wiatru, zmiana instrumentu prowadzącego przy wysokim Kp.
- Alternatywa: model AI Lyria RealTime jako tło (opis w `CLAUDE.md`, sekcja „Później”).

## Deep, wersja ciepła (`deepwarm`, pod ?dev na B0727, 7.12.2026)

Do porównania ze starym Deep (bez `?dev`). Wzór: przykład autora (Zven – Laguna): ok. 120 BPM, energia poniżej 150 Hz, ciepłe zgodne akordy w molu.

| Warstwa | Instrument |
|---|---|
| Stopa | okrągła membrana, długi niski sub, na każdy błysk |
| Bas | sinus z lekkim nasyceniem (Chebyshev), na „i” między stopami, czasem kwinta |
| Akordy | pianino elektryczne z FM (PolySynth FMSynth, harmonicity 1), akord bez prymy (tercja, kwinta, septyma, nona), chorus, filtr 1,8 kHz, pogłos; na „i” 2. i 4. ćwierćnuty, przy gęstszym wietrze więcej |
| Tło | pad z trójkątów, filtr 900 Hz, wolne wejście |
| Melodia | trójkąt, krótki, z echem, filtr jaśnieje z prędkością wiatru; krok wiatru = ósemka |
| Hi-hat, Otwarty hi-hat, Klaps | szum; hi-hat szesnastkami z lekkim swingiem, otwarty między stopami, klaps cicho na 2 i 4 |

Skale: dorycka (jasno), eolska (Bz na południe; zamiast frygijskiej, żeby zostało ciepło). Akordy, tło i bas pompują pod stopą.

## Electro (`electro`, pod ?dev na B2306+55, 29.12.2026)

Wzór brzmień: nagranie autora z rozbiorem gatunku (126 BPM, instrumenty wchodzą po kolei, więc każdy etap minus poprzedni daje jeden instrument; pomiar lokalnie w Swift/Pythonie, nagranie nigdzie nie wychodzi). Kompozycja nasza (autor: „całość jest odtworzeniem przykładu, a to ma być nasza stacja, nasz utwór w pro jakości”). **Nazwy warstw jak w nagraniu** (autor: „są odpowiednio dobrane”): Pad, Kick, Snare, Closed Hat, Bass, Blips, Clap, Open Hat, Lead (wyjątek od polskich nazw ról; `DRUM_ROLES` w `js/audio/player.js` zna je). B2306+55 błyska 126,3 razy na minutę; błysk to akcentowany Closed Hat na ćwierćnucie.

| Warstwa | Z pomiaru nagrania | U nas |
|---|---|---|
| Kick | sinus ok. 50 Hz (53 → 47), −8 dB po 0,2 s, bez kliku | ten sam dźwięk; nasze dwa wzory na zmianę co 2 takty (kroki 1, 7, 11 i 1, 4, 9, 12), przy gęstym wietrze dodatkowe uderzenie |
| Snare | dwa tony ok. 175 i 345 Hz, cichy krótki szum od 2 kHz | ten sam dźwięk na 2 i 4; co 8 taktów przejście, co 16 rolka szesnastkami bez stopy |
| Clap | szum 800–1600 Hz, trzy uderzenia w 30 ms, ogon ok. 0,2 s | z werblem na 2 i 4 |
| Closed Hat, Open Hat | zamknięty ok. 40 ms; otwarty ok. 0,15 s i urwany | zamknięty szesnastkami (ćwierćnuty gra błysk), otwarty na „i” po 2 i 4 |
| Blips | pełny szereg harmonicznych z rezonansowym szczytem ok. 6× nad nutą, ok. 70 ms, E♭4–B♭4 | piła przez filtr z rezonansem ustawianym na 6× każdej nuty; **melodia z wiatru**; co nuta druga strona, echo, stereo z By |
| Bass | (w nagraniu okrągły, prawie sama podstawa) | nasz: kwadrat przez rezonansowy filtr otwierany na początku nuty (jaśniej przy szybkim wietrze) + sinus pod spodem; **te same nuty z wiatru** dwie oktawy niżej, nasz rytm; gęstość wyznacza skoki o oktawę |
| Lead | miękki ton, długie nuty | ten sam dźwięk; melodia z wiatru wolno, w drugiej połowie każdych 16 taktów |
| Pad | akord w D3–F5, 125–1000 Hz | akord z wiatru co 4 takty, septyma i nona, phaser i chorus |

Skale: frygijska, lokrycka przy Bz na południe. Bass i Pad pompują pod stopą. Odrzucone: głos robota z formantów („brzmi dziwnie”), kopia riffu basu i wzoru stopy z nagrania.

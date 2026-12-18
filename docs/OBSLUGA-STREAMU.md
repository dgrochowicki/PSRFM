# Pulsar FM — obsługa streamu (dla operatora)

Stream sterujesz **jednym plikiem w repo: `broadcast.json`**. Serwer sprawdza go co minutę i sam przełącza muzykę,
bez przerwy w transmisji (przy zmianie stacji ok. 0,7 s ciszy, jak przy zmianie stacji w aplikacji).
Nie trzeba logować się na serwer ani niczego restartować.

## Jak zmienić ustawienia (komputer albo telefon)

1. Otwórz w przeglądarce **github.com/dgrochowicki/PulsarFM** (na telefonie też przez przeglądarkę).
2. Wybierz gałąź, którą obserwuje serwer (przycisk z nazwą gałęzi u góry listy plików). W czasie testów to
   **`broadcast`**, po wdrożeniu **`main`**.
3. Kliknij plik **`broadcast.json`**, potem ikonę ołówka (Edit).
4. Zmień, co trzeba (przykłady niżej), kliknij **Commit changes** i potwierdź.
5. Najpóźniej po **2 minutach** stream gra według nowych ustawień.

Historia zmian (kto, kiedy, co) jest w historii pliku na GitHubie. Żeby cofnąć zmianę, wpisz poprzednie ustawienia.

## Trzy tryby

**Jedna stacja na stałe** (też: ręczna zmiana w danej chwili):
```json
{ "tryb": "jedna", "stacje": ["B0809"], "styl": "flight" }
```

**Niebo wybiera** spośród grupy stacji tę, która jest teraz najwyżej nad wskazanym miejscem
(jak Auto w aplikacji). Zmienia się powoli, z obrotem nieba; stacja gra co najmniej 20 minut:
```json
{ "tryb": "niebo", "stacje": ["B0329", "B0809", "B1946", "B1541"], "styl": "flight", "miejsce": "Szczecin" }
```
Miejsce: `"Szczecin"`, `"Warszawa"`, `"Greenwich"` albo współrzędne `{ "lat": 40.71, "lon": -74.0 }`.

**Rotacja** po kolei co określoną liczbę minut (najmniej 5):
```json
{ "tryb": "rotacja", "stacje": ["B0329", "B0809", "B1946", "B1541"], "styl": "flight", "co_minut": 60 }
```

## Styl obrazu

Na streamie używamy stylu **`flight`** (Lot): sprawdzony na 4 rdzeniach, 28 klatek na sekundę i czysty dźwięk.
**Nie wpisuj `marble`** (Marmur) na serwerze bez karty graficznej: daje 6–8 klatek na sekundę i zacina też muzykę.
To samo dotyczy `strings`, `aurora` i `cymatics`. Zapasowe lekkie style: `ridges`, `waves`.

## Stacje

Grupuj stacje o podobnym nastroju: ludzie zostają przy streamie, który trzyma jeden klimat.

| Kod | Gatunek | Tempo | Nastrój |
|---|---|---|---|
| B0329 | Ambient | 84 | spokojny |
| B0809 | Ambient | 46 | spokojny |
| B1946 | Ambient | 84 | spokojny, ciemny |
| B1541 | Ambient | 80 | spokojny |
| J2144 | Drone | 7 | spokojny |
| B1919 | Chorale | 45 | spokojny |
| B0031 | Downtempo | 64 | spokojny |
| B1508 | Trip-hop | 81 | chill |
| B1706 | Hip-hop | 92 | chill |
| B0820 | Dub | 69 | chill |
| B2334 | House | 121 | taneczny |
| B0727 | Deep house | 118 | taneczny |
| B0626 | Minimal techno | 126 | taneczny |
| B0919 | Techno | 139 | taneczny, mocny |
| B2106 | Techno | 145 | taneczny, mocny |
| B2255 | Liquid drum and bass | 163 | taneczny |
| Vela, Crab, J0437, Ter5 | Experimental | – | eksperymentalny |

Przykładowe grupy: **ambient** `B0329, B0809, B1946, B1541`; **chill** `B1508, B1706, B0820, B0031`;
**taneczna** `B2334, B0727, B0626`.

## Gdy coś pójdzie nie tak

- **Literówka w pliku** (brak przecinka, cudzysłowu, zły kod stacji): serwer ignoruje zmianę i gra dalej
  według ostatnich dobrych ustawień. Popraw plik i zapisz jeszcze raz.
- **Nie wiem, czy zmiana weszła:** spójrz na stream (nazwa pulsara po lewej na dole) albo poproś agenta o log
  serwera (`journalctl -u pfm-broadcast -n 50`): są tam linie „ustawienia zmienione: …” albo „ustawienia odrzucone: powód”.
- **Stream stoi albo zniknął:** serwer sam restartuje się po zawieszeniu (ok. 20 s przerwy). Jeśli nie wraca
  w kilka minut, poproś agenta o `sudo systemctl restart pfm-broadcast` i sprawdzenie logu.
- **Klucz transmisji YouTube** nigdy nie trafia do tego pliku ani do repo. Jest tylko na serwerze.

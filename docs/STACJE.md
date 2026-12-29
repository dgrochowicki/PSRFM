# Stacje Pulsar FM

Tabela liczona z kodu: `node tools/stacje.mjs` (po każdej zmianie stacji). Kolumny „Jakość” i „Uwagi” są ręczne, w słowniku w skrypcie.

**20 stacji na mapie dla wszystkich, 12 gatunków** (kilka stacji może grać ten sam gatunek, np. dwa Techno do miksowania).
Wolne pulsary (okres od 0,2 s) grają zwykłe gatunki, jedno uderzenie na błysk; szybkie grają muzykę eksperymentalną z własnego tonu.

| Pulsar | Okres | Błyski | Gatunek | Kod (`GENRES`) | Dostęp | Jakość | Uwagi |
|---|---|---|---|---|---|---|---|
| PSR B0329+54 | 0,7145 s | 84,0/min | Ambient | `ambient2` | wszyscy | tak (7.12) | domyślna stacja; harfa, kontrabas pizzicato, tło z barwą z wiatru |
| PSR B1919+21 | 1,3373 s | 44,9/min | Chorale | `choral2` | wszyscy | tak (7.12) | pierwszy odkryty pulsar; chór i kotły z syntezy |
| PSR J2144−3933 | 8,5098 s | 7,1/min | Drone | `drone2` | wszyscy | tak (7.12) | najwolniejszy, bit co 8,5 s; nona w tle |
| PSR B0626+24 | 0,4766 s | 125,9/min | Deep house | `minimal` | wszyscy | tak (7.12) | organy z wiatru, szepty, płynące tło |
| PSR B0727−18 | 0,5102 s | 117,6/min | Deep house | `deepwarm3` | wszyscy | tak (7.12) | pianino elektryczne FM; pod ?dev akordy w echu jak w starym Deep |
| PSR B2106+44 | 0,4149 s | 144,6/min | Techno | `hypno2` | wszyscy | tak (8.12) | hipnotyczne, brudny acid |
| PSR B0919+06 | 0,4306 s | 139,3/min | Techno | `indus3` | wszyscy | tak (8.12) | industrialne, metaliczne perkusjonalia |
| Vela Pulsar | 89,435 ms | 11,2/s | Experimental | `vela2` | wszyscy | tak (7.12) | eksperymentalna, Ryoji Ikeda |
| Crab Pulsar | 33,862 ms | 29,5/s | Experimental | `crab2` | wszyscy | tak (7.12) | eksperymentalna, trąbka z tłumikiem |
| PSR B2255+58 | 0,3682 s | 162,9/min | Liquid drum and bass | `glass3` | wszyscy | tak (7.12) | Rhodes, smyczki z próbek, ciepły bas |
| PSR B1706−16 | 0,6531 s | 91,9/min | Hip-hop | `hiphop2` | wszyscy | tak (8.12) | boom bap lo-fi z próbek VCSL |
| PSR B1508+55 | 0,7397 s | 81,1/min | Trip-hop | `triphop2` | wszyscy | tak (8.12) | smyczki i klawesyn |
| PSR B0031−07 | 0,9430 s | 63,6/min | Downtempo | `downtempo3` | wszyscy | tak (8.12) | kalimba, flet, kongi |
| PSR B2334+61 | 0,4954 s | 121,1/min | House | `amtech` | wszyscy | tak (8.12) | spokojny house: dubowy bas, szklista melodia w echu, głos „aaa” |
| PSR B2306+55 | 0,4751 s | 126,3/min | Electro | `electro` | tylko ?dev | tak (od początku) | electro: stopa TR-808 poza czwórką, riff pulsara z oktawami z gęstości, piknięcia z wiatru, głos robota |
| PSR B0820+02 | 0,8649 s | 69,4/min | Dub | `spacedub` | wszyscy | tak (9.12) | kosmiczny dub, bas z melodią, impuls pulsara z prawdziwej dyspersji |
| PSR B0809+74 | 1,2922 s | 46,4/min | Ambient | `void2` | wszyscy | tak (8.12) | „pustka”: wiolonczele, sub, Rhodes w tle, miękki bit |
| PSR B1946+35 | 0,7173 s | 83,6/min | Ambient | `deepspace` | wszyscy | ? |  |
| PSR B1541+09 | 0,7484 s | 80,2/min | Ambient | `pulsechords` | wszyscy | ? |  |
| PSR J0437−4715 | 5,757 ms | 174/s | Experimental | `orbit2` | wszyscy | tak (7.12) | ton pulsara jako oś, forma z orbity |
| PSR J1748−2446ad | 1,396 ms | 716/s | Experimental | `terzan3` | wszyscy | tak (8.12) | akord co 4096 obrotów |

„Jakość”: czy stacja jest już zrobiona wg zasady z 7.12.2026 (miks z pomiaru warstw, przestrzeń, nasycenie basu, pełne akordy, swing; CLAUDE.md). „Próbki”: grają z prawdziwych nagrań, do sprawdzenia.

Gatunki w kodzie bez stacji (stare wersje albo odłożone): `drone`, `choral`, `ambient`, `windchords`, `void`, `tape`, `techno`, `deep`, `deepwarm`, `hypno`, `indus`, `vela`, `dub`, `crab`, `orbit`, `glass`, `glass2`, `hiphop`, `triphop`, `downtempo`, `folk`, `space`, `breakcore`, `soon`, `terzan2`, `terzan`, `deepwarm2`, `indus2`, `downtempo2`.

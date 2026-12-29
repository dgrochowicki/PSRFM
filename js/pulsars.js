// ---------- Pulsary: katalog, tempo, tonacja ----------
// ---------- Pulsary ----------
// Okresy i położenia z literatury (katalog ATNF). ra w godzinach, dec w stopniach.
// dist: odległość w kpc z katalogu ATNF (2.6.1, pole DIST), na karcie w latach świetlnych; desc: opis na karcie (autor, 18.11.2026).
const PULSARS = [
  { id: "B0329", genre: "ambient2", // od 7.12.2026 nowa jakość dla wszystkich (autor: „nie słyszę różnicy, zostajemy przy nowej”); stary w GENRES.ambient
     name: "PSR B0329+54", short: "B0329+54", P: 0.714520, ra: 3.550, dec: 54.58,
    dist: 1.68, desc: "The brightest pulsar in the northern sky, in the constellation Camelopardalis. Found in 1968, it is loud enough that radio amateurs with a big dish can hear its ticks themselves." },
  { id: "B1919", genre: "choral2", devGenre: "choral3", // choral3: drugi głos (róg), próba pod ?dev od 29.12.2026
    // od 7.12.2026 nowa jakość dla wszystkich (autor: „chorale są ok, puszczamy”); stary w GENRES.choral
    name: "PSR B1919+21", short: "B1919+21", P: 1.337302, ra: 19.362, dec: 21.88,
    dist: 0.3, desc: "The first pulsar ever found. Jocelyn Bell Burnell spotted its pulses in 1967 at Cambridge; they were so regular that it was nicknamed LGM-1, for “little green men”. A plot of its pulses became the cover of Joy Division’s Unknown Pleasures." },
  { id: "J2144", genre: "drone2", // od 7.12.2026 nowa jakość dla wszystkich (autor: „imo jest super, lecimy”); stary w GENRES.drone
    name: "PSR J2144−3933", short: "J2144", P: 8.509827, ra: 21.737, dec: -39.57,
    dist: 0.16, desc: "One of the slowest radio pulsars known: it turns once every 8.5 seconds. By theory a neutron star this slow should have stopped shining in radio waves long ago, yet it still does." },
  // Techno i Deep od 3.12.2026 (autor: 1:1, błysk to puls i tempo): pulsary, które same błyskają w tempie gatunku.
  // Wcześniej grały je Geminga (253/min) i B0950+08 (237/min) z dzieleniem przez 2; czekają na coś innego (CLAUDE.md).
  // Dane z ATNF 2.9.0: P z F0, położenie i odległość z paralaksy (dgb+19).
  // Folktronica (B0823+26) i Space rock (B2224+65) zdjęte z mapy 6.12.2026 (autor: „to się nie nadaje”); kod gatunków folk i space
  // zostaje w GENRES nieużywany, opisy na kartę w historii gita.
  { id: "B0626", genre: "minimal", // od 7.12.2026 nowa jakość dla wszystkich (autor: „jest ok”, „pchaj na proda”); stary w GENRES.techno
    name: "PSR B0626+24", short: "B0626+24", P: 0.476623, ra: 6.4849, dec: 24.26,
    dist: 2.9, desc: "A pulsar in Gemini, a few degrees from Geminga. It turns 126 times a minute, the tempo of a house track, and is about 3.8 million years old, judging by how slowly its spin winds down." },
  { id: "B0727", genre: "deepwarm3", // od 8.12.2026 z klawiszami ze starego Deep (autor: „lepiej, wrzucamy”); bez nich GENRES.deepwarm
    name: "PSR B0727−18", short: "B0727−18", P: 0.510176, ra: 7.4923, dec: -18.61,
    dist: 2.0, desc: "A pulsar about ten degrees east of Sirius, low in the winter sky over Europe. It turns 118 times a minute and is young for a pulsar, about 430,000 years old. Its distance was measured directly, from the tiny shift of its position as the Earth goes round the Sun." },
  // Hipnotyczne techno (autor, 6.12.2026, wzór: nagranie z Instagrama „Altinbas, Cirkle – Time in Motion”): 144,6 błysku na minutę,
  // każdy błysk to stopa. dev: tylko pod ?dev, dopóki autor nie przyjmie brzmienia. Dane z ATNF 2.6.1 (P0, DIST, AGE, odkryty 1973).
  { id: "B2106", genre: "hypno2", /* od 8.12.2026 nowa jakość dla wszystkich (autor: „jest ok”); stara w GENRES.hypno */ name: "PSR B2106+44", short: "B2106+44", P: 0.414871, ra: 21.1390, dec: 44.70,
    dist: 4.35, desc: "A pulsar in Cygnus, about five degrees from Deneb, so far north that it never sets over northern Europe. Found in 1973, it turns 145 times a minute and is about 76 million years old: its spin has barely slowed in all that time." },
  // Industrial techno (autor, 6.12.2026: „przydałby się jeszcze jeden kanał z techno około 140 BPM”): 139,3 błysku na minutę,
  // każdy błysk to stopa. dev: tylko pod ?dev. Dane z ATNF 2.6.1 (P0, odległość z paralaksy, wiek, VTRANS, odkryty 1978).
  { id: "B0919", genre: "indus3", /* od 8.12.2026 czytelna niska melodia (autor: „nowy, wrzucamy”) */ /* od 8.12.2026 nowa jakość dla wszystkich (autor: „jest ok”); stara w GENRES.indus */ name: "PSR B0919+06", short: "B0919+06", P: 0.430632, ra: 9.3706, dec: 6.64,
    dist: 1.1, desc: "A pulsar near the celestial equator, about 3,600 light years away, moving through the Galaxy at some 460 km/s. Found in 1978, it is known for a strange habit: every so often its pulses arrive a little early for a few seconds, then slide back into place." },
  // Vela i Krab zwalniają szybko, więc okres przeliczony na grudzień 2026 z ATNF 2.6.1 (F0, F1, F2 z epoki pomiaru; bez glitchy):
  // Vela F0 11,19465 Hz w 2000 r. → dziś 11,1814 Hz; Krab F0 29,94692 Hz w 1991 r. → dziś 29,532 Hz (wcześniej 0,03374 s z pamięci).
  { id: "Vela", genre: "vela2", // od 7.12.2026 nowa jakość dla wszystkich (autor: „jest super, wrzucamy”); stara w GENRES.vela
    name: "Vela Pulsar", short: "Vela", P: 0.089435, ra: 8.589, dec: -45.18,
    dist: 0.28, desc: "Born in a supernova about 11,000 years ago, it sits inside the Vela supernova remnant. It is the brightest pulsar in gamma rays and famous for its glitches: every few years it suddenly spins a little faster." },
  { id: "Crab", genre: "crab2", // od 7.12.2026 nowa jakość dla wszystkich (autor: „crab mega, lecimy”); stary w GENRES.crab
    name: "Crab Pulsar", short: "Crab", P: 0.033862, ra: 5.576, dec: 22.01,
    dist: 2.0, desc: "The heart of the Crab Nebula, left by a supernova that Chinese astronomers recorded in 1054. It shines from radio waves to gamma rays and powers the glow of the whole nebula." },
  // Liquid przeniesiony z J0437 (autor, 17.11.2026): wolne pulsary grają zwykłe gatunki, szybkie dostaną muzykę eksperymentalną.
  // Sam błyska 162,9 razy na minutę, bez mnożenia (autor: 81 BPM to hip-hop, nie liquid).
  { id: "B2255", genre: "glass3", // od 7.12.2026 Rhodes, smyczki i ciepły bas dla wszystkich (autor: „nowy jest lepszy, podoba mi się, jak bas się zawija na koniec nuty”); wcześniejsze wersje w GENRES.glass2 i GENRES.glass
    name: "PSR B2255+58", short: "B2255+58", P: 0.368246, ra: 22.966, dec: 59.15,
    dist: 3.0, desc: "A pulsar in Cepheus, so far north that it never sets over Europe. Found in 1972, it is about a million years old." },
  // Hip-hop (autor, 19.11.2026): 91,9 błysku na minutę, każdy błysk to ćwierćnuta, bez mnożenia. Dane z ATNF 2.6.0.
  { id: "B1706", genre: "hiphop2", /* od 8.12.2026 nowa jakość dla wszystkich (autor: „jest ok”); stara w GENRES.hiphop */ name: "PSR B1706−16", short: "B1706−16", P: 0.653061, ra: 17.157, dec: -16.68,
    dist: 0.562, desc: "A pulsar in Ophiuchus, about a degree from the star Sabik. It turns 92 times a minute, the tempo of a classic hip-hop beat, and is about 1.6 million years old, judging by how fast its spin winds down." },
  // Trip-hop (autor, 19.11.2026): 81,1 błysku na minutę, każdy błysk to ćwierćnuta. Dane z ATNF 2.6.0 (P0, DIST, AGE, VTRANS).
  { id: "B1508", genre: "triphop2", /* od 8.12.2026 nowa jakość dla wszystkich (autor: „jest ok”); stara w GENRES.triphop */ name: "PSR B1508+55", short: "B1508+55", P: 0.739682, ra: 15.157, dec: 55.53,
    dist: 2.1, desc: "So far north that it never sets over Europe. It races through the Galaxy at nearly 1,000 km/s, one of the fastest-moving stars known. It turns 81 times a minute and is about 2.3 million years old." },
  // Downtempo (autor, 19.11.2026): 63,6 błysku na minutę, każdy błysk to ćwierćnuta. Okres i odległość z ATNF 2.6.0 (zapytanie z 19.11.2026).
  { id: "B0031", genre: "downtempo3", /* od 8.12.2026 flet oktawę niżej (autor: „lepiej, wrzucamy”) */ /* od 8.12.2026 nowa jakość dla wszystkich (autor: „jest ok”); stara w GENRES.downtempo */ name: "PSR B0031−07", short: "B0031−07", P: 0.942951, ra: 0.5691, dec: -7.364, // sprawdzone w ATNF 2.6.1 (7.12.2026), wcześniej z pamięci
    dist: 1.03, desc: "A pulsar in Cetus, famous for switching off: it often falls silent for a while, and when it shines, its pulses drift across the beam in a few distinct patterns. It turns 64 times a minute." },
  // Spokojny house (autor, 8.12.2026; zaczęty jako Ambient techno wg The Future Sound of London). Taśmowy Ambient na B0809+74 autor
  // na razie odrzucił („nie leży mi ten utwór”), zostaje pod ?dev na B0809. Dane z ATNF 2.6.1: P0 0,495370 s, DIST 0,7 kpc, wiek 4,06e4 lat, w SNR G114.3+0.3.
  { id: "B2334", genre: "amtech", /* od 8.12.2026 dla wszystkich (autor: „zostawiamy jako nowa stacja”) */ name: "PSR B2334+61", short: "B2334+61", P: 0.495370, ra: 23.6183, dec: 61.8504, dist: 0.7, // ATNF 2.6.1, 8.12.2026
    desc: "A young pulsar in Cassiopeia, only about 40,000 years old. It still sits inside the remnant of the supernova that made it, a faint shell of gas around it. It turns 121 times a minute." },
  { id: "B2306", genre: "electro", dev: true, /* od 29.12.2026 pod ?dev (autor: Electro na B2306+55, bas jako riff pulsara z gęstością) */ name: "PSR B2306+55", short: "B2306+55", P: 0.4750677, ra: 23.13717, dec: 55.79334, dist: 2.075, dm: 46.54, // ATNF 2.6.1, 29.12.2026 (wiek 3,77e7 lat)
    desc: "An old pulsar in Cassiopeia, about 38 million years old and 6,800 light-years away. It turns 126 times a minute, the tempo of classic electro." },
  // B1133+16 z ambientem na akordach z wiatru (GENRES.windchords) zdjęty 9.12.2026 (autor: „nie pasuje, odeszliśmy za mocno od przykładu”,
  // zaczynamy od nowa od samych akordów jak w nagraniu). Wpis z danymi z ATNF w historii gita.
  // Kosmiczny dub (autor, 9.12.2026), najpierw pod ?dev. Dane z ATNF 2.6.1 (zapytanie z 9.12.2026): P0 0,8648728 s, DM 23,73,
  // DIST 2,7 kpc, wiek 1,31e8 lat, odkryty 1978, układ podwójny z białym karłem, orbita PB 1232,4 dnia (3,37 roku).
  { id: "B0820", genre: "spacedub", /* na mapie dla wszystkich od 9.12.2026 (autor: „puść dub na mapę normalnie”) */ name: "PSR B0820+02", short: "B0820+02", P: 0.8648728, ra: 8.38605, dec: 1.9868, dist: 2.7, dm: 23.73, // ATNF 2.6.1, 9.12.2026
    desc: "An old pulsar, about 130 million years old, circling a white dwarf once every 3.4 years. Its pulses cross some 9,000 light years of gas on their way to us, and arrive smeared: high frequencies first, low ones later. It turns 69 times a minute." },
  // Taśmowy Ambient (autor, 8.12.2026), tylko pod ?dev: autor jeszcze go posłucha. Dane z ATNF 2.6.1 (zapytanie z 8.12.2026): P0 1,292241 s, DIST 0,432 kpc, wiek 1,22e8 lat.
  { id: "B0809", genre: "void2", /* na mapie dla wszystkich od 8.12.2026; od 8.12.2026 „pustka” z nagrania autora: wiolonczele, Rhodes (autor: „zajebiste teraz”); pierwsza wersja z dronem w GENRES.void, taśmowy Ambient w GENRES.tape */ name: "PSR B0809+74", short: "B0809+74", P: 1.292241, ra: 8.2499, dec: 74.4849,
    dist: 0.432, desc: "A pulsar in Camelopardalis, so far north that it never sets over Europe. About 120 million years old, it is one of the calmest pulsars known: its pulses march slowly and steadily across the beam. It turns 46 times a minute." },
  // Kosmiczny ambient z nagrania autora (11.12.2026), najpierw pod ?dev. Dane z ATNF 2.6.1 (zapytanie z 11.12.2026): P0 0,717311174 s,
  // RA 19:48:25,0, Dec +35:40:11, DM 129,37, DIST 7,651 kpc (z DM, YMW16), wiek 1,61e6 lat, odkryty 1970.
  { id: "B1946", genre: "deepspace", tune: "exact", /* na mapie dla wszystkich od 13.12.2026 (autor) */ name: "PSR B1946+35", short: "B1946+35", P: 0.717311174, ra: 19.80695, dec: 35.66974, dist: 7.651, dm: 129.37,
    desc: "A pulsar in Cygnus, deep in the Milky Way, about 25,000 light years away. Its pulses cross so much gas on their way to us that they arrive smeared, low frequencies last. Discovered in 1970, about 1.6 million years old. It turns 84 times a minute." },
  // Pulsujące akordy z nagrania autora (11.12.2026), najpierw pod ?dev. Dane z ATNF 2.6.1 (zapytanie z 11.12.2026): P0 0,748449 s,
  // RAJD 235,9117°, DECJD +9,4879°, DM 34,98, DIST 5,9 kpc, S1400 5,9 mJy, wiek 2,73e7 lat, odkryty 1969.
  { id: "B1541", genre: "pulsechords", tune: "key", /* na mapie dla wszystkich od 13.12.2026 (autor); F z pulsara bez centów (autor: „zostaw F”) */ name: "PSR B1541+09", short: "B1541+09", P: 0.748449, ra: 15.72745, dec: 9.48794, dist: 5.9, dm: 34.98,
    desc: "A pulsar in Serpens, found in 1969, two years after the first pulsar was discovered. About 19,000 light years away and some 27 million years old, it sends us an unusually wide beam. It turns 80 times a minute." },
  // Na mapie zostaje, ale nie gra, dopóki nie ma swojej eksperymentalnej muzyki.
  { id: "J0437", genre: "orbit2", // od 7.12.2026 nowa jakość dla wszystkich (autor: „zostawimy po zmianach i puszczamy”); stary w GENRES.orbit
    name: "PSR J0437−4715", short: "J0437", P: 0.005757452, ra: 4.621, dec: -47.25, orbit: { pb: 5.7410459, t0: 54530.1722 }, // orbita z ATNF: okres w dniach, T0 w MJD
    dist: 0.157, desc: "The nearest and brightest millisecond pulsar, spinning 174 times a second. It circles a white dwarf every 5.7 days and keeps time so precisely that astronomers use it to listen for gravitational waves." },
  { id: "Ter5", genre: "terzan3", // od 10.12.2026 lżejszy dla przeglądarki (autor: „dodaj po zmianie”); terzan2 bez zmian w GENRES
    // od 8.12.2026 nowa jakość dla wszystkich (autor: „czystszy, podoba mi się”); stary w GENRES.terzan
    name: "PSR J1748−2446ad", short: "Terzan 5", P: 0.00139595, ra: 17.8013, dec: -24.779,
    dist: 6.62, desc: "The fastest-spinning pulsar known: 716 turns a second. It lives in Terzan 5, a dense cluster of stars near the centre of our Galaxy, and circles a companion star every 26 hours." },
].filter((p) => !p.dev || new URLSearchParams(location.search).has("dev")) // nowe stacje najpierw tylko pod ?dev (autor, 6.12.2026)
  // Nowa wersja brzmienia istniejącej stacji (devGenre) gra tylko pod ?dev, bez ?dev stara: porównanie w dwóch kartach (7.12.2026).
  // ?dev&stary: stara wersja także pod ?dev, do porównania stacji, która sama jest tylko pod ?dev (8.12.2026).
  .map((p) => (p.devGenre && new URLSearchParams(location.search).has("dev") && !new URLSearchParams(location.search).has("stary") ? { ...p, genre: p.devGenre } : p));
// Gdzie na orbicie jest teraz pulsar podwójny: 0–1 od periastronu, z prawdziwego czasu (MJD).
const orbitPhase = (o) => (((Date.now() / 864e5 + 40587 - o.t0) / o.pb) % 1 + 1) % 1;
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const NOTE_PL = { "C#": "Cis", "D#": "Dis", "F#": "Fis", "G#": "Gis", "A#": "B", B: "H" };

// Wolny pulsar ustala tempo, szybki tonację i dokładne strojenie całego utworu.
// Próba pod ?dev (autor, 9.12.2026): wolny pulsar też ustala tonację. Błysk podniesiony o oktawy do słyszalnego (200–400 Hz),
// najbliższa nuta to tonacja; strój zwykły, bez centów (próbki i bębny zostają czyste). Bez ?dev wszystkie wolne grają w D.
// Przełącznik pod ?dev (autor, 9.12.2026: „tracę rozeznanie”): w panelu warstw „Key: …” przełącza między tonacją z pulsara i D,
// zapamiętany w localStorage (pfm.key). ?dev&stary zawsze D.
let KEY_DEV = /[?&]dev\b/.test(location.search) && !/[?&]stary\b/.test(location.search) && (() => { try { return localStorage.getItem("pfm.key") !== "D"; } catch (e) { return true; } })();
function musicFor(p) {
  // tune: "exact" (B1946+35, autor 13.12.2026): tonacja z pulsara zawsze i z centami; próbki stacji są przestrojone o tyle samo,
  // a centy dostają też warstwy wspólne (bas z Bz, poświata, wybuchy) i syntezatory z listy tun. tune: "key" (B1541+09):
  // tonacja z pulsara zawsze, bez centów.
  if (p.P >= 0.2 && (KEY_DEV || p.tune)) {
    let oct = 0, fh = 1 / p.P;
    while (fh < 200) { fh *= 2; oct++; }
    const midi = 69 + 12 * Math.log2(fh / 440), root = Math.round(midi);
    // Najwyżej 2 półtony pod D (autor, 9.12.2026: pod ?dev stacje buczą; B1133 w A, 5 półtonów niżej, a Bas z Bz schodził do 27 Hz).
    let tr = (((root - 62) % 12) + 12) % 12; if (tr > 9) tr -= 12;
    const name = NOTE_NAMES[((root % 12) + 12) % 12];
    return { kind: "tempo", tr, cents: p.tune === "exact" ? (midi - root) * 100 : 0, f: 1 / p.P, oct, fh, note: name }; // nazwy angielskie, jak w interfejsie
  }
  if (p.P >= 0.2) return { kind: "tempo", tr: 0, cents: 0, f: 1 / p.P };
  const f = 1 / p.P;
  const midi = 69 + 12 * Math.log2(f / 440);
  const root = Math.round(midi);
  let tr = (((root - 62) % 12) + 12) % 12; // względem D
  if (tr > 6) tr -= 12;
  const name = NOTE_NAMES[((root % 12) + 12) % 12];
  return { kind: "tone", tr, cents: (midi - root) * 100, f, note: (NOTE_PL[name] || name) + (f < 30 ? "" : Math.floor(root / 12) - 1) };
}
// Siatka nut w Transporcie: błyski na minutę, mnożone lub dzielone przez 2 do zakresu gatunku. Od 3.12.2026 (autor: 1:1,
// błysk to puls i tempo) każdy wolny pulsar gra jedno uderzenie na błysk; tylko Drone (×16) i Chorał (×2) mają drobniejszą
// siatkę pod nutami, ale ich jedyne uderzenie to błysk. Tempo na karcie i w odtwarzaczu to zawsze błyski na minutę (psrFacts).
function bpmFor(p) {
  const floor = GENRES[p.genre].tempoFloor || 80;
  let bpm = 60 / p.P;
  while (bpm < floor) bpm *= 2;
  while (bpm >= floor * 2) bpm /= 2;
  return bpm;
}
// Wszystko, co pulsar ustala w muzyce, opisane tak samo dla każdego. Liczby idą z tego, co naprawdę gra.
function psrFacts(p) {
  const m = musicFor(p), bpm = 60 / p.P;
  const per = p.P >= 0.5 ? fmt(p.P, 2) + " s" : p.P >= 0.01 ? fmt(p.P * 1000, 1) + " ms" : fmt(p.P * 1000, 2) + " ms";
  const beat = "one beat per flash";
  const bpmTxt = (Math.round(bpm * 10) / 10) % 1 ? fmt(bpm, 1) : fmt(bpm, 0);
  const rate = fmt(1 / p.P, p.P >= 0.01 ? 1 : 0);
  const key = m.kind === "tempo" ? (m.note || "D") : m.note.replace(/\d/, ""), c = Math.round(m.cents), cents = `${c >= 0 ? "+" : "−"}${Math.abs(c)}`;
  const keySub = m.kind === "tempo" ? (m.note ? `${fmt(m.fh, 0)} Hz` : "fixed") : `${fmt(m.f, 1)} Hz, ${cents} c`;
  const keyWhy = m.kind === "tempo" && m.note ? `It flashes ${rate} times a second; ${m.oct} octaves up that is a ${fmt(m.fh, 0)} Hz tone, nearest note ${m.note}, so that's the key.`
    : m.kind === "tempo" ? `The key stays D: at ${rate} flashes per second the pulsar is a rhythm, not a pitch.`
    : m.f < 20 ? `It flashes ${rate} times a second, too low to hear as a pitch, but a few octaves up the nearest note is ${m.note.replace(/\d/, "")}, so that's the key.`
    : `The pulsar flashes ${rate} times a second, so it sounds like a ${fmt(m.f, 1)} Hz tone. The nearest note is ${m.note}, so that's the key, tuned ${cents} cents.`;
  return { per, bpm: bpmTxt, beat, key, keySub, why: `${bpmTxt} BPM: ${beat}. ${keyWhy}` };
}
let psr = PULSARS[0];

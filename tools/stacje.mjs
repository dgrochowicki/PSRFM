// Tabela stacji w docs/STACJE.md, liczona z kodu (autor, 7.12.2026: „mamy zapisane, ile i jakich stacji mamy? warto zrobić tabelkę”).
// Bez przeglądarki: czyta js/pulsars.js (tablicę PULSARS) i nazwy gatunków z js/audio/genres.js.
//   node tools/stacje.mjs   → nadpisuje docs/STACJE.md
// Kolumna „Uwagi” i „Jakość” to ręczny słownik niżej (to, czego kod nie wie); reszta zawsze zgodna z kodem.
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "js/pulsars.js"), "utf8");
const arr = src.slice(src.indexOf("const PULSARS = ["), src.indexOf("].filter(") + 1).replace("const PULSARS = ", "PULSARS = ");
const ctx = { PULSARS: null };
vm.runInNewContext(arr, ctx);
const pulsars = ctx.PULSARS;

const gsrc = fs.readFileSync(path.join(ROOT, "js/audio/genres.js"), "utf8");
const label = {};
for (const m of gsrc.matchAll(/\n  ([a-z0-9_]+): \{\n(?:\s*\/\/[^\n]*\n)*\s*label: "([^"]+)"/g)) label[m[1]] = m[2];
for (const m of gsrc.matchAll(/\n  ([a-z0-9_]+): \{ label: "([^"]+)"/g)) label[m[1]] = m[2];

// Ręcznie: czy stacja ma już „nową jakość” (zasada z 7.12.2026 w CLAUDE.md) i krótka uwaga.
const NOTE = {
  B0329: ["tak (7.12)", "domyślna stacja; harfa, kontrabas pizzicato, tło z barwą z wiatru"],
  B1919: ["tak (7.12)", "pierwszy odkryty pulsar; chór i kotły z syntezy"],
  J2144: ["tak (7.12)", "najwolniejszy, bit co 8,5 s; nona w tle"],
  B0626: ["tak (7.12)", "organy z wiatru, szepty, płynące tło"],
  B0727: ["tak (7.12)", "pianino elektryczne FM; pod ?dev akordy w echu jak w starym Deep"],
  B2106: ["tak (8.12)", "hipnotyczne, brudny acid"],
  B0919: ["tak (8.12)", "industrialne, metaliczne perkusjonalia"],
  Vela: ["tak (7.12)", "eksperymentalna, Ryoji Ikeda"],
  Crab: ["tak (7.12)", "eksperymentalna, trąbka z tłumikiem"],
  B2255: ["tak (7.12)", "Rhodes, smyczki z próbek, ciepły bas"],
  B1706: ["tak (8.12)", "boom bap lo-fi z próbek VCSL"],
  B1508: ["tak (8.12)", "smyczki i klawesyn"],
  B0031: ["tak (8.12)", "kalimba, flet, kongi"],
  J0437: ["tak (7.12)", "ton pulsara jako oś, forma z orbity"],
  Ter5: ["tak (8.12)", "akord co 4096 obrotów"],
  B2334: ["tak (8.12)", "spokojny house: dubowy bas, szklista melodia w echu, głos „aaa”"],
  B2306: ["tak (od początku)", "electro: stopa TR-808 poza czwórką, riff pulsara z oktawami z gęstości, piknięcia z wiatru, głos robota"],
  B0820: ["tak (9.12)", "kosmiczny dub, bas z melodią, impuls pulsara z prawdziwej dyspersji"],
  B1133: ["tak (9.12)", "ambient na samych akordach z wiatru (sus4 przy rosnącym wietrze), wzór „endless withdrawal”"],
  B0809: ["tak (8.12)", "„pustka”: wiolonczele, sub, Rhodes w tle, miękki bit"],
};

const fmt = (v, d) => v.toFixed(d).replace(".", ",");
const rows = pulsars.map((p) => {
  const r = 1 / p.P, rate = p.P >= 0.2 ? `${fmt(60 * r, 1)}/min` : `${fmt(r, r >= 100 ? 0 : 1)}/s`;
  const per = p.P >= 0.1 ? `${fmt(p.P, 4)} s` : `${fmt(p.P * 1000, 3)} ms`;
  const code = p.devGenre ? `${p.genre} (?dev: ${p.devGenre})` : p.genre;
  const [q, note] = NOTE[p.id] || ["?", ""];
  return `| ${p.name} | ${per} | ${rate} | ${label[p.genre] || "?"} | \`${code}\` | ${p.dev ? "tylko ?dev" : "wszyscy"} | ${q} | ${note} |`;
});
const pub = pulsars.filter((p) => !p.dev), genres = new Set(pub.map((p) => label[p.genre]));
const used = new Set(pulsars.flatMap((p) => [p.genre, p.devGenre].filter(Boolean)));
const unused = Object.keys(label).filter((g) => !used.has(g));

const out = `# Stacje Pulsar FM

Tabela liczona z kodu: \`node tools/stacje.mjs\` (po każdej zmianie stacji). Kolumny „Jakość” i „Uwagi” są ręczne, w słowniku w skrypcie.

**${pub.length} stacji na mapie dla wszystkich, ${genres.size} gatunków** (kilka stacji może grać ten sam gatunek, np. dwa Techno do miksowania).
Wolne pulsary (okres od 0,2 s) grają zwykłe gatunki, jedno uderzenie na błysk; szybkie grają muzykę eksperymentalną z własnego tonu.

| Pulsar | Okres | Błyski | Gatunek | Kod (\`GENRES\`) | Dostęp | Jakość | Uwagi |
|---|---|---|---|---|---|---|---|
${rows.join("\n")}

„Jakość”: czy stacja jest już zrobiona wg zasady z 7.12.2026 (miks z pomiaru warstw, przestrzeń, nasycenie basu, pełne akordy, swing; CLAUDE.md). „Próbki”: grają z prawdziwych nagrań, do sprawdzenia.

Gatunki w kodzie bez stacji (stare wersje albo odłożone): ${unused.map((g) => `\`${g}\``).join(", ")}.
`;
fs.writeFileSync(path.join(ROOT, "docs/STACJE.md"), out);
console.log(`docs/STACJE.md: ${pulsars.length} stacji (${pub.length} dla wszystkich), ${genres.size} gatunków`);

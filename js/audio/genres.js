// ---------- Gatunki (GENRES): jeden na pulsar ----------
const GENRES = {
  // J2144: prawie cisza. Dwa długie tony, wiatr jako szum, głęboki bit co 8,5 s, szepty w dołkach tła.
  drone: {
    label: "Drone", level: 2.5, pulseRole: "Stopa", scales: ["lydian", "phrygian"],
    make(B) {
      const f = new Tone.Filter(300, "lowpass", -24).connect(B.rev);
      const lfo = new Tone.LFO(0.03, 150, 700).connect(f.frequency).start();
      const o1 = vol(new Tone.FatOscillator(nn(E.m(0, -2)), "sawtooth", 18), -29).connect(f).start();
      const o2 = vol(new Tone.FatOscillator(nn(E.m(4, -2)), "sine", 10), -25).connect(f).start(); // tło o 3 dB ciszej (autor, 16.11.2026)
      const nf = new Tone.Filter({ frequency: 600, type: "bandpass", Q: 2 }).connect(B.rev);
      const noise = vol(new Tone.Noise("pink"), -33).connect(nf).start();
      // Głęboki, długo ciągnący się bit na każdy błysk zamiast gongu (autor, 16.11.2026): uderzenie w D1 opada przez kilka sekund.
      const boom = vol(new Tone.MembraneSynth({ pitchDecay: 0.6, octaves: 2.5, oscillator: { type: "sine" }, envelope: { attack: 0.004, decay: 7, sustain: 0, release: 2 } }), -13); // ciszej o 3 dB (autor, 16.11.2026)
      boom.connect(B.lim); boom.connect(B.rev);
      const bell = vol(new Tone.FMSynth({ harmonicity: 5.07, modulationIndex: 8, envelope: { attack: 0.001, decay: 5, sustain: 0, release: 5 } }), -23).connect(B.side(B.delay)); // melodia o 3 dB głośniej (autor, 16.11.2026)
      // Szepty tam, gdzie tło przycicha (autor, 17.11.2026): krótkie kawałki prawdziwego szeptu (CC0), część od tyłu,
      // obniżone, każdy w innym miejscu stereo, prawie cały w pogłosie, więc słów nie słychać.
      // Dołek to druga, odwrócona fala tej samej częstotliwości co filtr tła; czytamy ją co krok.
      const wBus = new Tone.Volume(-26), wHi = new Tone.Filter(350, "highpass").connect(wBus); // szepty jeszcze ciszej (autor, 17.11.2026)
      wBus.connect(B.rev); wBus.connect(B.delay);
      const whispers = [false, false, false, true, true, true].map((reverse) => {
        // Każdy głos z własnym filtrem pasmowym: inne „gardło” przy każdym kawałku, mniej powtarzalnie.
        const pan = new Tone.Panner(0).connect(wHi), bp = new Tone.Filter({ type: "bandpass", frequency: 1500, Q: 1.2 }).connect(pan);
        return { pan, bp, pl: new Tone.Player({ url: "audio/szept.m4a", reverse, fadeIn: 0.06, fadeOut: 0.12 }).connect(bp) };
      });
      const dip = new Tone.LFO(0.03, 1, 0).start(), dipRead = new Tone.Waveform(32);
      dip.connect(dipRead);
      let wk = 0;
      const motif = new Motif(8, [7, 14], 0.6);
      return {
        mix: { Melodia: bell, "Tło 1": o1, "Tło 2": o2, Szum: noise, Stopa: boom, Szepty: { output: wBus } },
        nodes: [f, lfo, o1, o2, nf, noise, boom, bell, wBus, wHi, ...whispers.flatMap((w) => [w.pan, w.bp, w.pl]), dip, dipRead], tun: [o1, o2, boom, bell],
        step(t, s, bar) {
          if (s === 0 && bar % 8 === 0) {
            const second = E.dark() ? 2 : 4;
            o1.frequency.rampTo(Tone.Frequency(E.n(0, -2)).toFrequency(), 6, t);
            o2.frequency.rampTo(Tone.Frequency(E.n(second, -2)).toFrequency(), 6, t);
            E.chord([E.n(0, -1), E.n(second, -1), E.n(4, 0)], t);
          }
          nf.frequency.rampTo(map(E.bright(), 0, 1, 250, 2200), 2);
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3); // jedna nuta melodii na półnutę
          if (mel ? s % 8 === 0 && mel[mi] != null : s % 4 === 0 && chance(0.03 + E.busy() * 0.08)) { const n = E.n(mel ? 7 + mel[mi] : motif.at(bar * 4 + s / 4), 0); bell.triggerAttackRelease(n, "2n", t, 0.5); E.note(n, t); if (mel) E.mel(mi, t, n); }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.6);
          // Im głębszy dołek tła, tym częściej szept; poza dołkiem cisza.
          const deep = Math.max(0, dipRead.getValue()[0]) ** 2;
          const w = whispers[wk % whispers.length];
          if (w.pl.loaded && chance(deep * 0.2)) {
            wk++;
            const len = w.pl.buffer.duration, dur = 0.18 + Math.random() * 0.3;
            w.pl.playbackRate = 0.6 + Math.random() * 0.35;
            w.bp.frequency.setValueAtTime(600 * 5 ** Math.random(), t);
            w.pan.pan.setValueAtTime(Math.random() * 1.6 - 0.8, t);
            w.pl.start(t, Math.random() * Math.max(0, len - dur), dur);
          }
        },
        pulse(t) { boom.triggerAttackRelease(E.n(0, -3), 7, t, 0.9); },
      };
    },
  },

  // Drone w nowej jakości (7.12.2026, pod ?dev na J2144): te same warstwy; tło przez wolny chorus i z cichym trzecim tonem
  // (nona w jasnej skali, kwinta w mrocznej), bit nasycony (D1 słychać też na małych głośnikach), dzwon też w pogłosie,
  // szum wiatru wolno krąży w stereo.
  // Warstwy z pomiaru 7.12.2026 do proporcji starego Drone (chorus zjadał ok. 3 dB tła, krążenie w stereo 6 dB szumu,
  // pogłos dodał dzwonowi 3 dB): Tło 1 −1, Tło 2 +3, Szum +6, Melodia −3,5 dB względem pierwszej wersji.
  drone2: {
    label: "Drone", level: 7, // z pomiaru 7.12.2026 (2,5 → 4 → 6 → 7)
     pulseRole: "Stopa", scales: ["lydian", "phrygian"],
    make(B) {
      const f = new Tone.Filter(300, "lowpass", -24);
      const fCh = new Tone.Chorus(0.3, 4, 0.5).start();
      f.connect(fCh); fCh.connect(B.rev);
      const lfo = new Tone.LFO(0.03, 150, 700).connect(f.frequency).start();
      const o1 = vol(new Tone.FatOscillator(nn(E.m(0, -2)), "sawtooth", 18), -28).connect(f).start();
      const o2 = vol(new Tone.FatOscillator(nn(E.m(4, -2)), "sine", 10), -22).connect(f).start(); // tło o 3 dB ciszej (autor, 16.11.2026)
      const o3 = vol(new Tone.FatOscillator(nn(E.m(8, -2)), "sine", 14), -32.5).connect(f).start(); // trzeci ton: nona (w mrocznej kwinta)
      const nPan = new Tone.AutoPanner({ frequency: 0.04, depth: 0.6 }).connect(B.rev).start();
      const nf = new Tone.Filter({ frequency: 600, type: "bandpass", Q: 2 }).connect(nPan);
      const noise = vol(new Tone.Noise("pink"), -27).connect(nf).start();
      // Głęboki, długo ciągnący się bit na każdy błysk zamiast gongu (autor, 16.11.2026): uderzenie w D1 opada przez kilka sekund.
      const boom = vol(new Tone.MembraneSynth({ pitchDecay: 0.6, octaves: 2.5, oscillator: { type: "sine" }, envelope: { attack: 0.004, decay: 7, sustain: 0, release: 2 } }), -13); // ciszej o 3 dB (autor, 16.11.2026)
      const boomSat = new Tone.Chebyshev(2).connect(B.lim);
      boomSat.wet.value = 0.3;
      boom.connect(boomSat); boom.connect(B.rev);
      const bell = vol(new Tone.FMSynth({ harmonicity: 5.07, modulationIndex: 8, envelope: { attack: 0.001, decay: 5, sustain: 0, release: 5 } }), -26.5).connect(B.side(B.delay)); // melodia o 3 dB głośniej (autor, 16.11.2026)
      const bellRev = new Tone.Gain(0.5).connect(B.side(B.rev));
      bell.connect(bellRev);
      // Szepty tam, gdzie tło przycicha (autor, 17.11.2026): krótkie kawałki prawdziwego szeptu (CC0), część od tyłu,
      // obniżone, każdy w innym miejscu stereo, prawie cały w pogłosie, więc słów nie słychać.
      // Dołek to druga, odwrócona fala tej samej częstotliwości co filtr tła; czytamy ją co krok.
      const wBus = new Tone.Volume(-26), wHi = new Tone.Filter(350, "highpass").connect(wBus); // szepty jeszcze ciszej (autor, 17.11.2026)
      wBus.connect(B.rev); wBus.connect(B.delay);
      const whispers = [false, false, false, true, true, true].map((reverse) => {
        // Każdy głos z własnym filtrem pasmowym: inne „gardło” przy każdym kawałku, mniej powtarzalnie.
        const pan = new Tone.Panner(0).connect(wHi), bp = new Tone.Filter({ type: "bandpass", frequency: 1500, Q: 1.2 }).connect(pan);
        return { pan, bp, pl: new Tone.Player({ url: "audio/szept.m4a", reverse, fadeIn: 0.06, fadeOut: 0.12 }).connect(bp) };
      });
      const dip = new Tone.LFO(0.03, 1, 0).start(), dipRead = new Tone.Waveform(32);
      dip.connect(dipRead);
      let wk = 0;
      const motif = new Motif(8, [7, 14], 0.6);
      return {
        mix: { Melodia: bell, "Tło 1": o1, "Tło 2": o2, "Tło 3": o3, Szum: noise, Stopa: boom, Szepty: { output: wBus } },
        nodes: [f, fCh, lfo, o1, o2, o3, nPan, nf, noise, boomSat, boom, bell, bellRev, wBus, wHi, ...whispers.flatMap((w) => [w.pan, w.bp, w.pl]), dip, dipRead], tun: [o1, o2, o3, boom, bell],
        step(t, s, bar) {
          if (s === 0 && bar % 8 === 0) {
            const second = E.dark() ? 2 : 4;
            o1.frequency.rampTo(Tone.Frequency(E.n(0, -2)).toFrequency(), 6, t);
            o2.frequency.rampTo(Tone.Frequency(E.n(second, -2)).toFrequency(), 6, t);
            o3.frequency.rampTo(Tone.Frequency(E.n(E.dark() ? 4 : 8, -2)).toFrequency(), 6, t);
            E.chord([E.n(0, -1), E.n(second, -1), E.n(4, 0)], t);
          }
          nf.frequency.rampTo(map(E.bright(), 0, 1, 250, 2200), 2);
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3); // jedna nuta melodii na półnutę
          if (mel ? s % 8 === 0 && mel[mi] != null : s % 4 === 0 && chance(0.03 + E.busy() * 0.08)) { const n = E.n(mel ? 7 + mel[mi] : motif.at(bar * 4 + s / 4), 0); bell.triggerAttackRelease(n, "2n", t, 0.5); E.note(n, t); if (mel) E.mel(mi, t, n); }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.6);
          // Im głębszy dołek tła, tym częściej szept; poza dołkiem cisza.
          const deep = Math.max(0, dipRead.getValue()[0]) ** 2;
          const w = whispers[wk % whispers.length];
          if (w.pl.loaded && chance(deep * 0.2)) {
            wk++;
            const len = w.pl.buffer.duration, dur = 0.18 + Math.random() * 0.3;
            w.pl.playbackRate = 0.6 + Math.random() * 0.35;
            w.bp.frequency.setValueAtTime(600 * 5 ** Math.random(), t);
            w.pan.pan.setValueAtTime(Math.random() * 1.6 - 0.8, t);
            w.pl.start(t, Math.random() * Math.max(0, len - dur), dur);
          }
        },
        pulse(t) { boom.triggerAttackRelease(E.n(0, -3), 7, t, 0.9); },
      };
    },
  },

  // B1919+21: chorał. Organy i chór, akord co uderzenie pulsara, melodia w sopranie.
  choral: {
    label: "Chorale", level: 4.5, pulseRole: "Stopa", scales: ["major", "aeolian"],
    make(B) {
      const organ = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "custom", partials: [1, 0.55, 0.35, 0.22, 0.12, 0.08, 0.05] }, envelope: { attack: 0.25, decay: 0.2, sustain: 0.9, release: 2.2 } }), -28).connect(B.rev);
      const vf = new Tone.Filter({ frequency: 1000, type: "bandpass", Q: 0.9 }).connect(B.rev);
      const vib = new Tone.Vibrato(5, 0.08).connect(vf);
      const choir = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 4, spread: 30 }, envelope: { attack: 1.2, decay: 0.5, sustain: 0.8, release: 3 } }), -24).connect(B.side(vib)); // sopran w chórze; organy na środku
      const timp = vol(new Tone.MembraneSynth({ pitchDecay: 0.08, octaves: 2, envelope: { attack: 0.002, decay: 0.8, sustain: 0, release: 0.5 } }), -17);
      timp.connect(B.rev); timp.connect(B.lim); // wprost też, żeby było słychać uderzenie, nie tylko pogłos
      const prog = [0, 3, 4, 0, 5, 3, 1, 4];
      const melody = new Motif(8, [7, 12], 0.85);
      let k = 0, lastTop = 7;
      return {
        mix: { Melodia: choir, Akordy: organ, Stopa: timp },
        nodes: [organ, vf, vib, choir, timp], tun: [organ, choir, timp],
        step(t, s, bar) {
          vf.frequency.rampTo(map(E.bright(), 0, 1, 600, 1600), 2);
          if (s % 8 !== 0) return;
          const deg = prog[k % prog.length];
          const mel = windMelody(), own = mel && mel[k % 16];
          const top = mel ? (own != null ? (lastTop = 7 + own) : lastTop) : melody.at(k);
          const voices = [E.n(deg, -2), E.n(deg, -1), E.n(deg + 2, -1), E.n(deg + 4, -1)];
          // Sopran: nuta motywu dopasowana do najbliższego dźwięku akordu.
          const sop = E.m(top, -1), tones = [deg, deg + 2, deg + 4, deg + 7, deg + 9].map((d) => E.m(d, -1));
          const snap = tones.reduce((a, b) => (Math.abs(b - sop) < Math.abs(a - sop) ? b : a));
          voices.push(mel ? nn(sop) : nn(snap));
          organ.releaseAll(t); organ.triggerAttack(voices, t, 0.55);
          if (own != null) E.mel(k % 16, t, nn(sop));
          choir.releaseAll(t); choir.triggerAttack(voices.slice(2), t, 0.4 + E.busy() * 0.3);
          E.chord(voices, t); E.note(voices[voices.length - 1], t);
          k++;
          if (k % 8 === 0) melody.mutate(0.9);
        },
        pulse(t) { timp.triggerAttackRelease(E.n(0, -2), "8n", t, 0.7); },
      };
    },
  },

  // Chorale z drugim głosem (29.12.2026, pod ?dev przez devGenre; autor o kresce pod krokiem w panelu danych: „pierwsza droga,
  // zacznij od Chorale”): wszystko jak w choral2, a co 4 takty róg (VSCO 2 CE, F Horn, sus, cicha dynamika) bierze nutę z wiatru,
  // którą właśnie śpiewa sopran, oktawę niżej, i trzyma ją przez 2 takty; w panelu danych kreska pod tym krokiem (E.mel2).
  // Nowy akord tylko tam, gdzie w panelu zapala się nuta; na pauzie akord trwa (o.hold w choral2).
  choral3: {
    label: "Chorale", level: 2.5, /* pomiar 29.12.2026 z rogiem: +0,8 przy 3 */ pulseRole: "Stopa", scales: ["major", "aeolian"],
    make(B) {
      const base = GENRES.choral2.make(B, { hold: true }); // akord tylko na krokach z nutą z wiatru
      const hOut = new Tone.Volume(0);
      hOut.connect(new Tone.Gain(0.5).connect(B.lim)); hOut.connect(B.side(B.rev));
      const horn = vol(sampler({ "A#2": "ch-rog-As2", D3: "ch-rog-D3", F3: "ch-rog-F3", A3: "ch-rog-A3", C4: "ch-rog-C4", D5: "ch-rog-D5" }, 2.2), -14).connect(hOut);
      let k = 0, until = -1;
      return {
        ...base,
        mix: { ...base.mix, "Drugi głos": horn },
        nodes: [...base.nodes, hOut, horn],
        step(t, s, bar) {
          base.step(t, s, bar);
          if (s % 8 !== 0) return;
          // Ten sam krok melodii co sopran w choral2 (akord co pół taktu, k-ty akord bierze krok k % 16).
          const mel = windMelody(), own = mel && mel[k % 16], half = Tone.Time("1m").toSeconds() / 2;
          if (own != null && k % 8 < 4 && t >= until && horn.loaded) {
            const dur = half * (4 - (k % 8)) - 0.05;
            horn.triggerAttackRelease(nn(E.m(7 + own, -2)), dur, t + 0.03, 0.55 + E.busy() * 0.2);
            E.mel2(k % 16, t, dur);
            until = t + dur;
          }
          k++;
        },
      };
    },
  },

  // Chorale w nowej jakości (7.12.2026, najpierw pod ?dev): te same role i ten sam przebieg akordów, ale prawdziwe
  // organy piszczałkowe i kotły z VCSL (próbki ch-*), pedał organowy jako bas (nasycony), organy w wolnym chorusie
  // i pogłosie, nona w I i IV stopniu, chór z syntezy przez trzy formanty samogłoski „a” zamiast jednego filtra.
  choral2: {
    // level z pomiaru 7.12.2026 (4,5 → 3,5 → 2,5; ze starym kotłem 3)
    label: "Chorale", level: 3, pulseRole: "Stopa", scales: ["major", "aeolian"],
    // o.hold (choral3 pod ?dev): na krokach bez nuty z wiatru akord trwa, bez nowego uderzenia (autor, 29.12.2026: „akordy nie
    // pasują do końca do nut, które pokazujemy… czasem słychać dodatkowe nuty”).
    make(B, o = {}) {
      const orgCh = new Tone.Chorus(0.5, 3, 0.25).start();
      orgCh.connect(B.rev);
      const orgDry = new Tone.Gain(0.45).connect(B.lim); // trochę wprost, żeby piszczałki nie tonęły w pogłosie
      const organ = vol(sampler({ C3: "ch-organy-C3", "D#3": "ch-organy-Ds3", "F#3": "ch-organy-Fs3", A3: "ch-organy-A3", C4: "ch-organy-C4", "D#4": "ch-organy-Ds4", "F#4": "ch-organy-Fs4", A4: "ch-organy-A4", C5: "ch-organy-C5", "D#5": "ch-organy-Ds5", "F#5": "ch-organy-Fs5", A5: "ch-organy-A5", C6: "ch-organy-C6" }, 1.4), -28); // warstwy z pomiaru 7.12.2026, proporcje starego Chorale: akordy ok. −1 dB względem kotła, chór ok. −13, pedał −4
      organ.connect(orgCh); organ.connect(orgDry);
      const pedSat = new Tone.Chebyshev(2).connect(B.lim);
      pedSat.wet.value = 0.25;
      const pedal = vol(sampler({ C2: "ch-pedal-C2", "D#2": "ch-pedal-Ds2", "F#2": "ch-pedal-Fs2", A2: "ch-pedal-A2", C3: "ch-pedal-C3" }, 1.6), -28);
      pedal.connect(pedSat); pedal.connect(B.rev);
      // Chór: gruba piła przez trzy formanty „a” (700, 1150, 2700 Hz) i wolny chorus.
      const vHp = new Tone.Filter({ type: "highpass", frequency: 180 });
      const vCh = new Tone.Chorus(0.7, 3.5, 0.4).start();
      vHp.connect(vCh); vCh.connect(B.side(B.rev));
      const f1 = new Tone.Filter({ frequency: 700, type: "bandpass", Q: 3 }).connect(vHp);
      const f2 = new Tone.Filter({ frequency: 1150, type: "bandpass", Q: 4 }).connect(vHp);
      const f3g = new Tone.Gain(0.35).connect(vHp);
      const f3 = new Tone.Filter({ frequency: 2700, type: "bandpass", Q: 5 }).connect(f3g);
      const vib = new Tone.Vibrato(5.2, 0.05);
      vib.fan(f1, f2, f3);
      const choir = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 4, spread: 26 }, envelope: { attack: 1.2, decay: 0.5, sustain: 0.8, release: 3 } }), -21).connect(vib);
      // Kocioł z syntezy jak w starym Chorale (autor, 7.12.2026: kocioł z próbki za wysoki, stary „mocny, niższy i lepiej pasował”).
      // −16 zamiast −17: level stacji niższy o 2 dB, a proporcje z pomiaru mają zostać.
      const timp = vol(new Tone.MembraneSynth({ pitchDecay: 0.08, octaves: 2, envelope: { attack: 0.002, decay: 0.8, sustain: 0, release: 0.5 } }), -16.5); // −0,5 dB ze słuchu (autor, 7.12.2026: „przycisz o 0,5 dB”)
      timp.connect(B.rev); timp.connect(B.lim);
      const prog = [0, 3, 4, 0, 5, 3, 1, 4];
      const melody = new Motif(8, [7, 12], 0.85);
      let k = 0, lastTop = 7, lastOrg = null;
      return {
        mix: { Melodia: choir, Akordy: organ, Bas: pedal, Stopa: timp },
        nodes: [orgCh, orgDry, organ, pedSat, pedal, vHp, vCh, f1, f2, f3g, f3, vib, choir, timp], tun: [choir, timp],
        step(t, s, bar) {
          const br = E.bright();
          f1.frequency.rampTo(map(br, 0, 1, 600, 820), 2); f2.frequency.rampTo(map(br, 0, 1, 1000, 1300), 2);
          if (s % 8 !== 0) return;
          const deg = prog[k % prog.length];
          const mel = windMelody(), own = mel && mel[k % 16];
          // Pauza w melodii: ten sam akord organów uderza ponownie, ciszej (puls co pół taktu zostaje, nowych dźwięków brak);
          // bas i chór trwają (autor: „słychać ładne tło, ciężkie basowe”).
          if (o.hold && mel && own == null) {
            if (lastOrg && organ.loaded) { organ.releaseAll(t); organ.triggerAttack(lastOrg, t, 0.42); }
            k++; if (k % 8 === 0) melody.mutate(0.9); return;
          }
          const top = mel ? (own != null ? (lastTop = 7 + own) : lastTop) : melody.at(k);
          const voices = [E.n(deg, -1), E.n(deg + 2, -1), E.n(deg + 4, -1)];
          if (deg === 0 || deg === 3) voices.push(E.n(deg + 8, -1)); // nona w I i IV: jaśniej, jak u Pärta
          const sop = E.m(top, -1), tones = [deg, deg + 2, deg + 4, deg + 7, deg + 9].map((d) => E.m(d, -1));
          const snap = tones.reduce((a, b) => (Math.abs(b - sop) < Math.abs(a - sop) ? b : a));
          const s0 = mel ? nn(sop) : nn(snap);
          lastOrg = [...voices, s0];
          organ.releaseAll(t); if (organ.loaded) organ.triggerAttack(lastOrg, t, 0.6);
          pedal.releaseAll(t); if (pedal.loaded) pedal.triggerAttack(E.n(deg, -2), t, 0.7);
          if (own != null) E.mel(k % 16, t, s0);
          choir.releaseAll(t); choir.triggerAttack([E.n(deg + 2, -1), E.n(deg + 4, -1), s0], t, 0.4 + E.busy() * 0.3);
          E.chord([E.n(deg, -2), ...voices, s0], t); E.note(s0, t);
          k++;
          if (k % 8 === 0) melody.mutate(0.9);
        },
        pulse(t) { timp.triggerAttackRelease(E.n(0, -2), "8n", t, 0.7); },
      };
    },
  },

  // B0329+54: ambient z arpeggio, ale motywem zamiast losowych nut.
  ambient: {
    label: "Ambient", level: 1.5, melShift: 4, pulseRole: "Stopa", scales: ["lydian", "aeolian"],
    make(B) {
      const pf = new Tone.Filter(900, "lowpass", -24).connect(B.rev);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatcustom", partials: windPartials(), count: 3, spread: 22 }, envelope: { attack: 4, decay: 1, sustain: 0.75, release: 8 } }), -32).connect(pf); // tło ciszej (autor, 16.11.2026)
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.09, octaves: 1.6, envelope: { attack: 0.012, decay: 0.95, sustain: 0, release: 0.6 } }), -10).connect(B.lim);
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 2 } }), -24).connect(B.lim); // dużo ciszej, „bas szczególnie” (autor, 16.11.2026)
      // Kontrabas pizzicato niesie rytm, harfa gra melodię z wiatru.
      const low = vol(sampler({ D2: "bas-D2", E2: "bas-E2", "F#2": "bas-Fs2", "G#2": "bas-Gs2", "C#3": "bas-Cs3", E3: "bas-E3", "G#3": "bas-Gs3", B3: "bas-B3" }, 0.2), -21); // oktawę niżej (D1–A2) jest głośniejszy, więc −4 dB (autor, 16.11.2026)
      low.connect(B.lim); low.connect(B.rev);
      const harp = vol(sampler({ D4: "harp-D4", F4: "harp-F4", A4: "harp-A4", C5: "harp-C5", E5: "harp-E5", G5: "harp-G5", B5: "harp-B5", D6: "harp-D6" }, 1.5), -18).connect(B.side(B.delay)); // melodia lekko głośniej (autor, 16.11.2026)
      // Najcichszy werbel raz na takt, między uderzeniami bitu, żeby go nie przykrywał.
      const snare = vol(sampler({ C3: "werbel-pppp" }, 0.2), -35).connect(B.lim);
      const prog = [0, 5, 3, 4];
      let chordDeg = prog[0];
      const motif = new Motif(16, [4, 12], 0.45);
      return {
        mix: { Melodia: harp, "Tło": pad, Bas: bass, "Bas rytmiczny": low, Stopa: kick, Werbel: snare },
        nodes: [pf, pad, harp, kick, bass, low, snare], tun: [pad, kick, bass],
        step(t, s, bar) {
          pf.frequency.rampTo(map(E.bright(), 0, 1, 700, 4200), 1.5);
          // Akord trwa 4 takty, około 11 s: ciągłe, gęste tło zamiast widocznej kolejki akordów.
          if (s === 0 && bar % 4 === 0) {
            const deg = chordDeg = prog[(bar / 4) % 4];
            const notes = chordDegs(deg, 4).map((d) => E.n(d, -1));
            pad.releaseAll(t); pad.set({ oscillator: { partials: windPartials() } });
            pad.triggerAttack([...notes, E.n(deg, 0), E.n(deg + 4, 0)], t + 0.05, 0.6);
            bass.triggerAttackRelease(E.n(deg, -2), "3m", t, 0.6);
            E.chord(notes, t);
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.3 + E.busy() * 0.5);
          if (s === 0 && bar % 16 === 15) motif.gen(0.3 + E.busy() * 0.5);
          const d = motif.at(s);
          // Każdy pomiar to ósemka, więc fraza trwa dwa takty.
          if (s === 10 && snare.loaded) snare.triggerAttack("C3", t, 0.9);
          const i = (bar % 2) * 8 + (s >> 1), wind = windDegrees(4, 12), gust = windChange(i);
          // Na każdą ćwierćnutę, a między nimi tylko przy wyraźnej zmianie wiatru. Dźwięk akordu wybiera wiatr.
          if (s % 4 === 0 || (wind && s % 2 === 0 && gust >= lerp(4, 2, E.busy()))) {
            const tones = chordDegs(chordDeg, 4), pick = wind ? wind[i] : s / 4;
            if (low.loaded) low.triggerAttackRelease(E.n(tones[pick % 4], -3), 0.3, t, s % 4 === 0 ? 0.75 : 0.5);
          }
          // Spokojna minuta to cisza, gęstszy wiatr łatwiej wywołuje nutę. Bez danych zostaje motyw.
          const mel = windMelody();
          if (mel ? s % 2 === 0 && mel[i] != null : d != null && chance(0.5 + E.busy() * 0.5)) {
            const n = E.n((mel ? 4 + mel[i] : d) + (E.bright() > 0.6 ? 7 : 0), 0);
            const v = wind ? 0.35 + Math.min(gust / 12, 1) * 0.45 : 0.35 + Math.random() * 0.45;
            if (harp.loaded) harp.triggerAttackRelease(n, "2n", t, v);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
        },
        pulse(t) { kick.triggerAttack(E.n(0, -3), t, 0.8); }, // bez puszczania: „4n” kończyło się 0,2 ms przed następnym błyskiem i zderzenie obwiedni trzaskało (4.12.2026)
      };
    },
  },

  // Ambient w jakości Deep house (autor, 7.12.2026: „popraw kolejnego pulsara, może ambient”; zasada jakości w CLAUDE.md), na B0329
  // tylko pod ?dev (devGenre), bez ?dev gra stary. Bez odejścia: te same instrumenty, role i proporcje (ustawione z autorem),
  // tylko przestrzeń i ciepło: tło przez wolny chorus i bez błota w dole, akord tła z noną, harfa także w pogłosie (dotąd tylko echo),
  // bas z lekkim nasyceniem (słychać go na małych głośnikach), nuty harfy minimalnie nierówno w czasie, jak grane ręką.
  ambient2: {
    label: "Ambient", level: 1.5, melShift: 4, pulseRole: "Stopa", scales: ["lydian", "aeolian"],
    make(B) {
      const pf = new Tone.Filter(900, "lowpass", -24);
      const padHp = new Tone.Filter({ type: "highpass", frequency: 110 });
      const padCh = new Tone.Chorus(0.25, 3.5, 0.5).start();
      pf.connect(padHp); padHp.connect(padCh); padCh.connect(B.rev);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatcustom", partials: windPartials(), count: 3, spread: 22 }, envelope: { attack: 4, decay: 1, sustain: 0.75, release: 8 } }), -32).connect(pf); // tło ciszej (autor, 16.11.2026)
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.09, octaves: 1.6, envelope: { attack: 0.012, decay: 0.95, sustain: 0, release: 0.6 } }), -10).connect(B.lim);
      const bassSat = new Tone.Chebyshev(2).connect(B.lim);
      bassSat.wet.value = 0.2;
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 2 } }), -24).connect(bassSat); // dużo ciszej, „bas szczególnie” (autor, 16.11.2026)
      // Kontrabas pizzicato niesie rytm, harfa gra melodię z wiatru.
      const low = vol(sampler({ D2: "bas-D2", E2: "bas-E2", "F#2": "bas-Fs2", "G#2": "bas-Gs2", "C#3": "bas-Cs3", E3: "bas-E3", "G#3": "bas-Gs3", B3: "bas-B3" }, 0.2), -21); // oktawę niżej (D1–A2) jest głośniejszy, więc −4 dB (autor, 16.11.2026)
      low.connect(B.lim); low.connect(B.rev);
      const harp = vol(sampler({ D4: "harp-D4", F4: "harp-F4", A4: "harp-A4", C5: "harp-C5", E5: "harp-E5", G5: "harp-G5", B5: "harp-B5", D6: "harp-D6" }, 1.5), -21).connect(B.side(B.delay)); // −21 zamiast −18: z pogłosem harfa wyszła o 3 dB głośniej niż w starym Ambiencie (pomiar warstw 7.12.2026), wyrównane do starych proporcji
      const harpRev = new Tone.Gain(0.5).connect(B.side(B.rev));
      harp.connect(harpRev);
      // Najcichszy werbel raz na takt, między uderzeniami bitu, żeby go nie przykrywał.
      const snare = vol(sampler({ C3: "werbel-pppp" }, 0.2), -35).connect(B.lim);
      const prog = [0, 5, 3, 4];
      let chordDeg = prog[0];
      const motif = new Motif(16, [4, 12], 0.45);
      return {
        mix: { Melodia: harp, "Tło": pad, Bas: bass, "Bas rytmiczny": low, Stopa: kick, Werbel: snare },
        nodes: [pf, padHp, padCh, pad, harp, harpRev, kick, bassSat, bass, low, snare], tun: [pad, kick, bass],
        step(t, s, bar) {
          pf.frequency.rampTo(map(E.bright(), 0, 1, 700, 4200), 1.5);
          // Akord trwa 4 takty, około 11 s: ciągłe, gęste tło zamiast widocznej kolejki akordów.
          if (s === 0 && bar % 4 === 0) {
            const deg = chordDeg = prog[(bar / 4) % 4];
            const notes = chordDegs(deg, 4).map((d) => E.n(d, -1));
            const ninth = E.n(deg + 8, -1); // nona: jaśniej i ciepłej, bez dysonansu
            pad.releaseAll(t); pad.set({ oscillator: { partials: windPartials() } });
            pad.triggerAttack([...notes, ninth, E.n(deg, 0), E.n(deg + 4, 0)], t + 0.05, 0.55);
            bass.triggerAttackRelease(E.n(deg, -2), "3m", t, 0.6);
            E.chord(notes, t);
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.3 + E.busy() * 0.5);
          if (s === 0 && bar % 16 === 15) motif.gen(0.3 + E.busy() * 0.5);
          const d = motif.at(s);
          // Każdy pomiar to ósemka, więc fraza trwa dwa takty.
          if (s === 10 && snare.loaded) snare.triggerAttack("C3", t, 0.9);
          const i = (bar % 2) * 8 + (s >> 1), wind = windDegrees(4, 12), gust = windChange(i);
          // Na każdą ćwierćnutę, a między nimi tylko przy wyraźnej zmianie wiatru. Dźwięk akordu wybiera wiatr.
          if (s % 4 === 0 || (wind && s % 2 === 0 && gust >= lerp(4, 2, E.busy()))) {
            const tones = chordDegs(chordDeg, 4), pick = wind ? wind[i] : s / 4;
            if (low.loaded) low.triggerAttackRelease(E.n(tones[pick % 4], -3), 0.3, t, s % 4 === 0 ? 0.75 : 0.5);
          }
          // Spokojna minuta to cisza, gęstszy wiatr łatwiej wywołuje nutę. Bez danych zostaje motyw.
          const mel = windMelody();
          if (mel ? s % 2 === 0 && mel[i] != null : d != null && chance(0.5 + E.busy() * 0.5)) {
            const n = E.n((mel ? 4 + mel[i] : d) + (E.bright() > 0.6 ? 7 : 0), 0);
            const v = wind ? 0.35 + Math.min(gust / 12, 1) * 0.45 : 0.35 + Math.random() * 0.45;
            if (harp.loaded) harp.triggerAttackRelease(n, "2n", t + Math.random() * 0.012, v); // do 12 ms później, jak grane ręką
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
        },
        pulse(t) { kick.triggerAttack(E.n(0, -3), t, 0.8); }, // bez puszczania: „4n” kończyło się 0,2 ms przed następnym błyskiem i zderzenie obwiedni trzaskało (4.12.2026)
      };
    },
  },

  // Nowy Ambient (autor, 8.12.2026: „2–3 nowe ambienty”; kierunek z przykładu autora: Boards of Canada, cechy stylu bez kopiowania):
  // ciepło jak ze starej taśmy. Tło: rozstrojone piły przez ciemny filtr, pływanie wysokości (wow) i chorus; melodia z wiatru
  // na czystej gitarze elektrycznej z próbek (FreePats, CC0; autor o niej przy Space rocku: „fajnie brzmi”), wchodzącej powoli jak
  // spod pedału głośności, w echu ping-pong i pogłosie; nasycony bas; szum taśmy; każdy błysk to miękkie, stłumione uderzenie.
  // Od razu w jakości Deep house (CLAUDE.md): przestrzeń, nasycenie basu, akordy z noną, tło bez dołu, nierówna siła.
  // B2334+61 (od 8.12.2026, pod ?dev): 121,1 błysku na minutę, każdy błysk to stopa. Kierunek autora: The Future Sound of London,
  // „Papua New Guinea” (cechy stylu, bez kopiowania): głęboki dubowy bas niesie utwór, nad nim powtarzający się szklisty dźwięk
  // (u nas melodia z wiatru) w echu, daleki głos „aaa” bez słów i szerokie tło. Perkusja inna niż break z oryginału (autor:
  // „perkusja może być inna”): miękka stopa na błysku, drewniany rimshot poza bitem w dubowym echu, shaker ze swingiem
  // gęstniejący z wiatrem, rzadki daleki klaps w pogłosie. Od razu w jakości Deep house: chorus i pogłos, nasycony bas,
  // pompowanie, swing, losowa siła. Autor po odsłuchu (8.12.2026): to nie „Papua New Guinea”, ale „idealny utwór spokojnego
  // house, taki vibik spoko”, zostaje jako nowa stacja z melodią bardziej na wierzchu; na karcie „House”.
  amtech: {
    label: "House", level: -6, /* z pomiaru 8.12.2026 (+3,1 nad medianą), potem melodia +6 dB, w pełnym pomiarze +1,5, przy −5 +0,8 (9.12) */ pulseRole: "Stopa", thin: true, scales: ["aeolian", "phrygian"],
    how: (psr) => `Calm, deep house. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a soft, round kick. A deep dub bass rolls underneath and carries the track, a glassy sound repeats the melody written by the solar wind and echoes away, a distant wordless voice holds long notes, and wooden clicks bounce off the beat in a dub echo. Denser solar wind brings more shaker.`,
    make(B) {
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Stopa: miękka i okrągła; decay + release krótsze niż odstęp błysków (0,495 s).
      const kF = new Tone.Filter({ type: "lowpass", frequency: 900 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, envelope: { attack: 0.002, decay: 0.38, sustain: 0, release: 0.04 } }), -4).connect(kF);
      // Bas: dubowy, okrągły (sinus z odrobiną trójkąta), krótkie otwarcie filtra na początku nuty, nasycony; toczy się
      // własną frazą przez takt, lekko przysiada pod stopą.
      const bSat = new Tone.Chebyshev({ order: 2, wet: 0.35 }).connect(pumped(B.lim, 0.55));
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "custom", partials: [1, 0.3, 0.1] }, filter: { type: "lowpass", Q: 1.5, rolloff: -24 }, envelope: { attack: 0.01, decay: 0.4, sustain: 0.7, release: 0.25 }, filterEnvelope: { attack: 0.005, decay: 0.3, sustain: 0.25, release: 0.3, baseFrequency: 110, octaves: 2.2 } }), -15).connect(bSat); // −1 dB ze słuchu (autor, 8.12.2026: „bas można zdjąć delikatnie 1 dB”)
      // Melodia: szklisty dźwięk z FM, krótki, w echu ping-pong (wraca kilka razy) i pogłosie, w głosie z By.
      const mEcho = new Tone.PingPongDelay({ delayTime: "8n.", feedback: 0.45, wet: 1 }).connect(B.rev);
      const mEchoIn = new Tone.Volume(-6).connect(mEcho);
      const melF = new Tone.Filter({ type: "lowpass", frequency: 3500 });
      melF.connect(B.side(B.lim)); melF.connect(B.side(B.rev)); melF.connect(mEchoIn);
      const melody = vol(new Tone.FMSynth({ harmonicity: 3.01, modulationIndex: 4, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.003, decay: 0.35, sustain: 0.05, release: 0.3 }, modulationEnvelope: { attack: 0.002, decay: 0.12, sustain: 0.1, release: 0.2 } }), -10).connect(melF); // autor (8.12.2026): „melodię dać bardziej na wierzch”; przy −16 była −12,6 względem stopy
      // Głos: daleki chór „aaa” z syntezy (trzy formanty jak w Chorale), długie nuty, cały w pogłosie i wolnym chorusie.
      const vHp = new Tone.Filter({ type: "highpass", frequency: 200 });
      const vCh = new Tone.Chorus(0.6, 3.5, 0.4).start();
      vHp.connect(vCh); vCh.connect(pumped(B.rev, 0.6)); vCh.connect(new Tone.Gain(0.25).connect(B.lim));
      const f1 = new Tone.Filter({ frequency: 700, type: "bandpass", Q: 3 }).connect(vHp);
      const f2 = new Tone.Filter({ frequency: 1150, type: "bandpass", Q: 4 }).connect(vHp);
      const f3g = new Tone.Gain(0.35).connect(vHp);
      const f3 = new Tone.Filter({ frequency: 2700, type: "bandpass", Q: 5 }).connect(f3g);
      const vib = new Tone.Vibrato(4.8, 0.06);
      vib.fan(f1, f2, f3);
      const voice = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 24 }, envelope: { attack: 2.5, decay: 0.5, sustain: 0.8, release: 4 } }), -20).connect(vib);
      // Tło: szerokie, ciepłe, z septymą i noną, przez wolny chorus, bez dołu; pompuje pod stopą.
      const padHp = new Tone.Filter({ type: "highpass", frequency: 150 });
      padHp.connect(pumped(B.rev, 0.4)); padHp.connect(pumped(B.lim, 0.4));
      const padCh = new Tone.Chorus(0.5, 3.5, 0.5).start().connect(padHp);
      const padF = new Tone.Filter({ type: "lowpass", frequency: 1100, rolloff: -24 }).connect(padCh);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fattriangle", count: 3, spread: 28 }, envelope: { attack: 2, decay: 0.5, sustain: 0.8, release: 3 } }), -30).connect(padF);
      // Perkusja: drewniany rimshot poza bitem w dubowym echu, shaker ze swingiem, rzadki daleki klaps w pogłosie.
      const rim = vol(sampler({ C3: "th-rim" }, 0.2), -18);
      rim.connect(B.side(B.lim)); rim.connect(B.delay);
      const shaker = vol(sampler({ C3: "dt-shaker-1", D3: "dt-shaker-2" }, 0.05), -22).connect(B.lim);
      const clap = vol(sampler({ C3: "hh-klask" }, 0.3), -20);
      clap.connect(B.rev); clap.connect(new Tone.Gain(0.3).connect(B.lim));
      const RIM = [[3, 0], [6, 0.2], [10, 0], [13, 0.35]]; // pozycja w szesnastkach, od jakiej gęstości gra
      const BASS = [[0, 0, 5], [6, 0, 2], [10, 4, 3], [14, 2, 2]]; // pozycja, stopień nad akordem, długość w szesnastkach
      const prog = [0, 5, 3, 6];
      let chordDeg = 0, beat = 0;
      const motif = new Motif(16, [0, 7], 0.4);
      return {
        mix: { Melodia: melody, "Głos": voice, "Tło": pad, Bas: bass, Stopa: kick, Perkusjonalia: rim, Shaker: shaker, Klaps: clap },
        nodes: [kF, kick, bSat, bass, mEcho, mEchoIn, melF, melody, vHp, vCh, f1, f2, f3g, f3, vib, voice, padHp, padCh, padF, pad, rim, shaker, clap, ...pumps.map(([g]) => g)],
        tun: [kick, bass, melody, voice, pad],
        step(t, s, bar) {
          const six = Tone.Time("16n").toSeconds(), at = s % 2 ? t + six * 0.12 : t; // lekki swing
          // Akord co 4 takty (ok. 8 s): z wiatru, a bez danych z kolejki; tło z septymą i noną, głos trzyma tercję i kwintę.
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            padF.frequency.rampTo(map(E.bright(), 0, 1, 700, 1800), 4);
            const notes = [...chordDegs(chordDeg, 4), chordDeg + 8].map((d) => E.n(d, -1));
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.02, 0.5);
            voice.releaseAll(t); voice.triggerAttack([E.n(chordDeg + 2, 0), E.n(chordDeg + 4, 0)], t + 0.3, 0.35 + E.busy() * 0.25);
            E.chord(notes, t);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Bas toczy się co takt tą samą frazą od podstawy akordu.
          const b = BASS.find(([p]) => p === s);
          if (b) bass.triggerAttackRelease(E.n(chordDeg + b[1], -2), b[2] * six * 0.9, at, 0.8 + Math.random() * 0.1);
          // Perkusja: rimshot poza bitem (gęściej przy gęstym wietrze), shaker ósemkami, przy gęstym szesnastkami; klaps raz na dwa takty.
          // Bz na południe zmienia tylko skalę (autor, 10.12.2026; wcześniej perkusja wtedy milkła).
          for (const [p, from] of RIM) if (p === s && E.busy() >= from) fire(rim, "C3", at, 0.45 + Math.random() * 0.25);
          if (s % 2 === 0 || E.busy() > 0.2) fire(shaker, s % 4 === 2 ? "C3" : "D3", at, (s % 2 ? 0.25 : 0.4) + Math.random() * 0.15);
          if (s === 12 && bar % 2 === 1) fire(clap, "C3", t, 0.5 + Math.random() * 0.2);
          // Melodia: każdy pomiar wiatru to ósemka, fraza na dwa takty, powtarza się, aż przyjdzie nowy pomiar; echo dopowiada resztę.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), md = motif.at(s);
          if (mel ? s % 2 === 0 && mel[i] != null : md != null) {
            melF.frequency.setValueAtTime(2200 + E.bright() * 2500, t);
            const n = E.n(mel ? mel[i] : md, 0);
            melody.triggerAttackRelease(n, "16n", t, mel ? 0.5 + Math.min(windChange(i) / 12, 1) * 0.35 : 0.6);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.4);
        },
        // Stopa na każdy błysk (1:1); bas, tło i głos lekko przysiadają.
        pulse(t) {
          kick.triggerAttackRelease(E.n(0, -3), "8n", t, beat++ % 4 === 0 ? 1 : 0.85 + Math.random() * 0.1);
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.3); }
        },
      };
    },
  },

  // Electro (autor, 29.12.2026). Nazwy warstw jak w nagraniu-przykładzie autora (autor: „są odpowiednio dobrane”); kompozycja
  // i brzmienia nasze (autor: „to ma być nasza stacja, nasz utwór w pro jakości”). Trzecia wersja (autor: „brzmi jak tani
  // syntezator… pad ten sam gdzie wszędzie… snare, hi-haty zachowawcze”), wg skilla nowa-stacja: perkusja to wierna emulacja
  // układów TR-808 (stopa z dużym spadkiem wysokości i klikiem, werbel z dwóch tonów i głośnego szumu „snappy”, hi-hat z sześciu
  // kwadratów jak w 808, otwarty dławiony zamkniętym, tomy w przejściach), bas i Blips projektowane warstwami (rozstrojone piły,
  // filtr z własną obwiednią, nasycenie), Lead na PWM w chorusie, Pad jak string machine (piły w dwóch oktawach przez ensemble,
  // filtr otwiera się przez 16 taktów). B2306+55 błyska 126,3 razy na minutę; każdy błysk to akcentowany Closed Hat.
  // Melodia z wiatru na Blips; Bass gra te same nuty nisko, gęstość wiatru wyznacza skoki o oktawę; Lead w drugiej połowie 16 taktów.
  electro: {
    label: "Electro", level: -8.5, /* pomiar 29.12.2026, wersja z próbkami syntezatorów: +2,3 od mediany przy −5, z Space Ladies i Buzzy Lead +1 przy −7,5 */ pulseRole: "Closed Hat", thin: true, scales: ["phrygian", "locrian"],
    how: (psr) => `Electro, the machine music of the early eighties, played on a recreated analogue drum machine and real vintage synthesizers recorded note by note. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is an accented hi-hat, while a booming kick breaks away from the straight four. Metallic ring-modulated blips play the melody written by the solar wind and bounce left and right, and a short Juno bass follows the same notes, jumping between octaves; denser solar wind makes it jump more. A dark pad slowly opens over sixteen bars, a lonely lead sings the melody in the second half, and toms roll into each new section.`,
    make(B) {
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      const out = (dest, rev = 0) => { const v = new Tone.Volume(0).connect(dest); if (rev) v.connect(new Tone.Gain(rev).connect(B.rev)); return v; };
      // Kick 808: sinus spada z czterokrotnej wysokości do ok. 55 Hz w 35 ms (wcześniej octaves 0,35 znaczyło start z 19 Hz w górę,
      // stąd miękkość), długi ogon, krótki klik szumu na atak, przester dla mocy.
      const kOut = out(B.lim);
      const kDrive = new Tone.Distortion({ distortion: 0.3, wet: 0.45, oversample: "2x" }).connect(kOut);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.035, octaves: 4, oscillator: { type: "sine" }, envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.05 } }), -3).connect(kDrive);
      const kClF = new Tone.Filter({ type: "bandpass", frequency: 2800, Q: 0.8 }).connect(kOut);
      const kClick = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.006, sustain: 0 } }), -10).connect(kClF);
      // Snare 808: dwa tony (ok. 185 i 330 Hz) z krótkim spadkiem wysokości i głośny szum „snappy” przez górnoprzepustowy,
      // lekko przesterowany, z pogłosem. Krótszy szum do rolek i ghostów.
      const sOut = out(B.lim, 0.3);
      const sG = new Tone.Gain(Tone.dbToGain(6)).connect(sOut); // proporcje z pomiaru (29.12.2026), głośność za przesterem
      const sDrive = new Tone.Distortion({ distortion: 0.2, wet: 0.35, oversample: "2x" }).connect(sG);
      const sT1 = vol(new Tone.MembraneSynth({ pitchDecay: 0.012, octaves: 1.6, envelope: { attack: 0.001, decay: 0.11, sustain: 0, release: 0.02 } }), -12).connect(sDrive);
      const sT2 = vol(new Tone.MembraneSynth({ pitchDecay: 0.01, octaves: 1.5, envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.02 } }), -17).connect(sDrive);
      const sHp = new Tone.Filter({ type: "highpass", frequency: 1500 }).connect(sDrive);
      const sLp = new Tone.Filter({ type: "lowpass", frequency: 10000 }).connect(sHp);
      const snappy = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 } }), -13).connect(sLp);
      const snShort = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.06, sustain: 0 } }), -16).connect(sLp);
      // Clap: trzy szybkie uderzenia szumu i ogon w paśmie ok. 1 kHz, w pogłosie.
      const cOut = out(B.lim, 0.4);
      const cBp = new Tone.Filter({ type: "bandpass", frequency: 1100, Q: 1.2 }).connect(cOut);
      const clapHit = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.009, sustain: 0 } }), 6.9).connect(cBp);
      const clapTail = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.17, sustain: 0 } }), 3.9).connect(cBp);
      // Hi-hat 808: sześć kwadratów o niewspółmiernych częstotliwościach (jak w układzie 808) przez pasmowy ok. 10 kHz
      // i górnoprzepustowy; osobne obwiednie dla Closed Hat (krótka) i Open Hat (długa, dławiona zamkniętym).
      const metal = new Tone.Gain(0.12);
      const hOscs = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => new Tone.Oscillator(f, "square").connect(metal).start());
      const mBp = new Tone.Filter({ type: "bandpass", frequency: 10000, Q: 0.9 });
      const mHp = new Tone.Filter({ type: "highpass", frequency: 7000 });
      metal.connect(mBp); mBp.connect(mHp);
      const hOut = out(B.lim), ohOut = out(B.lim, 0.15);
      const hG = new Tone.Gain(Tone.dbToGain(9.1)).connect(hOut), ohG = new Tone.Gain(Tone.dbToGain(6.9)).connect(ohOut); // z pomiaru
      const hEnv = new Tone.AmplitudeEnvelope({ attack: 0.0005, decay: 0.045, sustain: 0, release: 0.01 }).connect(hG);
      const ohEnv = new Tone.AmplitudeEnvelope({ attack: 0.0005, decay: 0.38, sustain: 0, release: 0.02 }).connect(ohG);
      mHp.connect(hEnv); mHp.connect(ohEnv);
      // Toms 808 w przejściach: trzy bębny strojone do tonacji, wysoki, średni, niski.
      const tOut = out(B.lim, 0.3);
      const toms = [0, 1, 2].map(() => vol(new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 1.8, envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.05 } }), -13).connect(tOut));
      // Instrumenty z nut to prawdziwe analogowe syntezatory nagrane nuta po nucie (modularsamples, CC0, opis w audio/README.md);
      // autor o syntezie z Tone.js: „brzmi jak tani syntezator, to ma być pro”.
      // Bass: Roland Juno 6 „Pulse Bass”, krótkie nuty, lekko nasycony dla małych głośników; cichy sinus pod spodem; przysiada pod stopą.
      const bOut = new Tone.Volume(0);
      bOut.connect(pumped(B.lim, 0.55));
      const bDrive = new Tone.Distortion({ distortion: 0.25, wet: 0.25, oversample: "2x" }).connect(bOut);
      const bass = vol(sampler({ C1: "el-bass-C1", "D#1": "el-bass-Ds1", "F#1": "el-bass-Fs1", A1: "el-bass-A1", C2: "el-bass-C2", "D#2": "el-bass-Ds2", "F#2": "el-bass-Fs2", A2: "el-bass-A2", C3: "el-bass-C3", "D#3": "el-bass-Ds3", "F#3": "el-bass-Fs3", A3: "el-bass-A3", C4: "el-bass-C4", "D#4": "el-bass-Ds4" }, 0.06), -6).connect(bDrive);
      const sub = vol(new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.003, decay: 0.15, sustain: 0.6, release: 0.04 } }), -18).connect(bOut);
      // Blips: Fender Chroma Polaris „Ring Sync” (modulacja kołowa i synchronizacja dają metaliczny, nieharmoniczny ton; autor:
      // „metallic blips bouncing left and right”), krótko, co nuta na drugą stronę, echo ósemka z kropką i pogłos.
      const pEcho = new Tone.PingPongDelay({ delayTime: "8n.", feedback: 0.35, wet: 1 }).connect(B.rev);
      const pEchoIn = new Tone.Volume(-9).connect(pEcho);
      const pPan = new Tone.Panner(0);
      pPan.connect(B.side(B.lim)); pPan.connect(new Tone.Gain(0.25).connect(B.side(B.rev))); pPan.connect(pEchoIn);
      const blip = vol(sampler({ A3: "el-blip-A3", C4: "el-blip-C4", "D#4": "el-blip-Ds4", "F#4": "el-blip-Fs4", A4: "el-blip-A4", C5: "el-blip-C5", "D#5": "el-blip-Ds5", "F#5": "el-blip-Fs5", A5: "el-blip-A5", C6: "el-blip-C6" }, 0.05), -10).connect(pPan);
      // Lead: Roland JX-8P „Buzzy Lead” (autor 29.12.2026: Sequential MAX brzmiał jak flet, „nie pasuje do elektro”); „lonely over the machine” (opis z przykładu): samotny, długi głos wysoko i daleko,
      // późne wibrato, dużo echa i pogłosu.
      const lOut = new Tone.Volume(0);
      lOut.connect(new Tone.Gain(0.7).connect(B.lim)); lOut.connect(new Tone.Gain(0.8).connect(B.rev)); lOut.connect(new Tone.Gain(0.55).connect(B.delay));
      const lVib = new Tone.Vibrato(5.5, 0).connect(lOut);
      const lead = vol(sampler({ A3: "el-lead-A3", C4: "el-lead-C4", "D#4": "el-lead-Ds4", "F#4": "el-lead-Fs4", A4: "el-lead-A4", C5: "el-lead-C5", "D#5": "el-lead-Ds5", "F#5": "el-lead-Fs5", A5: "el-lead-A5", C6: "el-lead-C6" }, 1.2), -22.0).connect(lVib);
      // Pad: Korg Z1 „Space Ladies”, syntetyczny chór (autor 29.12.2026: JX-8P „brzmi jak coś, co już mamy”; wcześniej: głos robota to
      // podstawa electro); bez dołu, filtr otwiera się przez 16 taktów; pompuje.
      const padHp = new Tone.Filter({ type: "highpass", frequency: 200 });
      padHp.connect(pumped(B.rev, 0.4)); padHp.connect(pumped(B.lim, 0.45));
      const padF = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -12 }).connect(padHp);
      const pad = vol(sampler({ A2: "el-pad-A2", C3: "el-pad-C3", "D#3": "el-pad-Ds3", "F#3": "el-pad-Fs3", A3: "el-pad-A3", C4: "el-pad-C4", "D#4": "el-pad-Ds4", "F#4": "el-pad-Fs4", A4: "el-pad-A4", C5: "el-pad-C5", "D#5": "el-pad-Ds5", "F#5": "el-pad-Fs5" }, 2), -31).connect(padF);
      // Nasza perkusja: dwa wzory stopy na zmianę co 2 takty, przy gęstym wietrze dodatkowe uderzenie; co 8 taktów przejście
      // na tomach, co 16 na końcu takt bez stopy i z rolką werbla.
      const KICKS = [[0, 6, 10], [0, 3, 8, 11]];
      const BASS = [[0, 1], [3, 1], [6, 2], [8, 1], [10, 1], [11, 1], [14, 2]]; // pozycja, długość w szesnastkach
      const OCT = [3, 11, 6, 14]; // które nuty basu skaczą o oktawę wyżej: dwie zawsze (autor: „jumping octaves”), dwie z gęstością
      const ACC = [[1, 0.35, 0.6, 0.4], [1, 0.4, 0.75, 0.3]]; // siła hi-hatów w ćwierćnucie, dwa wzory na zmianę
      const prog = [0, 1, 0, 6];
      let chordDeg = 0, kickN = 0, pan = 0.5, lastDeg = 0, ohAt = -1;
      const motif = new Motif(16, [0, 7], 0.4);
      const melAt = (i) => { const mel = windMelody(); return mel ? mel[i] : motif.at(i); };
      const closed = (t, v) => { if (t > ohAt + 0.01 && t < ohAt + 0.4) ohEnv.triggerRelease(t); hEnv.triggerAttackRelease(0.03, t, v); };
      return {
        // `src`: instrumenty do podsłuchu w Ścieżkach (sekwencer pod ?dev).
        mix: { Pad: pad, Kick: { output: kOut, src: [kick] }, Snare: { output: sOut, src: [snappy, snShort] }, Clap: { output: cOut, src: [clapTail] }, "Closed Hat": { output: hOut, src: [hEnv] }, Bass: { output: bOut, src: [bass] }, Blips: blip, "Open Hat": { output: ohOut, src: [ohEnv] }, Toms: { output: tOut, src: toms }, Lead: { output: lOut, src: [lead] } },
        nodes: [sG, hG, ohG, kOut, kDrive, kick, kClF, kClick, sOut, sDrive, sT1, sT2, sHp, sLp, snappy, snShort, cOut, cBp, clapHit, clapTail, metal, ...hOscs, mBp, mHp, hOut, ohOut, hEnv, ohEnv, tOut, ...toms, bOut, bDrive, bass, sub, pEcho, pEchoIn, pPan, blip, lOut, lVib, lead, padHp, padF, pad, ...pumps.map(([g]) => g)],
        tun: [kick, sub, ...toms], // próbki syntezatorów bez strojenia w centach (jak organy w Chorale)
        step(t, s, bar) {
          const six = Tone.Time("16n").toSeconds(), b16 = bar % 16, fill8 = bar % 8 === 7, last16 = b16 === 15, busy = E.busy();
          // Akord co 4 takty: z wiatru, a bez danych z kolejki; w dwóch oktawach.
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const degs = [...chordDegs(chordDeg, 4), chordDeg + 8];
            const notes = [...degs.map((d) => E.n(d, -1)), ...degs.slice(0, 3).map((d) => E.n(d, 0))];
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.02, 0.6);
            E.chord(notes, t);
          }
          // Filtr padu otwiera się przez 16 taktów (wyżej przy szybkim wietrze) i wraca na początku następnych.
          if (s === 0 && b16 === 0) {
            padF.frequency.cancelScheduledValues(t); padF.frequency.setValueAtTime(900, t);
            padF.frequency.linearRampToValueAtTime(1800 + E.bright() * 2200, t + Tone.Time("1m").toSeconds() * 15.5);
          }
          // Kick: nasze dwa wzory; w ostatniej ćwiartce przed nową szesnastką taktów cisza (rolka na werblu).
          const kp = KICKS[(bar >> 1) % 2].concat(busy > 0.3 && bar % 2 ? [13] : []);
          if (kp.includes(s) && !(last16 && s >= 12) && !(fill8 && s >= 10)) {
            const v = s === 0 ? 1 : 0.85 + Math.random() * 0.1;
            kick.triggerAttackRelease(E.n(4, -3), "8n", t, v); kClick.triggerAttackRelease(0.005, t, v);
            if (kickN++ % 2 === 0) Tone.Draw.schedule(() => vis.beat(), t);
            for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.25); }
          }
          // Snare i Clap na 2 i 4; ghosty przy gęstszym wietrze; rolka szesnastkami narastająca na końcu 16 taktów.
          const roll = last16 && s >= 12;
          if (s === 4 || s === 12) {
            const v = 0.85 + Math.random() * 0.15;
            sT1.triggerAttackRelease(E.n(4, -1), 0.08, t, v); sT2.triggerAttackRelease(E.n(4, 0), 0.06, t, v);
            snappy.triggerAttackRelease(0.12, t, v);
            [0, 0.011, 0.022].forEach((d, j) => clapHit.triggerAttackRelease(0.008, t + d, 0.9 - j * 0.15));
            clapTail.triggerAttackRelease(0.15, t + 0.03, 0.7 + Math.random() * 0.15);
          } else if (roll) {
            const v = 0.35 + (s - 12) * 0.18;
            sT1.triggerAttackRelease(E.n(4, -1), 0.06, t, v); snShort.triggerAttackRelease(0.05, t, v);
          } else if ((s === 7 || s === 15) && !fill8 && Math.random() < 0.15 + busy * 0.5) {
            snShort.triggerAttackRelease(0.04, t, 0.18 + Math.random() * 0.12);
          }
          // Toms: przejście co 8 taktów (wysoki, średni, niski), z akcentem stopy na końcu.
          if (fill8 && !last16 && (s === 10 || s === 12 || s === 14)) {
            const k = (s - 10) / 2;
            toms[k].triggerAttackRelease(E.n([7, 4, 0][k], -2), 0.2, t, 0.75 + Math.random() * 0.2);
          }
          // Closed Hat szesnastkami (ćwierćnuty gra błysk), siła z wzoru i losowa, swing; przy gęstym wietrze trzydziestodwójki.
          // Open Hat na „i” po 2 i 4, czasem dodatkowy; zamknięty go dławi jak w 808.
          const oh = s === 2 || s === 14 || (s === 6 && bar % 4 === 3); // w przerwach między klaśnięciami (pomiar przykładu: kroki 2 i 14)
          if (oh) { ohEnv.triggerAttack(t, 0.55 + Math.random() * 0.2); ohAt = t; }
          else if (s % 4) {
            const v = ACC[(bar >> 1) % 2][s % 4] * (0.8 + Math.random() * 0.35), sw = s % 2 ? six * 0.08 : 0;
            closed(t + sw, Math.min(v, 1));
            if ((s === 7 || s === 15) && Math.random() < busy * 0.6) closed(t + sw + six / 2, v * 0.6);
          }
          // Bass: nuty melodii z wiatru dwie oktawy niżej (ostatnia trzyma się do następnej), nasz rytm; gęstość wiatru
          // wyznacza, ile nut skacze o oktawę (1 p/cm³ żadna, 2 jedna, 3 dwie, 5 trzy, 10 i więcej cztery).
          const i = (bar % 2) * 8 + (s >> 1), d = melAt(i);
          if (d != null) lastDeg = d;
          const r = BASS.find(([p]) => p === s);
          if (r) {
            const jumps = 2 + clamp(Math.round(Math.log2(Math.max(cur.dens, 0.5))), 0, 2);
            const up = OCT.slice(0, jumps).includes(s) ? 1 : 0;
            // Krótkie nuty (autor: „short bass sequence, jumping octaves”); oktawę niżej, od D1 (autor: „bas niżej”; przy syntezie
            // na tej wysokości basu nie było słychać, próbka Juno ma dość alikwotów).
            const n = E.n(lastDeg, -3 + up), dur = r[1] * six * 0.6, v = 0.75 + Math.random() * 0.2;
            bass.triggerAttackRelease(n, dur, t, v); sub.triggerAttackRelease(E.n(lastDeg, -3), dur, t, v);
          }
          // Blips: melodia z wiatru, każdy pomiar to ósemka (fraza na dwa takty); co nuta na drugą stronę.
          if (s % 2 === 0 && d != null) {
            const n = E.n(d, 0);
            pan = pan > 0 ? -0.8 : 0.8; pPan.pan.setValueAtTime(pan, t);
            const mel = windMelody();
            const bv = mel ? 0.6 + Math.min(windChange(i) / 12, 1) * 0.3 : 0.6;
            blip.triggerAttackRelease(n, 0.07, t, bv);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          // Lead: w drugiej połowie każdych 16 taktów jedna długa nuta na takt (pierwsza nuta melodii z taktu), oktawę wyżej;
          // wibrato rozkwita dopiero pod koniec nuty.
          if (b16 >= 8 && s === 0) {
            const from = (bar % 2) * 8;
            const j = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => melAt(from + k) != null), note = j == null ? null : melAt(from + j);
            if (note != null) {
              lead.triggerAttackRelease(E.n(note, 1), six * 13, t + 0.002, 0.75);
              if (windMelody()) E.mel2(from + j, t, six * 13); // kreska pod tym krokiem w panelu danych (autor, 29.12.2026)
              lVib.depth.setValueAtTime(0, t); lVib.depth.linearRampToValueAtTime(0.09, t + six * 12);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.4);
        },
        // Błysk: akcentowany Closed Hat na ćwierćnucie.
        pulse(t) { closed(t, 0.95 + Math.random() * 0.05); },
      };
    },
  },

  // Kosmiczny dub (autor, 9.12.2026: „dub, ale pojechany, inny niż wszystko, nowoczesny, kosmiczny”; cechy stylu dub techno
  // i dubu, bez kopiowania utworów). B0820+02 błyska 69,4 razy na minutę, czyli w tempie dubu; każdy błysk to stopa (steppers).
  // Znak stacji (próba wspólnego „podpisu pulsara”, autor 9.12.2026): rozmyty impuls jak z radioteleskopu. Prawdziwy sygnał
  // przechodzi przez gaz między gwiazdami i wysokie częstotliwości docierają pierwsze, niskie później (dyspersja); opóźnienie
  // liczone z prawdziwej miary dyspersji pulsara (DM z ATNF): t(f) = 4,15 ms × DM × (1/f² − 1/f_wys²), f w GHz, pasmo
  // 1,4 → 0,4 GHz przeniesione na 2800 → 800 Hz. Dla B0820+02 (DM 23,73) impuls opada przez ok. 0,57 s. Cicho na każdy błysk,
  // co kilka taktów głośno rzucony w echo jak syrena w dubie.
  // Bas niesie melodię z wiatru (jak w starym Dubie), akordy dub techno na słabe części taktu giną w długim echu z taśmy,
  // werbel na trzy, hi-hat ze swingiem, tło jak szum nieba w radioteleskopie, rzadkie iskry w echu.
  spacedub: {
    label: "Dub", level: 1.5, /* z pomiaru 9.12.2026: przy 0 +2,1 od mediany, po miksie z pomiaru (bas −5,7 dB) przy −1 −1,4, w pełnym pomiarze przy 0,5 −0,9 */ pulseRole: "Stopa", thin: true, tempoFloor: 60, scales: ["dorian", "aeolian"],
    how: (psr) => `Cosmic dub. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a deep kick, and you also hear the flash itself the way a radio telescope receives it: a short falling sweep, because high frequencies cross the gas between the stars faster than low ones. Its length, ${fmt(psrSweep(psr) * 1000, 0)} ms, comes from how much gas lies between us and this pulsar. Every few bars it is thrown into the echo like a dub siren. A deep bass plays the melody written by the solar wind, chords on the off-beat dissolve in a long tape echo, and the hiss of the sky drifts around you. Denser solar wind brings more echo throws and more hi-hats.`,
    make(B) {
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Echo dubowe: ping-pong na ósemkę z kropką, potem ciemny filtr i lekkie falowanie jak z taśmy; wraca w pogłos i wprost.
      const eOut = new Tone.Volume(-2);
      eOut.connect(B.lim); eOut.connect(B.rev);
      const eWow = new Tone.Vibrato(0.35, 0.06).connect(eOut);
      const eF = new Tone.Filter({ type: "lowpass", frequency: 1600, rolloff: -12 }).connect(eWow);
      const eHp = new Tone.Filter({ type: "highpass", frequency: 180 }).connect(eF);
      const echo = new Tone.PingPongDelay({ delayTime: "8n.", feedback: 0.5, wet: 1 }).connect(eHp);
      const send = (g) => { const s = new Tone.Gain(g).connect(echo); return s; };
      // Stopa: głęboka i okrągła na każdy błysk; decay + release krótsze niż odstęp (0,865 s).
      const kF = new Tone.Filter({ type: "lowpass", frequency: 700 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 4.5, envelope: { attack: 0.002, decay: 0.55, sustain: 0, release: 0.08 } }), -4).connect(kF);
      // Bas: gra melodię z wiatru, okrągły, z krótkim otwarciem filtra, nasycony (słychać na małych głośnikach), przysiada pod stopą.
      const bSat = new Tone.Chebyshev({ order: 2, wet: 0.4 }).connect(pumped(B.lim, 0.6));
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "custom", partials: [1, 0.25, 0.08] }, filter: { type: "lowpass", Q: 1.2, rolloff: -24 }, envelope: { attack: 0.01, decay: 0.5, sustain: 0.75, release: 0.3 }, filterEnvelope: { attack: 0.005, decay: 0.25, sustain: 0.3, release: 0.3, baseFrequency: 100, octaves: 2 } }), -20).connect(bSat); // z pomiaru: przy −14 +4,7 nad stopą, cel ok. −1 (w dubie bas z przodu)
      // Akordy: krótki, gęsty akord dub techno (bez prymy, z septymą i noną) przez filtr, który otwiera się z wiatrem, i chorus;
      // trochę wprost (pompuje pod stopą), dużo w echo.
      const cCh = new Tone.Chorus(0.6, 3, 0.5).start();
      cCh.connect(pumped(B.lim, 0.45)); cCh.connect(send(0.9)); cCh.connect(new Tone.Gain(0.3).connect(B.rev));
      const cF = new Tone.Filter({ type: "lowpass", frequency: 900, Q: 2.5, rolloff: -24 }).connect(cCh);
      const cHp = new Tone.Filter({ type: "highpass", frequency: 160 }).connect(cF);
      const chords = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 18 }, envelope: { attack: 0.004, decay: 0.22, sustain: 0, release: 0.15 } }), -14.5).connect(cHp); // z pomiaru: przy −20 −14,6 względem stopy, cel −9
      // Werbel na trzy: krótki trzask z ciałem, w pogłosie; czasem rzucony w echo.
      const sThrow = new Tone.Gain(0).connect(echo);
      const sBus = new Tone.Volume(0);
      sBus.connect(B.lim); sBus.connect(B.rev); sBus.connect(sThrow);
      const snF = new Tone.Filter({ type: "bandpass", frequency: 1900, Q: 0.9 }).connect(sBus);
      const snare = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.001, decay: 0.16, sustain: 0 } }), -6).connect(snF); // z pomiaru: przy −10 werbel −9,8, cel −6
      const snBody = vol(new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.05 } }), -12).connect(sBus);
      // Hi-hat: szesnastki ze swingiem i losową siłą, część w echu.
      const hF = new Tone.Filter({ type: "highpass", frequency: 7000 });
      hF.connect(B.side(B.lim)); hF.connect(send(0.25));
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.035, sustain: 0 } }), -11).connect(hF); // z pomiaru: przy −26 −30,4, cel −15
      // Tło: szum nieba jak w radioteleskopie, przez wolno wędrujące pasmo, krąży w stereo.
      const nPan = new Tone.AutoPanner(0.04).start();
      nPan.connect(B.lim); nPan.connect(B.rev);
      // Autor (9.12.2026): szum w wysokich delikatnie zdjąć, niżej jest spoko; pasmo wędruje najwyżej do 1300 zamiast 2200 Hz
      // i góra jest jeszcze przycięta.
      const nLp = new Tone.Filter({ type: "lowpass", frequency: 1800, rolloff: -12 }).connect(nPan);
      const nF = new Tone.Filter({ type: "bandpass", frequency: 900, Q: 1.2 }).connect(nLp);
      const nLfo = new Tone.LFO({ frequency: 0.03, min: 350, max: 1300 }).connect(nF.frequency).start();
      const noise = vol(new Tone.Noise("pink"), -25) /* z pomiaru −21 (cel −16), potem −4 dB ze słuchu: autor (9.12.2026) „za głośno szum” */.connect(nF).start();
      // Impuls pulsara: czysty ton, którego wysokość opada jak sygnał po dyspersji; cicho wprost, przy rzucie głośno w echo.
      const iThrow = new Tone.Gain(0).connect(echo);
      const iOut = new Tone.Volume(-25); // z pomiaru: przy −18 −5,7 względem stopy, cel ok. −10; potem −3 dB ze słuchu (autor, 9.12.2026: „nie tak mocno z przodu”)
      iOut.connect(B.side(B.lim)); iOut.connect(new Tone.Gain(0.5).connect(B.rev)); iOut.connect(iThrow);
      const iEnv = new Tone.AmplitudeEnvelope({ attack: 0.003, decay: 0.5, sustain: 0, release: 0.05 }).connect(iOut);
      const iOsc = new Tone.Oscillator(2800, "sine").connect(iEnv).start();
      const dur = Math.min(psrSweep(psr), psr.P * 0.8);
      const curve = new Float32Array(48);
      { const K = 4.15e-3 * (psr.dm || 20), fh = 1.4, span = psrSweep(psr); for (let k = 0; k < 48; k++) curve[k] = 2000 / Math.sqrt(1 / (fh * fh) + (span * k / 47) / K); }
      const sweep = (t, v) => {
        iOsc.frequency.cancelScheduledValues(t);
        iOsc.frequency.setValueCurveAtTime(curve, t, dur);
        iEnv.decay = dur * 0.9;
        iEnv.triggerAttackRelease(dur * 0.5, t, v);
      };
      // Iskry: rzadkie, wysokie, szkliste kropki z nut akordu, całe w echu, w różnych miejscach stereo.
      const spPan = new Tone.Panner(0).connect(send(1));
      const spark = vol(new Tone.FMSynth({ harmonicity: 3.5, modulationIndex: 6, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.08 }, modulationEnvelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 } }), -14).connect(spPan); // z pomiaru: przy −24 −33,8 (rzadkie), cel ok. −24
      const prog = [0, 3, 5, 4];
      const line = new Motif(16, [-7, 0], 0.35);
      let chordDeg = 0, beat = 0, throwUntil = -1;
      // Rzut w echo (ruch dubowego realizatora): na chwilę mocniejsze echo i więcej w nie wysłane, potem powoli wraca.
      const throwEcho = (t, len) => {
        echo.feedback.cancelScheduledValues(t); echo.feedback.setValueAtTime(0.72, t); echo.feedback.linearRampToValueAtTime(0.5, t + len);
        sThrow.gain.setValueAtTime(0.9, t); sThrow.gain.setValueAtTime(0, t + len * 0.5);
      };
      return {
        mix: { "Bas (melodia)": bass, Akordy: chords, Stopa: kick, Werbel: { output: sBus }, "Hi-hat": hat, "Tło": noise, "Impuls pulsara": { output: iOut }, Iskry: spark },
        nodes: [eOut, eWow, eF, eHp, echo, kF, kick, bSat, bass, cCh, cF, cHp, chords, sThrow, sBus, snF, snare, snBody, hF, hat, nPan, nLp, nF, nLfo, noise, iThrow, iOut, iEnv, iOsc, spPan, spark, ...pumps.map(([g]) => g)],
        tun: [kick, bass, chords, spark],
        step(t, s, bar) {
          const six = Tone.Time("16n").toSeconds(), at = s % 2 ? t + six * 0.16 : t; // swing
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            E.chord([chordDeg + 2, chordDeg + 4, chordDeg + 6, chordDeg + 8].map((d) => E.n(d, -1)), t);
          }
          if (s === 0) {
            Tone.Draw.schedule(() => vis.beat(), t);
            cF.frequency.rampTo(map(E.bright(), 0, 1, 600, 1800), 2);
            eF.frequency.rampTo(map(E.bright(), 0, 1, 1100, 2600), 2);
          }
          // Akordy na dwa i cztery (skank), czasem dogranie przed jedynką.
          if (s === 4 || s === 12 || (s === 14 && chance(0.15 + E.busy() * 0.2))) {
            const notes = [chordDeg + 2, chordDeg + 4, chordDeg + 6, chordDeg + 8].map((d) => E.n(d, -1));
            chords.triggerAttackRelease(notes, "16n", at, (s === 14 ? 0.4 : 0.6) + Math.random() * 0.1);
          }
          // Bz na południe zmienia tylko skalę (autor, 10.12.2026; wcześniej perkusja wtedy milkła, a rzutów w echo było więcej).
          // Werbel na trzy (one drop nad stopą na każdym błysku).
          if (s === 8) { snare.triggerAttackRelease("16n", t, 0.75 + Math.random() * 0.1); snBody.triggerAttackRelease(E.n(4, -1), "32n", t, 0.6); }
          // Hi-hat: ósemki, przy gęstym wietrze szesnastki; losowa siła.
          if (s % 2 === 0 || E.busy() > 0.3) hat.triggerAttackRelease("32n", at, (s % 4 === 2 ? 0.55 : s % 2 ? 0.25 : 0.38) + Math.random() * 0.15);
          // Rzut w echo pod koniec taktu: częściej przy gęstym wietrze.
          if (s === 12 && bar >= throwUntil && chance(0.15 + E.busy() * 0.25)) { throwEcho(t, Tone.Time("1m").toSeconds()); throwUntil = bar + 2; }
          // Iskry: rzadko, na ósemkach, z nut akordu wysoko.
          if (s % 2 === 0 && chance(0.04 + E.busy() * 0.08)) {
            spPan.pan.setValueAtTime(Math.random() * 1.6 - 0.8, at);
            spark.triggerAttackRelease(E.n(chordDeg + [2, 4, 6, 8][Math.floor(Math.random() * 4)], 2), "32n", at, 0.4 + Math.random() * 0.3);
          }
          // Bas gra melodię z wiatru (ósemki, fraza na dwa takty); bez danych własna linia idąca za akordem.
          const mel = windMelody(), mi = (bar % 2) * 8 + (s >> 1), d = mel ? (s % 2 === 0 && mel[mi] != null ? mel[mi] - 7 : null) : line.at(s);
          if (d != null) {
            const bn = E.n(mel ? d : d + chordDeg, -1);
            bass.triggerAttackRelease(bn, six * 1.7, t, 0.85 + Math.random() * 0.1);
            E.note(bn, t); if (mel) E.mel(mi, t, bn);
          }
          if (s === 0 && bar % 4 === 3) line.mutate(0.5);
        },
        // Każdy błysk: stopa i rozmyty impuls pulsara; co cztery takty na jedynkę impuls rzucony głośno w echo.
        pulse(t) {
          const one = beat % 16 === 0;
          kick.triggerAttackRelease(E.n(0, -3), "8n", t, beat % 4 === 0 ? 1 : 0.85 + Math.random() * 0.1);
          sweep(t, one ? 0.9 : 0.4 + Math.random() * 0.1);
          if (one) { iThrow.gain.setValueAtTime(1.2, t); iThrow.gain.setValueAtTime(0, t + dur); }
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.35); }
          beat++;
        },
      };
    },
  },

  // B1133+16 (od 9.12.2026, pod ?dev): ambient na samych akordach, wzór z nagrania autora („endless withdrawal · trailing off”,
  // pomiar: 59% energii 100–250 Hz, prawie nic nad 1 kHz, ciąg czterech akordów po ok. 3 s, B♭sus4 → F#6 → D#m → B♭).
  // Pierwsza stacja, w której wiatr wyznacza całe akordy (pomysł autora „akordy z wiatru”, 3.11.2026): 16 minut wiatru to
  // 4 akordy po 4 minuty; średnia z 4 minut wybiera stopień (mały wiatr ciemno, duży jasno), wiatr rosnący w tych minutach
  // daje akord podwieszony (sus4, napięcie), opadający zwykły; akord na v gra durową tercję, żeby wracał do toniki jak w przykładzie.
  // Każdy akord to jeden takt (4 błyski, ok. 4,8 s). Brzmienie „slowed”: ciepłe piły nisko, przytłumione, z wolnym falowaniem
  // jak spowolniona taśma, w długim pogłosie. Melodia z wiatru bardzo cicho, wysoko, jak ślad nad akordami. Błysk to miękkie uderzenie.
  windchords: {
    label: "Ambient", level: 4.5, /* z pomiaru 9.12.2026: przy 2 −2,4 od mediany (po wyważeniu warstw) */ melShift: 4, pulseRole: "Stopa", tempoFloor: 40, scales: ["aeolian", "phrygian"],
    how: (psr) => `Only chords, and the solar wind writes all of them. The last 16 minutes of wind become four chords, one every four flashes: a slow wind picks dark chords, a fast one bright ones, and a rising wind leaves a chord hanging, unresolved. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a soft, muffled beat. The chords are dark, low and slowed down, struck again on every flash, and a cello plays the melody written by the solar wind, in the middle of the chords.`,
    make(B) {
      // Akordy: ciepłe piły i trójkąty nisko (D3–D4), ciemny filtr (jaśniej przy szybkim wietrze), wolne falowanie wysokości
      // jak spowolniona taśma, chorus; dużo pogłosu i trochę wprost, bez błota poniżej 120 Hz (dół gra bas).
      // Autor (9.12.2026, po odsłuchu): pady w przykładzie są niżej, a akordy powtarzają się, jakby ktoś uderzał kilka razy
      // albo było echo. Pady oktawę niżej (filtr od 70 Hz), akord uderzany na każdy błysk coraz ciszej i część w echu.
      const cHp = new Tone.Filter({ type: "highpass", frequency: 120, rolloff: -24 }); // autor (9.12.2026): „nieczysto, mocno buczy”: bez błota pod akordami
      cHp.connect(B.rev); cHp.connect(new Tone.Gain(0.55).connect(B.lim)); // bez echa: autor (9.12.2026) „echo za mocne, zostaw same uderzenia”
      const cCh = new Tone.Chorus(0.4, 3.5, 0.5).start().connect(cHp);
      const wow = new Tone.Vibrato({ frequency: 0.18, depth: 0.08 }).connect(cCh);
      const cF = new Tone.Filter({ type: "lowpass", frequency: 500, rolloff: -24, Q: 0.6 }).connect(wow); // ciemniej (autor, 9.12.2026: „mógłby być ciemniejszy”)
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, envelope: { attack: 0.06, decay: 1.2, sustain: 0.45, release: 2.2 } }), -19) /* 2 piły i krótsze wybrzmienie: mniej liczenia (autor słyszał trzaski) */ /* z pomiaru: przy −22,5 −2,3 (uderzany co błysk, od 150 Hz), cel +1 */.connect(cF);
      const warm = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fattriangle", count: 2, spread: 10 }, envelope: { attack: 1, decay: 1, sustain: 0.9, release: 4 } }), -29.5) /* z pomiaru: przy −25 +2,7 (po przeniesieniu wyżej), cel −2 */.connect(cF);
      // Melodia z wiatru na wiolonczeli ze środka skali (autor, 9.12.2026: z basem i wysoko „wszystko na raz brzmi źle”,
      // bez basu „prawie idealnie”, brakuje zmian ze Słońca w melodii). Próbki z Trip-hopu, wolne wejście, w pogłosie, w głosie z By.
      const mF = new Tone.Filter({ type: "lowpass", frequency: 1600 });
      mF.connect(B.side(B.rev)); mF.connect(B.side(new Tone.Gain(0.5).connect(B.lim)));
      const melody = vol(sampler({ D3: "th-wiolonczela-D3", F3: "th-wiolonczela-F3", A3: "th-wiolonczela-A3", C4: "th-wiolonczela-C4", E4: "th-wiolonczela-E4", G4: "th-wiolonczela-G4" }, 2), -22).connect(mF); // do pomiaru, cel ok. −6 względem stopy
      melody.attack = 0.35; melody.curve = "linear";
      // Stopa: miękkie, stłumione uderzenie na każdy błysk.
      const kF = new Tone.Filter({ type: "lowpass", frequency: 260 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.08, octaves: 1.5, envelope: { attack: 0.01, decay: 0.7, sustain: 0, release: 0.3 } }), -12).connect(kF);
      // Bez danych: kolejka jak w przykładzie autora (v → III → i → v).
      const fallback = [{ d: 4, sus: true }, { d: 2, sus: false }, { d: 0, sus: false }, { d: 4, sus: false }];
      // Akord z 4 minut wiatru: stopień ze średniej (windChord), sus4, gdy wiatr w tych minutach rośnie.
      const chordAt = (part) => {
        const w = windValues(), d = windChord(part);
        if (!w || d == null) return fallback[part];
        const seg = w.slice(1 + part * 4, 5 + part * 4);
        return { d, sus: seg[3] - seg[0] > 2 };
      };
      // Głosy: tercja (albo kwarta), kwinta, septyma i nona nad podstawą; na v durowa tercja (podniesiona o półton).
      const voicing = ({ d, sus }) => {
        const third = sus ? E.m(d + 3, -1) : E.m(d + 2, -1) + (d === 4 && !E.dark() ? (E.m(d + 2, -1) - E.m(d, -1) === 3 ? 1 : 0) : 0);
        return [E.m(d, -2), third - 12, E.m(d + 4, -2), E.m(d + 6, -1), E.m(d + 8, -1)].map(nn); // tercja i kwinta nisko, septyma i nona oktawę wyżej (autor: przy samych niskich buczało)
      };
      let beat = 0, held = null;
      const motif = new Motif(16, [4, 11], 0.25);
      return {
        mix: { Akordy: pad, "Tło": warm, Melodia: melody, Stopa: kick },
        nodes: [cHp, cCh, wow, cF, pad, warm, mF, melody, kF, kick, { releaseAll() { held = null; }, dispose() {} }], tun: [pad, warm, melody, kick],
        step(t, s, bar) {
          // Co takt nowy akord z wiatru; stary wybrzmiewa (długie wyjście) pod nowym, jak w przykładzie.
          if (s === 0) {
            const ch = chordAt(bar % 4), notes = voicing(ch), len = Tone.Time("1m").toSeconds();
            warm.releaseAll(t);
            held = notes.slice(1);
            warm.triggerAttack([notes[2], notes[3]].map((x) => Tone.Frequency(x).transpose(12).toNote()), t + 0.05, 0.5); // kwinta i septyma oktawę wyżej, bez podstawy (gra ją bas)
            cF.frequency.rampTo(380 + E.bright() * 320, 2, t);
            E.chord(notes, t);
            Tone.Draw.schedule(() => vis.beat(), t);
            if (bar % 4 === 3) motif.mutate(0.3);
          }
          // Akord uderzany na każdy błysk, coraz ciszej (1, 0,6, 0,45, 0,35), wybrzmienia nachodzą na siebie.
          if (s % 4 === 0 && held) {
            const q = Tone.Time("4n").toSeconds();
            pad.triggerAttackRelease(held, q * 0.85, t + 0.05, [0.55, 0.33, 0.25, 0.19][s >> 2] * (1 + E.busy() * 0.3));
          }
          // Melodia: jeden pomiar wiatru na błysk, fraza na 4 takty; wiolonczela trzyma nutę przez półtora błysku.
          if (s % 4 !== 0) return;
          const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? mel[i] : chance(0.4) ? motif.at(i) - 4 : null;
          if (d == null || !melody.loaded) return;
          const n = E.n(d, -1);
          melody.triggerAttackRelease(n, Tone.Time("4n").toSeconds() * 1.5, t, 0.45 + (mel ? Math.min(windChange(i) / 12, 1) * 0.3 : Math.random() * 0.2));
          E.note(n, t); if (mel) E.mel(i, t, n);
        },
        pulse(t) { kick.triggerAttackRelease(E.n(0, -3), 0.5, t, beat++ % 4 === 0 ? 0.8 : 0.5 + Math.random() * 0.15); },
      };
    },
  },

  // Kosmiczny ambient na B1946+35, od nowa 12.12.2026 (autor: poprzednie poprawki „zepsuły tę kompozycję”, zacząć od
  // pierwszej wersji z 11.12, ale bez syntezy, na samych próbkach). Szkielet pierwszej wersji: stopa na każdym błysku,
  // po niej wszystko przysiada; pady co 2 takty z wiatru; szum przestrzeni; bas trzyma podstawę akordu; melodia z wiatru.
  // Próbki z VCSL (CC0, opis w audio/README.md): wielki bęben, psałterium smyczkowe (wybór autora), kieliszki, didgeridoo,
  // dzwonki ręczne. Strój z pulsara (13.12.2026, autor: „weźmy jego częstotliwość i dajmy mu tonację”): obrót 1,394 Hz
  // podniesiony o 8 oktaw to 356,9 Hz, F +37,6 centów; próbki przestrojone o tyle (pole tune: "exact" w js/pulsars.js).
  // Wcześniejsze wersje (z syntezy, bas z melodią, smyczki, śpiewający szum, ocean drum) w historii gita.
  deepspace: {
    label: "Ambient", level: 1.5, /* 13.12.2026: przy 1 −0,4 od mediany; z kieliszkami: przy −0,5 −1,1 od mediany (przed ściszeniem kieliszków o 7 dB); po ściszeniu stopy i tła: przy −3 −2,3 od mediany; przy −2,5 i stopie −7 +1,8 od mediany; z nową stopą przy −2 +3,4 od mediany (stopa potem −5 dB); wcześniej z pomiaru 12.12.2026: przy −1 i głośniejszych warstwach +3,2 od mediany; po ściszeniu warstw do sprawdzenia */ pulseRole: "Stopa", thin: true, scales: ["phrygian", "locrian"], /* ciemniej (autor, 13.12.2026: „brzmi jak coś przyjaznego”): frygijska, przy Bz na południe lokrycka */
    how: (psr) => `Deep space ambient, played only by real instruments. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a low, soft boom of a big drum, and everything breathes in after it. A bowed psaltery, slowed down an octave, holds dark, shimmering chords that follow the solar wind, bowed wine glasses, two octaves down, hold a clear, dark tone underneath, and a didgeridoo hums the root of the chord. Hand chimes play the melody written by the solar wind. The whole track is tuned to the pulsar itself: its spin, raised eight octaves, is an F, 37 cents sharp.`,
    make(B) {
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Stopa: niska i miękka (autor, 12.12.2026: „wolę niską miękką niż bęben”; bęben ramowy odrzucony): wielki bęben
      // koncertowy grany cicho (ton ok. 42 Hz), przycięty do 0,65 s i ścięty filtrem do samego dołu; trzy próbki na zmianę.
      const kF = new Tone.Filter({ type: "lowpass", frequency: 160, rolloff: -24 }).connect(B.lim);
      const kick = vol(new Tone.Players({ a: "audio/ds-stopa-1.m4a", b: "audio/ds-stopa-2.m4a", c: "audio/ds-stopa-3.m4a" }), -17) /* −3 dB (autor, 13.12.2026: „ścisz bit”); −3 dB (autor, 13.12.2026: „stopa za głośno”); wcześniej: z pomiaru 13.12.2026: wielki bęben przy −2 o 5,2 dB głośniej od ramowego; przy −7 reszta dalej ok. 4 dB za cicho (kompresor ściskał stopę) */.connect(kF);
      // Pady: psałterium smyczkowe (metalowe struny grane smyczkiem), akord z septymą i noną, w wolnym chorusie i dużym
      // pogłosie, bez błota pod 150 Hz; przysiadają pod stopą. Oktawę niżej i ciemniej (autor, 12.12.2026: „akordy za
      // wysoko”, ciemny klimat w Ambiencie): psałterium gra naprawdę od A#4, więc niżej to wolniejsze odtwarzanie próbek.
      const padHp = new Tone.Filter({ type: "highpass", frequency: 150 });
      padHp.connect(pumped(B.rev, 0.3)); padHp.connect(pumped(new Tone.Gain(0.6).connect(B.lim), 0.3));
      const padCh = new Tone.Chorus(0.5, 3.5, 0.5).start().connect(padHp);
      const padF = new Tone.Filter({ type: "lowpass", frequency: 500, rolloff: -24 }).connect(padCh);
      const padLfo = new Tone.LFO({ frequency: 0.05, min: 380, max: 750 }).connect(padF.frequency).start();
      const pad = vol(sampler({ "A#4": "ds-psalt-As4", C5: "ds-psalt-C5", D5: "ds-psalt-D5", E5: "ds-psalt-E5", "F#5": "ds-psalt-Fs5", "G#5": "ds-psalt-Gs5", "A#5": "ds-psalt-As5", C6: "ds-psalt-C6", D6: "ds-psalt-D6", E6: "ds-psalt-E6", "F#6": "ds-psalt-Fs6" }, 3), -19.5) /* z pomiaru: przy −14 −0,7 względem stopy, cel −4 jak w pierwszej wersji; oktawę niżej +1 dB; −3 dB (autor, 13.12.2026: „akordy za głośno i za wysoko”) */.connect(padF);
      pad.attack = 0.6;
      // Tło: kieliszki grane smyczkiem (zamiast ocean drum; autor, 13.12.2026: „szum za głośny, robi się brudno”), dwie
      // oktawy niżej, podstawa i kwinta akordu: czysty, ciemny, lekko pulsujący ton. Ile go jest, wyznacza gęstość wiatru
      // (od −5 do +3 dB, nigdy nie znika). Przysiada pod stopą.
      const nF = new Tone.Filter({ type: "lowpass", frequency: 1400, rolloff: -24 });
      nF.connect(pumped(B.rev, 0.45)); nF.connect(pumped(new Tone.Gain(0.5).connect(B.lim), 0.45));
      const nLfo = new Tone.LFO({ frequency: 0.035, min: 700, max: 2000 }).connect(nF.frequency).start();
      const nDens = new Tone.Volume(0).connect(nF);
      const glass = vol(sampler({ "D#5": "ds-glass-Ds5", "F#5": "ds-glass-Fs5", "A#5": "ds-glass-As5", D6: "ds-glass-D6" }, 4), -29).connect(nDens); // z pomiaru: przy −22 −3,2 względem stopy, cel ok. −10 (cichsze tło)
      glass.attack = 1.5;
      // Bas: didgeridoo w pętli (niskie „mmmm”), trzyma podstawę akordu i płynnie na nią przechodzi (zmiana prędkości
      // odtwarzania, próbka gra C#2 +6 centów = 69,54 Hz); oktawa tak, żeby nuta była blisko próbki (A#1–A2). Czysty,
      // pod stopą przysiada lekko.
      const bSat = new Tone.Gain(1).connect(pumped(B.lim, 0.8)); // bez nasycenia i bez pogłosu (autor, 13.12.2026: „bas zagłusza i brudzi całość”)
      const bF = new Tone.Filter({ type: "lowpass", frequency: 220, rolloff: -24 }).connect(bSat);
      const didge = vol(new Tone.Player({ url: "audio/ds-didgeridoo.m4a", loop: true, fadeIn: 1.5 }), -19.5) /* −2 dB (autor, 13.12.2026: „bas bym jeszcze delikatniej ściągnął”); wcześniej: z pomiaru: przy −12 +1,5, cel −4; +2 dB (autor, 12.12.2026: „bas ok, można lekko głośniej”); +3 dB (autor, 13.12.2026: „bas za cicho”); −5 dB, bo z +3 zagłuszał */.connect(bF);
      const bassRate = (deg) => { let m = Tone.Frequency(E.n(deg, -3)).toMidi(); while (m > 45) m -= 12; while (m < 34) m += 12; return Tone.Frequency(m, "midi").toFrequency() * 2 ** (M.cents / 1200) / 69.54; }; // M.cents: strój z pulsara
      // Melodia: dzwonki ręczne, miękkie i okrągłe, w pogłosie i echu, w głosie z By.
      const mF = new Tone.Filter({ type: "lowpass", frequency: 2000 });
      mF.connect(B.side(B.rev)); mF.connect(B.side(new Tone.Gain(0.35).connect(B.lim))); mF.connect(new Tone.Gain(0.3).connect(B.delay));
      const melody = vol(sampler({ C4: "ds-chime-C4", D4: "ds-chime-D4", E4: "ds-chime-E4", "F#4": "ds-chime-Fs4", "G#4": "ds-chime-Gs4", "A#4": "ds-chime-As4", C5: "ds-chime-C5", D5: "ds-chime-D5", E5: "ds-chime-E5", "F#5": "ds-chime-Fs5", "G#5": "ds-chime-Gs5", A5: "ds-chime-A5", C6: "ds-chime-C6", D6: "ds-chime-D6", E6: "ds-chime-E6", "F#6": "ds-chime-Fs6", "G#6": "ds-chime-Gs6", "A#6": "ds-chime-As6", C7: "ds-chime-C7" }, 2.5), -29) /* z pomiaru: przy −16 +2,9, cel −12; +2 dB (autor, 13.12.2026: „melodia delikatnie za cicho”) */.connect(mF);
      const prog = [0, 5, 3, 6];
      let chordDeg = 0, beat = 0;
      const motif = new Motif(16, [0, 7], 0.35);
      return {
        mix: { Melodia: melody, Akordy: pad, "Tło": glass, Bas: didge, Stopa: kick },
        nodes: [kF, kick, padHp, padCh, padF, padLfo, pad, nF, nLfo, nDens, glass, bSat, bF, didge, mF, melody, ...pumps.map(([g]) => g)],
        tun: [],
        step(t, s, bar) {
          // Pętla basu rusza, gdy próbki są już wczytane, i grają bez przerwy (po Stop wstrzymuje się cały dźwięk).
          // Raz na całe granie (flaga, nie p.state: stan liczony „teraz” jeszcze nie widzi startu zaplanowanego na za chwilę).
          for (const p of [didge]) if (p.loaded && !p.__on) { p.start(t); p.__on = true; }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Akord co 2 takty (ok. 5,7 s): z wiatru, a bez danych z kolejki; pad z septymą i noną, bas na podstawie.
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = chordDegs(chordDeg, 3).map((d) => E.n(d, -1)); // bez septymy i nony: ciemniej, góra akordu niżej (autor, 13.12.2026)
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.03, 0.45 + E.busy() * 0.2);
            glass.releaseAll(t); glass.triggerAttack([E.n(chordDeg, -1), E.n(chordDeg + 4, -1)], t + 0.03, 0.6);
            didge.playbackRate = bassRate(chordDeg);
            const dk = clamp(Math.log(Math.max(cur.dens, 0.1) / 0.5) / Math.log(30), 0, 1);
            nDens.volume.rampTo(-5 + dk * 8, 6, t);
            E.chord(notes, t);
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.35);
          // Melodia: pomiar wiatru na ósemkę, fraza na dwa takty; dzwonek wybrzmiewa długo.
          if (s % 2) return;
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), d = mel ? mel[i] : chance(0.4) ? motif.at(s) : null;
          if (d == null) return;
          const n = E.n(d, -1); // oktawę niżej, dalej w pogłosie: ciemniej (autor, 13.12.2026)
          melody.triggerAttackRelease(n, 2.5, t, mel ? 0.45 + Math.min(windChange(i) / 12, 1) * 0.3 : 0.5);
          E.note(n, t); if (mel) E.mel(i, t, n);
        },
        // Każdy błysk to niskie, miękkie uderzenie; pady, tło i bas przysiadają i wracają przed następnym błyskiem.
        pulse(t) {
          const k = kick.player(beat % 4 === 0 ? "a" : beat % 2 ? "c" : "b"); beat++;
          // Po szybkim Stop i Play kontekst stoi i błysk wypada w tej samej chwili co poprzedni start tej próbki: Tone 14 rzuca
          // wtedy „Start time must be strictly greater…” (test dymny, 13.12.2026), więc start zawsze choć trochę później.
          if (k.loaded) { const tt = Math.max(t, (k.__t || 0) + 0.002); k.start(tt); k.__t = tt; }
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t + 0.005); g.gain.exponentialRampToValueAtTime(1, t + 0.55); }
        },
      };
    },
  },
  // Pulsujące akordy z nagrania autora (11.12.2026, ScreenRecording 18-58-49: „tło dość podobne, idzie nisko, a melodię grają
  // akordy grane jakby z echem”). Pomiar nagrania: ok. 80 na minutę, akordy równo ósemkami (160/min), bez wyraźnej stopy
  // i bez pompowania; 71% energii 100–250 Hz, nad 500 Hz 3%; es-moll, bas B♭, E♭, F#. Najpierw pod ?dev (B1541+09, 80,2/min).
  pulsechords: {
    label: "Ambient", level: -1, /* pełny pomiar 13.12.2026: przy −1,5 −0,6 od mediany; z pomiaru 11.12.2026: przy −1,5 +0,5 (przed melodią −5); przy −0,5 +1,0; przy 0 −0,3 od mediany; przy −3 −2,4, potem −2,7 (akordy +7), przy −1 −2,2; przy 1 (miękka melodia) +2,1, potem melodia −3,5 */ pulseRole: "Stopa", thin: true, scales: ["aeolian", "phrygian"],
    how: (psr) => `Pulsing chords in a deep space echo. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a soft, distant beat, and between the flashes soft chords pulse in sixteenth notes and spill into a stereo echo. The top note of each chord follows the melody written by the solar wind, and the chords themselves change with the wind. A low, warm hum holds the root, and a quiet wash of noise grows with the density of the wind.`,
    make(B) {
      // Stopa: miękka i daleka, cicho (w nagraniu bitu prawie nie czuć); decay + release krótsze niż odstęp błysków (0,748 s).
      const kF = new Tone.Filter({ type: "lowpass", frequency: 220 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.08, octaves: 2.2, envelope: { attack: 0.006, decay: 0.5, sustain: 0, release: 0.08 } }), -7).connect(kF); // −3 dB po pierwszym pomiarze: w nagraniu bitu prawie nie czuć
      // Melodia w akordach (autor, 11.12.2026: „akordy to nie to”, warstwa to „Melodia (akordy)”). Z pomiaru nagrania:
      // uderzenia co szesnastkę (0,19 s), miękkie, ok. 10 dB w dół do następnego, nigdy do zera (echo i pogłos trzymają
      // tło akordu); nad 400 Hz 5,5 dB mniej niż w 100–400 Hz. Filtr otwiera się lekko na początku; decay + release
      // krótsze niż odstęp szesnastek. Echo ósemka z kropką w stereo, chorus, pogłos.
      // Echo, które odpływa (autor, 11.12.2026: „brakuje przestrzeni”): ósemka z kropką na zmianę lewo i prawo, a każde
      // powtórzenie przechodzi przez filtr, więc jest coraz ciemniejsze (jak w dub techno), zamiast wracać tak samo jasne.
      // Czas z okresu pulsara (ćwierćnuta = błysk, 1:1).
      const eT = psr.P * 0.75, aEcho = new Tone.Gain(1);
      const dL = new Tone.Delay(eT, 2), dR = new Tone.Delay(eT, 2);
      const fL = new Tone.Filter({ type: "lowpass", frequency: 1300 }), fR = new Tone.Filter({ type: "lowpass", frequency: 1300 });
      const gL = new Tone.Gain(0.5), gR = new Tone.Gain(0.5), pL = new Tone.Panner(-0.85), pR = new Tone.Panner(0.85);
      aEcho.connect(dL); dL.connect(fL); fL.connect(pL); fL.connect(gL); gL.connect(dR); dR.connect(fR); fR.connect(pR); fR.connect(gR); gR.connect(dL);
      for (const p of [pL, pR]) { p.connect(B.rev); p.connect(new Tone.Gain(0.7).connect(B.lim)); }
      const aHp = new Tone.Filter({ type: "highpass", frequency: 110 });
      const aCh = new Tone.Chorus(0.5, 3, 0.5).start().connect(aHp);
      // Miękko (autor, 11.12.2026: „brzmi jak stukanie w drewno, ma być bardziej miękkie i przyciszone”): trójkąt zamiast
      // piły, stały ciemny filtr zamiast otwierania na każdym uderzeniu, wolniejsze wejście i dłuższe wybrzmienie (nuty się
      // zlewają), więcej w echu i pogłosie niż wprost.
      const aF = new Tone.Filter({ type: "lowpass", frequency: 850, rolloff: -24, Q: 0.5 }).connect(aCh);
      // Daleko: wprost tylko trochę, reszta w echu i pogłosie (autor: „więcej przestrzeni”).
      aHp.connect(new Tone.Gain(0.22).connect(B.lim)); aHp.connect(new Tone.Gain(0.8).connect(aEcho)); aHp.connect(new Tone.Gain(0.85).connect(B.rev));
      const chords = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "triangle" }, /* czysto: jeden głos (autor: przykład „czystszy”) */ envelope: { attack: 0.035, decay: 0.09, sustain: 0.3, release: 0.06 } }), -20.5).connect(aF); /* −5 dB po pomiarze z echem i pogłosem (+0,4 względem stopy), cel −5 jak w wersji, która się podobała */ // nuta (0,1 s + 0,06) krótsza niż szesnastka (0,187 s), bo Tone 14 rzuca „Start time must be strictly greater…”; z pomiaru: przy −2 (dłuższa nuta) +5,8 względem stopy, przy −12 −0,5, cel ok. −4 // z pomiaru: przy −26 −24,1 względem stopy, przy −6 −6,0, przy 1 −2,1, cel ok. +1 (akordy prowadzą, bit ledwo czuć)
      chords.maxPolyphony = 32;
      // Tło: organy piszczałkowe z próbek (VCSL, jak w Chorale) zamiast syntezy (autor, 11.12.2026: „jeżeli sample dadzą
      // lepszy efekt, nie chcę syntezy, brzmi sztuczniej”): podstawa, kwinta i oktawa nisko plus pedał, ciemny filtr,
      // szeroki chorus, prawie całe w pogłosie. Próbki mają 4 s, akord trwa 2 takty (6 s), więc organy wchodzą od nowa
      // co takt z miękkim wejściem i długim wybrzmieniem (szwów nie słychać).
      const tF = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -24 });
      const tCh = new Tone.Chorus(0.3, 5, 0.8).start(); // szerzej i więcej w pogłosie (autor, 11.12.2026: „w przykładzie więcej przestrzeni”)
      tF.connect(tCh); tCh.connect(B.rev); tCh.connect(new Tone.Gain(0.3).connect(B.lim));
      const pad = vol(sampler({ C3: "ch-organy-C3", "D#3": "ch-organy-Ds3", "F#3": "ch-organy-Fs3", A3: "ch-organy-A3", C4: "ch-organy-C4", "D#4": "ch-organy-Ds4", "F#4": "ch-organy-Fs4", A4: "ch-organy-A4" }, 3), -30).connect(tF); // z pomiaru: przy −26 −6,7 względem stopy; −4 dB (autor, 11.12.2026: „przez te tła robi się za gęsto”)
      pad.attack = 1.2; pad.curve = "linear";
      const pedal = vol(sampler({ C2: "ch-pedal-C2", "D#2": "ch-pedal-Ds2", "F#2": "ch-pedal-Fs2", A2: "ch-pedal-A2", C3: "ch-pedal-C3" }, 3), -22).connect(tF); // z pomiaru: przy −30 −19,2; +8 dB (autor: „niskie tło głośniej”)
      pedal.attack = 1.2; pedal.curve = "linear";
      // Szum: niski, jak w B1946+35; ile go jest, wyznacza gęstość wiatru (nigdy nie znika).
      const nF = new Tone.Filter({ type: "lowpass", frequency: 360, rolloff: -24 });
      nF.connect(B.rev); nF.connect(new Tone.Gain(0.4).connect(B.lim));
      const nHp = new Tone.Filter({ type: "highpass", frequency: 90 }).connect(nF);
      const nDens = new Tone.Volume(0).connect(nHp); // gęstość osobno (głośność warstwy zostaje dla wyciszania i pomiaru)
      const noise = vol(new Tone.Noise("brown"), -28).connect(nDens).start();
      // Bas: ciągłe mruczenie na podstawie akordu (jak w B1946+35), nasycone. Jak w przykładzie: oktawę wyżej (B♭2, E♭2, F#2,
      // 78–117 Hz; poniżej 60 Hz prawie nic) i szeroko w stereo (poniżej 120 Hz korelacja L/R 0,76), więc przez wolny chorus
      // i trochę w pogłos (autor, 11.12.2026: bas „trochę męczy, lekko głośny”, „więcej przestrzeni”).
      const bCh = new Tone.Chorus(0.25, 5, 0.5).start();
      bCh.connect(B.lim); bCh.connect(new Tone.Gain(0.2).connect(B.rev));
      const bSat = new Tone.Chebyshev({ order: 2, wet: 0.45 }).connect(bCh);
      const bF = new Tone.Filter({ type: "lowpass", frequency: 200, rolloff: -24, Q: 1.2 }).connect(bSat);
      const bLfo = new Tone.LFO({ frequency: 0.07, min: 140, max: 300 }).connect(bF.frequency).start();
      const bass = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatcustom", partials: [1, 0.55, 0.3, 0.2, 0.12], count: 2, spread: 9 }, envelope: { attack: 1.2, decay: 0.5, sustain: 1, release: 3 } }), -17).connect(bF); // przy −16 −4,0 względem stopy, przy −12 +0,6 (autor: „trochę męczy”); oktawę wyżej i −3 dB, cel ok. −3
      const prog = [0, 5, 3, 6];
      const ACC = [1, 0.6, 0.75, 0.6, 0.9, 0.6, 0.75, 0.65, 0.95, 0.6, 0.75, 0.6, 0.85, 0.6, 0.75, 0.7]; // siła szesnastek: falami
      let chordDeg = 0, beat = 0;
      const motif = new Motif(16, [2, 9], 0.35);
      return {
        mix: { Melodia: chords, "Tło": pad, "Tło niskie": pedal, Szum: noise, Bas: bass, Stopa: kick },
        nodes: [kF, kick, aEcho, dL, dR, fL, fR, gL, gR, pL, pR, aHp, aCh, aF, chords, tF, tCh, pad, pedal, nF, nHp, nDens, noise, bCh, bSat, bF, bLfo, bass],
        tun: [kick, chords, bass], // próbki organów bez strojenia w centach (jak w Chorale)
        step(t, s, bar) {
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Akord co 2 takty (ok. 6 s): z wiatru, a bez danych z kolejki; tło i bas trzymają podstawę.
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            // (organy grają co takt niżej, razem z pedałem)
            bass.releaseAll(t); bass.triggerAttack(E.n(chordDeg, -2), t + 0.03, 0.8);
            const k = clamp(Math.log(Math.max(cur.dens, 0.1) / 0.5) / Math.log(30), 0, 1);
            nDens.volume.rampTo(-5 + k * 8, 8, t);
            E.chord([E.n(chordDeg, -1), E.n(chordDeg + 2, -1), E.n(chordDeg + 4, -1)], t);
          }
          if (s === 0) {
            const bar1 = Tone.Time("1m").toSeconds();
            if (pad.loaded) pad.triggerAttackRelease([E.n(chordDeg, -1), E.n(chordDeg + 4, -1)], bar1 * 0.95, /* bez oktawy: mniej gęsto */ t + 0.03, 0.45);
            if (pedal.loaded) pedal.triggerAttackRelease(E.n(chordDeg, -2), bar1 * 0.95, t + 0.03, 0.5);
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.35);
          // Akord co szesnastkę: ciało nisko (tercja, kwinta, septyma), górna nuta to melodia z wiatru (krok i na ósemkę, fraza
          // na 2 takty, ta sama nuta w obu szesnastkach). Bez nuty melodii akord gra sam, ciszej. Rzadki wiatr: część
          // słabych szesnastek milknie.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), d = mel ? mel[i] : chance(0.5) ? motif.at(i) : null;
          if (s % 2 && E.busy() < 0.1 && s % 4 === 3) return;
          const body = [chordDeg + 2, chordDeg + 4].map((x) => E.n(x, -1)); // czysto: tercja i kwinta (w przykładzie słychać 1–2 dźwięki naraz)
          const v = ACC[s] * (0.55 + E.busy() * 0.3);
          if (d != null) {
            const top = E.n(d, 0);
            chords.triggerAttackRelease([...body, top], 0.1, t, v);
            if (s % 2 === 0) { E.note(top, t); if (mel) E.mel(i, t, top); }
          } else chords.triggerAttackRelease(body, 0.1, t, v * 0.75);
        },
        // Każdy błysk to miękkie, dalekie uderzenie.
        pulse(t) { kick.triggerAttackRelease(E.n(0, -3), 0.3, t, beat++ % 4 === 0 ? 0.8 : 0.6 + Math.random() * 0.1); },
      };
    },
  },
  void2: { label: "Ambient", level: 2.5, /* z pomiaru 8.12.2026: przy 1,5 −1,0 od mediany (wiolonczele −3), przy 2 −0,7 (Rhodes głośniej o 10 dB) */ melShift: 4, pulseRole: "Stopa", tempoFloor: 40, scales: ["aeolian", "phrygian"], how: (psr) => GENRES.void.how(psr).replace("A low drone holds", "Low cellos hold").replace("a quiet melody", "a quiet electric piano melody"), make(B) { return GENRES.void.make(B, true); } },
  void: {
    label: "Ambient", level: 1.5, /* z pomiaru 8.12.2026 (−1,0 od mediany przy level 0), plus cichszy sub */ melShift: 4, pulseRole: "Stopa", tempoFloor: 40, scales: ["aeolian", "phrygian"],
    how: (psr) => `Deep and dark, almost empty. A low drone holds one note with its octave and fifth the whole time and breathes in slow waves, with a sub bass you feel more than hear. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a soft, muffled beat. High above, a quiet melody written by the solar wind appears note by note and dissolves in a long reverb, and faint chords drift in and out.`,
    make(B, cello = false) { // cello: tło z wiolonczel z próbek (void2, autor 8.12.2026: „czy to nie brzmi jak Drone?”)
      // Dron: gruba piła na podstawie, kwincie i oktawie przez ciemny filtr, który wolno pływa (jaśniej przy szybkim wietrze),
      // wolny chorus; całość oddycha falą co ok. 10 s. W pogłosie i wprost.
      const breath = new Tone.Gain(0.8);
      breath.connect(B.lim); breath.connect(B.rev);
      const breathLfo = new Tone.LFO({ frequency: 0.1, min: 0.45, max: 1 }).connect(breath.gain).start();
      const dCh = new Tone.Chorus(0.3, 4, 0.5).start().connect(breath);
      const dF = new Tone.Filter({ type: "lowpass", frequency: 380, rolloff: -24, Q: 0.8 }).connect(dCh);
      const dLfo = new Tone.LFO({ frequency: 0.045, min: 260, max: 700 }).connect(dF.frequency).start();
      const drone = cello ? null : vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 16 }, envelope: { attack: 6, decay: 1, sustain: 1, release: 8 } }), -22).connect(dF);
      // Wiolonczele (próbki z Trip-hopu, ok. 6 s): podstawa, kwinta i oktawa, każdy głos wchodzi od nowa co takt (ok. 5 s)
      // z wolnym wejściem i długim wybrzmieniem, w innym miejscu taktu, więc szwów nie słychać; przez ten sam filtr i chorus.
      const vc = cello ? vol(sampler({ D3: "th-wiolonczela-D3", F3: "th-wiolonczela-F3", A3: "th-wiolonczela-A3", C4: "th-wiolonczela-C4", E4: "th-wiolonczela-E4", G4: "th-wiolonczela-G4" }, 3), -17).connect(dF) : null; // −17 zamiast −14: autor (8.12.2026) „wiolonczele są raczej za głośno” (ze słuchu); wcześniej −14 z pomiaru (autor: „całe tło jest cicho”, przy −24 było −2,7 względem stopy)
      if (vc) { vc.attack = 1.5; vc.curve = "linear"; }
      // Bas: sub (sinus) na podstawie, nasycony, żeby było go słychać na małych głośnikach; oddycha razem z dronem.
      const subSat = new Tone.Chebyshev({ order: 2, wet: 0.3 }).connect(breath);
      const sub = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: 5, decay: 1, sustain: 1, release: 8 } }), -27).connect(subSat); // z pomiaru: przy −14 był +5,4 nad stopą, przy −23 −0,3; cel −4 jak basy w B0329 (autor: „idealnie wyważony”)
      // Akordy: bardzo ciche, wolno wchodzące tło nad dronem (tercja, kwinta, septyma), bez dołu, w pogłosie.
      const cHp = new Tone.Filter({ type: "highpass", frequency: 220 });
      cHp.connect(B.rev); cHp.connect(new Tone.Gain(0.3).connect(B.lim));
      const cF = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -24 }).connect(cHp);
      const chords = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fattriangle", count: 3, spread: 22 }, envelope: { attack: 7, decay: 1, sustain: 0.8, release: 7 } }), -33).connect(cF); // przy −30 było −8,3 względem stopy, cel −11 jak tło w B0329
      // Melodia: miękki, czysty dźwięk wysoko, w długim pogłosie i trochę w echu, w głosie z By.
      const mF = new Tone.Filter({ type: "lowpass", frequency: 2200 });
      mF.connect(B.side(B.rev)); mF.connect(B.side(new Tone.Gain(0.35).connect(B.lim))); mF.connect(new Tone.Gain(0.4).connect(B.delay));
      // Z wiolonczelami (void2) melodię gra Rhodes (autor, 8.12.2026: melodia ma być miękka jak harfa w głównym Ambiencie,
      // a nie eksperymentalna): FM 1:1 z szybko gasnącym modulatorem (młoteczek), wolne tremolo w stereo, potem ten sam pogłos.
      const mTrem = cello ? new Tone.Tremolo({ frequency: 3.2, depth: 0.3, spread: 160 }).start().connect(mF) : null;
      const melody = cello
        ? vol(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 1, modulationIndex: 2.6, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.004, decay: 3, sustain: 0.2, release: 2.5 }, modulationEnvelope: { attack: 0.002, decay: 0.45, sustain: 0.1, release: 0.6 } }), -14).connect(mTrem) // z pomiaru: przy −24 było −25,8 względem stopy, cel ok. −15 jak harfa w B0329
        : vol(new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: 0.25, decay: 2, sustain: 0.25, release: 3 } }), -28).connect(mF); // autor (8.12.2026): melodia ma być w tle, a niskie tło ma ją nieść; przy −22 było −9,2, cel ok. −15 jak harfa w B0329
      // Stopa: miękkie, stłumione uderzenie na każdy błysk (jak w taśmowym Ambiencie).
      const kF = new Tone.Filter({ type: "lowpass", frequency: 300 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.07, octaves: 1.6, envelope: { attack: 0.01, decay: 0.8, sustain: 0, release: 0.3 } }), -10).connect(kF);
      const prog = [0, 5, 3, 0];
      let chordDeg = 0, beat = 0, held = null;
      const motif = new Motif(16, [4, 11], 0.3);
      return {
        mix: { Melodia: melody, Akordy: chords, "Tło": cello ? vc : drone, Bas: sub, Stopa: kick },
        // Po Stop odtwarzacz woła releaseAll na węzłach: wtedy dron i sub gasną, a po Play mają wejść od nowa.
        nodes: [breath, breathLfo, dCh, dF, dLfo, cello ? vc : drone, subSat, sub, cHp, cF, chords, mF, ...(mTrem ? [mTrem] : []), melody, kF, kick, { releaseAll() { held = null; }, dispose() {} }], tun: [...(cello ? [] : [drone]), sub, chords, melody, kick],
        step(t, s, bar) {
          // Dron trzyma podstawę przez cały czas; nowy dźwięk tylko, gdy zmieni się tonacja (nastrój albo nowy pulsar).
          if (s === 0) {
            const root = E.n(0, -2);
            if (!cello && held !== root) {
              if (held) { drone.releaseAll(t); sub.releaseAll(t); }
              drone.triggerAttack([root, E.n(4, -2), E.n(0, -1)], t + 0.05, 0.6);
              sub.triggerAttack(E.n(0, -3), t + 0.05, 0.8);
              held = root;
            }
            if (cello && held !== root) { if (held) sub.releaseAll(t); sub.triggerAttack(E.n(0, -3), t + 0.05, 0.8); held = root; }
            const bar1 = Tone.Time("1m").toSeconds();
            if (cello && vc.loaded) vc.triggerAttackRelease(root, bar1 * 0.8, t + 0.05, 0.6);
            dLfo.min = 220 + E.bright() * 150; dLfo.max = 600 + E.bright() * 400;
            Tone.Draw.schedule(() => vis.beat(), t);
          }
          // Akordy nad dronem co 4 takty (ok. 21 s): z wiatru, a bez danych z kolejki.
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = [chordDeg + 2, chordDeg + 4, chordDeg + 6].map((d) => E.n(d, 0));
            chords.releaseAll(t); chords.triggerAttack(notes, t + 0.1, 0.35 + E.busy() * 0.25);
            E.chord(notes, t);
          }
          if (cello && vc.loaded && s === 5) vc.triggerAttackRelease(E.n(4, -2), Tone.Time("1m").toSeconds() * 0.8, t, 0.45);
          if (cello && vc.loaded && s === 10) vc.triggerAttackRelease(E.n(0, -1), Tone.Time("1m").toSeconds() * 0.8, t, 0.35);
          if (s === 0 && bar % 4 === 3) motif.mutate(0.3);
          // Melodia: jeden pomiar wiatru na ćwierćnutę, fraza na 4 takty; nuta wybrzmiewa długo w pogłosie.
          if (s % 4 !== 0) return;
          const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? (mel[i] != null ? 4 + mel[i] : null) : chance(0.5) ? motif.at(i) : null;
          if (d == null) return;
          const n = E.n(d, 0), q = Tone.Time("4n").toSeconds();
          melody.triggerAttackRelease(n, q * 1.5, t, 0.35 + (mel ? Math.min(windChange(i) / 12, 1) * 0.3 : Math.random() * 0.2));
          E.note(n, t); if (mel) E.mel(i, t, n);
        },
        // Każdy błysk to miękkie uderzenie, mocniej na raz.
        pulse(t) { kick.triggerAttackRelease(E.n(0, -3), 0.5, t, beat++ % 4 === 0 ? 0.85 : 0.55 + Math.random() * 0.15); },
      };
    },
  },

  tape: {
    label: "Ambient", level: 3.5, /* z pomiaru 8.12.2026 */ melShift: 4, pulseRole: "Stopa", tempoFloor: 40, scales: ["mixo", "dorian"],
    how: (psr) => `Warm and a little worn, like an old tape. Every flash of the pulsar, ${fmt(60 / psr.P, 1)} a minute, is a soft, muffled beat. Detuned chords swell up like a tape played backwards and break off, a warm bass glides between notes underneath, a clean electric guitar swells in slowly with the melody written by the solar wind, and a quiet tape hiss stays in the background.`,
    make(B) {
      const fire = (node, note, dur, t, v) => { if (node.loaded) node.triggerAttackRelease(note, dur, t, v); };
      // Tło: taśma. Piły przez ciemny filtr (jaśniej przy szybkim wietrze), wow, chorus, bez dołu; w pogłosie i trochę wprost.
      const padHp = new Tone.Filter({ type: "highpass", frequency: 150 });
      padHp.connect(B.rev); const padDry = new Tone.Gain(0.35).connect(B.lim); padHp.connect(padDry);
      const padCh = new Tone.Chorus(0.5, 3.5, 0.5).start().connect(padHp);
      // Autor (8.12.2026): bas i tło brzmiały jak w B0329. Teraz tło to taśma puszczona wstecz: akord narasta przez prawie
      // dwa takty i urywa się (zostaje pogłos), a wow jest mocniejsze, jak rozciągnięta taśma.
      const wow = new Tone.Vibrato({ frequency: 0.27, depth: 0.2 }).connect(padCh);
      const pf = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -24 }).connect(wow);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 18 }, envelope: { attack: 8, decay: 0.1, sustain: 1, release: 0.12, attackCurve: "exponential" } }), -32).connect(pf);
      // Bas: nie stoi pod akordem jak w B0329, tylko płynie: ciepły trójkąt z długim poślizgiem między podstawą a kwintą,
      // z lekkim drżeniem jak na taśmie; nasycony, żeby był słyszalny na małych głośnikach.
      const bSat = new Tone.Chebyshev({ order: 2, wet: 0.35 }).connect(B.lim);
      // Autor (8.12.2026): „bas wyje, jest nieznośny”: bez drżenia i z krótkim poślizgiem (0,6 → 0,08 s), 3 dB ciszej.
      const bWow = new Tone.Gain(1).connect(bSat);
      const bass = vol(new Tone.MonoSynth({ portamento: 0.08, oscillator: { type: "triangle" }, filter: { type: "lowpass", frequency: 260, rolloff: -24 }, envelope: { attack: 0.4, decay: 0.5, sustain: 0.9, release: 1.5 }, filterEnvelope: { baseFrequency: 260, octaves: 0 } }), -25).connect(bWow);
      // Melodia: gitara z wolnym wejściem (jak pedał głośności), chorus, echo ping-pong w tempie, pogłos.
      const gEcho = new Tone.PingPongDelay({ delayTime: "8n.", feedback: 0.4, wet: 1 }).connect(B.rev);
      const gEchoIn = new Tone.Volume(-8).connect(gEcho);
      const gCh = new Tone.Chorus(0.8, 2.5, 0.35).start();
      gCh.connect(B.side(B.lim)); gCh.connect(B.rev); gCh.connect(gEchoIn);
      const gtr = vol(sampler({ E3: "gt-gitara-E3", G3: "gt-gitara-G3", B3: "gt-gitara-B3", "C#4": "gt-gitara-Cs4", E4: "gt-gitara-E4", G4: "gt-gitara-G4", B4: "gt-gitara-B4", C5: "gt-gitara-C5", D5: "gt-gitara-D5", F5: "gt-gitara-F5", "G#5": "gt-gitara-Gs5", "A#5": "gt-gitara-As5" }, 2.5), -26).connect(gCh);
      gtr.attack = 0.35; gtr.curve = "exponential";
      // Stopa: miękkie, stłumione uderzenie na każdy błysk.
      const kF = new Tone.Filter({ type: "lowpass", frequency: 320 }).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 1.6, envelope: { attack: 0.01, decay: 0.7, sustain: 0, release: 0.3 } }), -10).connect(kF);
      // Szum taśmy: bardzo cichy, wolno krąży w stereo.
      const hissOut = new Tone.Volume(-41).connect(B.lim); // z pomiaru: przy −44 był −38 dB względem stopy, niesłyszalny; przy −34 autor (8.12.2026): „szumu jest za dużo”
      const hissPan = new Tone.AutoPanner(0.03).start().connect(hissOut);
      const hissF = new Tone.Filter({ type: "bandpass", frequency: 4200, Q: 0.5 }).connect(hissPan);
      const hiss = new Tone.Noise("pink").connect(hissF).start();
      const prog = [0, 5, 3, 4];
      let chordDeg = 0, beat = 0;
      const motif = new Motif(16, [4, 11], 0.4);
      return {
        mix: { Melodia: gtr, "Tło": pad, Bas: bass, Stopa: kick, Szum: { output: hissOut } },
        nodes: [padHp, padDry, padCh, wow, pf, pad, bSat, bWow, bass, gEcho, gEchoIn, gCh, gtr, kF, kick, hissOut, hissPan, hissF, hiss], tun: [pad, bass, kick],
        step(t, s, bar) {
          // Akord co 2 takty (ok. 10 s): z wiatru, a bez danych z kolejki; z septymą i noną.
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            pf.frequency.rampTo(map(E.bright(), 0, 1, 600, 1800), 3);
            const notes = [...chordDegs(chordDeg, 4), chordDeg + 8].map((d) => E.n(d, -1));
            const len2 = Tone.Time("1m").toSeconds() * 2;
            pad.set({ envelope: { attack: len2 * 0.85 } });
            pad.triggerAttackRelease(notes, len2 * 0.9, t + 0.05, 0.5); // narasta i urywa się przed następnym akordem
            bass.triggerAttack(E.n(chordDeg, -2), t, 0.75);
            E.chord(notes, t);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Bas płynie: w połowie każdego taktu do kwinty, na początku drugiego taktu oktawę wyżej, potem wraca.
          if (s === 8) bass.setNote(E.n(chordDeg + 4, -2), t);
          if (s === 0 && bar % 2 === 1) bass.setNote(E.n(chordDeg + 7, -2), t);
          if (s === 0 && bar % 4 === 3) motif.mutate(0.4);
          // Melodia: każdy pomiar wiatru to ósemka, fraza na dwa takty; nuta trzyma do następnej, przed pauzą dłużej.
          if (s % 2 !== 0) return;
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), d = mel ? (mel[i] != null ? 4 + mel[i] : null) : chance(0.6) ? motif.at(s) : null;
          if (d == null) return;
          const next = mel ? mel[(i + 1) % 16] : null, six = Tone.Time("16n").toSeconds();
          const n = E.n(d, 0);
          fire(gtr, n, six * (next == null ? 5 : 2.5), t + Math.random() * 0.015, 0.45 + (mel ? Math.min(windChange(i) / 12, 1) * 0.35 : Math.random() * 0.3));
          E.note(n, t); if (mel) E.mel(i, t, n);
        },
        // Każdy błysk to miękkie uderzenie, mocniej na raz.
        pulse(t) { kick.triggerAttackRelease(E.n(0, -3), 0.5, t, beat++ % 4 === 0 ? 0.9 : 0.6 + Math.random() * 0.15); },
      };
    },
  },

  // B0626+24 (od 3.12.2026, wcześniej Geminga z dzieleniem przez 2): 125,9 błysku na minutę, każdy błysk to stopa.
  techno: {
    label: "Minimal techno", level: -3, pulseRole: "Stopa", thin: true, scales: ["dorian", "phrygian"],
    // Każdy pulsar ma mieć inne instrumenty. Deep: krótkie akordy z prostokątów jako akcent, tło, melodia brzmieniem akordów.
    // Techno: tło z długich, płynących akordów, melodia na organach, szepty.
    make(B, deep = false) {
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.045, octaves: 6, envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 } }), -6).connect(B.lim);
      const hf = new Tone.Filter(8000, "highpass").connect(B.lim);
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.04, sustain: 0 } }), -24).connect(hf);
      const ohat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.18, sustain: 0 } }), -22).connect(hf);
      const cf = new Tone.Filter({ frequency: 1600, type: "bandpass", Q: 1.2 }).connect(B.rev);
      const clap = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.12, sustain: 0 } }), -14.5).connect(cf);
      // Bas: głęboki sinus (sub) plus cichy, filtrowany piłokształtny na wierzchu, żeby był słyszalny na małych głośnikach.
      const subSat = new Tone.Chebyshev(3).connect(B.lim);
      subSat.wet.value = 0.15;
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, filter: { type: "lowpass", rolloff: -24, Q: 0.5 }, envelope: { attack: 0.006, decay: 0.3, sustain: 0.55, release: 0.18 }, filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 1, release: 0.2, baseFrequency: 220, octaves: 0.5 } }), -12).connect(subSat);
      const stab = deep ? vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsquare", count: 2, spread: 15 }, envelope: { attack: 0.003, decay: 0.12, sustain: 0, release: 0.15 } }), -10).connect(B.delay) : null; // Akordy: −2 → −10 dB (autor, 3.12.2026: dwa razy „za głośno” wobec melodii)
      const melF = deep ? null : new Tone.Filter(3500, "lowpass").connect(B.delay);
      const melody = deep
        ? vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsquare", count: 2, spread: 15 }, envelope: { attack: 0.003, decay: 0.12, sustain: 0, release: 0.15 } }), -14).connect(B.side(B.delay))
        : vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "custom", partials: [1, 0.7, 0.5, 0.25, 0.15, 0.1] }, envelope: { attack: 0.004, decay: 0.18, sustain: 0.15, release: 0.1 } }), -19).connect(B.side(melF)); // organy
      // Szepty: szum przez wąski filtr, który w każdej sylabie stoi gdzie indziej. Imitacja, nie głos.
      const whF = deep ? null : new Tone.Filter({ type: "bandpass", frequency: 2600, Q: 2.5 }).connect(B.delay);
      const whisper = deep ? null : vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.012, decay: 0.09, sustain: 0 } }), -6).connect(whF);
      // Tło: gruba piła z wolno ruchomym filtrem, przyciszana stopą, żeby pompowała. Ma stałą głośność i pasmo, na które ucho jest czułe, więc musi być dużo ciszej, niż wskazują szczyty.
      const pump = new Tone.Gain(1).connect(B.rev), pump2 = new Tone.Gain(1).connect(B.lim);
      const plF = new Tone.Filter({ type: "lowpass", frequency: 800, Q: deep ? 2 : 3, rolloff: -24 });
      plF.connect(pump); plF.connect(pump2);
      const plLfo = new Tone.LFO(deep ? { frequency: "16m", min: 350, max: 2200 } : { frequency: "8m", min: 300, max: 2400 }).connect(plF.frequency).start();
      const plama = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: deep ? 32 : 20 }, envelope: { attack: deep ? 0.6 : 1.2, decay: 0.5, sustain: 0.8, release: deep ? 1.5 : 3 } }), deep ? -42 : -43).connect(plF);
      const plProg = [0, 0, 5, 3];
      let inBreakdown = false, chordDeg = 0, whKey = null, whBars = 0;
      const melLo = deep ? 4 : 0, melHi = deep ? 12 : 7;
      const leadMotif = new Motif(16, [melLo, melHi], 0.4);
      const bassLine = new Motif(4, [0, 4], 0.8);
      let stabR = rhythm(16, 0.18, [3]);
      return {
        mix: { Melodia: melody, ...(deep ? { Akordy: stab } : {}), "Tło": plama, Bas: bass, Stopa: kick, Klaps: clap, "Hi-hat": hat, "Otwarty hi-hat": ohat, ...(deep ? {} : { Szepty: whisper }) },
        nodes: [kick, hf, hat, ohat, cf, clap, subSat, bass, stab, melody, melF, whF, whisper, pump, pump2, plF, plLfo, plama].filter(Boolean), tun: [bass, stab, melody, kick, plama].filter(Boolean),
        step(t, s, bar) {
          const phrase = bar % 16;
          const breakdown = phrase >= 14; // dwa takty oddechu przed nową frazą
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? plProg[part];
            plama.releaseAll(t); plama.triggerAttack(chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), t + 0.02, 0.7);
          }
          inBreakdown = breakdown;
          if (!breakdown && s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          if (s % 2 === 0) hat.triggerAttackRelease("32n", t, 0.6 + Math.random() * 0.3); // hi-hat na ósemkach (do 3.12.2026 z błysków Gemingi)
          if (s % 4 === 2) ohat.triggerAttackRelease("16n", t, 0.6);
          if (!breakdown && (s === 4 || s === 12)) clap.triggerAttackRelease("16n", t, 0.8);
          const d = bassLine.at(s);
          if (!breakdown && d != null && s % 4 !== 0) bass.triggerAttackRelease(E.n(d + chordDeg, -3), "16n", t, 0.9);
          if (deep && stabR[s]) {
            const notes = chordDegs(chordDeg, 4).map((x) => E.n(x, -1));
            stab.triggerAttackRelease(notes, "16n", t, 0.5); E.note(notes[3], t);
          }
          // Każdy pomiar wiatru to ósemka, fraza trwa dwa takty. Bez danych gra motyw.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), gust = windChange(i), md = leadMotif.at(s);
          // Stała liczba nut na miejscach największych zmian wiatru, więc fraza powtarza się także w spokojny dzień.
          if (mel ? s % 2 === 0 && mel[i] != null : md != null) {
            const n = E.n(mel ? melLo + mel[i] : md, deep ? 0 : -1), v = mel ? 0.5 + Math.min(gust / 12, 1) * 0.4 : 0.7;
            if (!deep) melF.frequency.setValueAtTime(3500 * (0.6 + E.bright() * 0.8), t);
            melody.triggerAttackRelease(n, deep ? "16n" : 0.12, t, v);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          // Szepty przy większej zmianie wiatru: nowy pomiar z różnicą od 5 km/s daje 4 takty szeptów. Gęstość dokłada sylaby.
          if (!deep && s === 0) {
            const w = windValues(), key = w && w[15] + "/" + w[16];
            if (whBars > 0) whBars--;
            if (w && key !== whKey) { whKey = key; if (Math.abs(w[16] - w[15]) >= 5) whBars = 4; }
          }
          if (whBars > 0 && ([8, 11, 14].includes(s) || (E.busy() > 0.3 && (s === 10 || s === 13)))) {
            whF.frequency.setValueAtTime(1800 + windDegrees(0, 100)[i] * 26, t);
            whisper.triggerAttackRelease("16n", t, 0.6 + Math.random() * 0.3);
          }
          if (s === 0 && bar % 4 === 0) { bassLine.mutate(0.5); E.chord(chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), t); }
          if (s === 0 && phrase === 0) stabR = rhythm(16, 0.1 + E.busy() * 0.25, [3]);
        },
        // Stopa na każdy błysk pulsara (1:1, autor 3.12.2026), poza dwoma taktami oddechu.
        pulse(t) {
          if (!inBreakdown) {
            kick.triggerAttackRelease(E.n(0, -3), "8n", t, 1);
            for (const g of [pump, pump2]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(deep ? 0.25 : 0.6, t); g.gain.linearRampToValueAtTime(1, t + 0.3); }
          }
        },
      };
    },
  },

  // B0727−18 (od 3.12.2026, wcześniej B0950+08 z dzieleniem przez 2): 117,6 BPM. To samo co techno, ale niesie je akord.
  deep: {
    label: "Deep", level: -2.5, melShift: 4, pulseRole: "Stopa", thin: true, scales: ["dorian", "phrygian"],
    make(B) { return GENRES.techno.make(B, true); },
  },

  // Deep, wersja ciepła (autor, 7.12.2026: „chcę zobaczyć tę zmianę, może będzie lepsza”): na B0727 tylko pod ?dev (devGenre
  // w js/pulsars.js), bez ?dev gra stary Deep, więc da się porównać w dwóch kartach. Kierunek z przykładu autora (Zven – Laguna,
  // nagranie z 6.12.2026; cechy, bez kopiowania): ok. 120 BPM, prawie cała energia poniżej 150 Hz (okrągła stopa i sub),
  // nad tym ciepłe, zgodne akordy w molu (septymy i nony, bez dysonansów), środek ciężkości barwy ok. 650 Hz, równa głośność.
  // Deep house: akordy jak pianino elektryczne (FM) na „i” z długim ogonem w pogłosie, miękkie tło, bas na „i”, hi-hat z lekkim
  // swingiem, otwarty hi-hat między stopami, cichy klaps; melodia z wiatru miękkim, krótkim dźwiękiem z echem.
  // Deep house z akordami w echu (7.12.2026, pod ?dev na B0727): ten sam gatunek plus warstwa „Akordy w echu”.
  deepwarm3: { label: "Deep house", level: -3.5, pulseRole: "Stopa", thin: true, scales: ["dorian", "aeolian"], make(B) { return GENRES.deepwarm.make(B, false, true); } },
  deepwarm2: { label: "Deep house", level: -3.5, pulseRole: "Stopa", thin: true, scales: ["dorian", "aeolian"], make(B) { return GENRES.deepwarm.make(B, true); } },

  deepwarm: {
    label: "Deep house", level: -3, pulseRole: "Stopa", thin: true, scales: ["dorian", "aeolian"], // nazwa: autor, 7.12.2026 („teraz brzmi jak house”)
    make(B, dub = false, retro = false) {
      // retro (deepwarm3 pod ?dev, autor 8.12.2026: „dodaj te powtarzające się klawisze, dodawały vibe'u”): klawisze jak w starym Deep,
      // ten sam dźwięk (krótki gruby prostokąt) w całości w echu, wzór losowany raz na frazę (16 taktów) i powtarzany co takt.
      // Miks z pomiaru warstw solo (LUFS względem stopy, 7.12.2026): bas −3, akordy −8, melodia −10, tło −12, otwarty hi-hat −12,
      // klaps −12, hi-hat −14 (pierwsza wersja: bas +6 nad stopą, klaps −22).
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Stopa: okrągła i długa, niski sub; to ona i bas niosą prawie całą energię.
      // decay + release krótsze niż odstęp błysków (0,51 s), inaczej Tone 14 rzuca „Start time must be strictly greater…”.
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 5, envelope: { attack: 0.002, decay: 0.42, sustain: 0, release: 0.04 } }), -3).connect(B.lim);
      // Bas: sinus z odrobiną nasycenia (słychać go na małych głośnikach), na „i” między stopami, czasem kwinta.
      const bassSat = new Tone.Chebyshev(2).connect(pumped(B.lim, 0.35));
      bassSat.wet.value = 0.2;
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, filter: { type: "lowpass", frequency: 300 }, envelope: { attack: 0.01, decay: 0.25, sustain: 0.6, release: 0.12 }, filterEnvelope: { baseFrequency: 300, octaves: 0 } }), -15).connect(bassSat);
      // Akordy: pianino elektryczne z FM (miękki atak, dzwoniący ogon), przez chorus i filtr; septymy i nony bez prymy.
      const chF = new Tone.Filter({ type: "lowpass", frequency: 1800, rolloff: -12 });
      const chorus = new Tone.Chorus(0.6, 3, 0.4).start();
      chF.connect(chorus); chorus.connect(pumped(B.lim, 0.5)); chorus.connect(pumped(B.rev, 0.5));
      // Echo akordów (autor, 7.12.2026: brakowało „powracających klawiszy” ze starego Deep, gdzie akordy szły w całości do echa):
      // część akordów idzie do wspólnego echa (ósemka z kropką), cicho, więc wracają nowym, ciepłym brzmieniem.
      const keysEcho = new Tone.Gain(0.4).connect(B.delay);
      chorus.connect(keysEcho);
      const keys = vol(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 1, modulationIndex: 2.2, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.004, decay: 1.4, sustain: 0.25, release: 0.9 }, modulationEnvelope: { attack: 0.002, decay: 0.35, sustain: 0.1, release: 0.5 } }), -19).connect(chF);
      // Tło: ciepły, ciemny pad z trójkątów, wolno wchodzi, lekko pompuje.
      const padF = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -24 });
      padF.connect(pumped(B.rev, 0.4)); padF.connect(pumped(B.lim, 0.4));
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fattriangle", count: 3, spread: 25 }, envelope: { attack: 1.6, decay: 0.5, sustain: 0.8, release: 2.5 } }), -33).connect(padF);
      // Melodia: krótki, miękki dźwięk (trójkąt) z echem, w głosie z By.
      const melF = new Tone.Filter({ type: "lowpass", frequency: 2600 });
      melF.connect(B.side(B.lim)); melF.connect(B.side(B.delay));
      const melody = vol(new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: 0.004, decay: 0.3, sustain: 0.1, release: 0.3 } }), -20.5).connect(melF);
      // Perkusja: hi-hat szesnastkami z lekkim swingiem, otwarty między stopami, klaps cicho na 2 i 4 w pogłosie.
      const hf = new Tone.Filter(7500, "highpass").connect(B.lim);
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.03, sustain: 0 } }), -18.5).connect(hf);
      const ohat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.002, decay: 0.2, sustain: 0 } }), -21).connect(hf);
      const cf = new Tone.Filter({ type: "bandpass", frequency: 1500, Q: 1 });
      cf.connect(B.lim); cf.connect(B.rev);
      const clap = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.003, decay: 0.15, sustain: 0 } }), -7).connect(cf); // −3 dB ze słuchu (autor, 7.12.2026: „werbel ciut za głośno, wcześniej był bardziej w tle, teraz mocno uderza”)
      // Akordy w echu (deepwarm2 pod ?dev, autor 7.12.2026: wrócić do „powtarzających się akordów” ze starego Deep): krótkie
      // akordy jak w dub techno, w nieregularnych miejscach (wzór losowany co frazę, gęstszy przy gęstym wietrze), całe w echu,
      // więc każdy wraca kilka razy i cichnie. Cieplej niż stare prostokąty: gruba piła przez ciemny filtr i wolny chorus.
      // Bas i stopa bez zmian (próba z 7.12.2026 przykryła bas).
      const dubF = dub ? new Tone.Filter({ type: "lowpass", frequency: 1300, Q: 1.5, rolloff: -24 }) : null;
      const dubCh = dub ? new Tone.Chorus(0.5, 2.5, 0.3).start() : null;
      if (dub) { dubF.connect(dubCh); dubCh.connect(pumped(B.delay, 0.5)); dubCh.connect(pumped(B.lim, 0.5)); dubCh.connect(B.rev); }
      const dubStab = dub ? vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, envelope: { attack: 0.003, decay: 0.1, sustain: 0, release: 0.08 } }), -17).connect(dubF) : null; // z pomiaru 7.12.2026: przy −24 było −20 względem stopy, cel ok. −13
      let dubR = dub ? rhythm(16, 0.18, [3]) : null;
      const oldKeys = retro ? vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsquare", count: 2, spread: 15 }, envelope: { attack: 0.003, decay: 0.12, sustain: 0, release: 0.15 } }), -17).connect(pumped(B.delay, 0.6)) : null;
      let oldR = retro ? rhythm(16, 0.18, [3]) : null;
      const prog = [0, 5, 3, 4];
      const leadMotif = new Motif(16, [0, 7], 0.4);
      let chordDeg = 0, voicing = [], keysAt = [2, 10];
      return {
        mix: { Melodia: melody, Akordy: keys, ...(dub ? { "Akordy w echu": dubStab } : {}), ...(retro ? { Klawisze: oldKeys } : {}), "Tło": pad, Bas: bass, Stopa: kick, Klaps: clap, "Hi-hat": hat, "Otwarty hi-hat": ohat },
        nodes: [kick, bassSat, bass, chF, chorus, keysEcho, keys, padF, pad, melF, melody, hf, hat, ohat, cf, clap, ...pumps.map(([g]) => g), dubF, dubCh, dubStab, oldKeys].filter(Boolean),
        tun: [kick, bass, keys, pad, melody, dubStab, oldKeys].filter(Boolean),
        step(t, s, bar) {
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            // Akord bez prymy (tercja, kwinta, septyma, nona), oktawę niżej: ciepło i miękko, prymę gra bas.
            voicing = chordDegs(chordDeg, 5).slice(1).map((x) => E.n(x, -1));
            pad.releaseAll(t); pad.triggerAttack(chordDegs(chordDeg, 3).map((x) => E.n(x, -1)), t + 0.02, 0.6);
            E.chord(voicing, t);
            // Rytm akordów na nową frazę: zawsze na „i” drugiej i czwartej ćwierćnuty, przy gęstszym wietrze więcej.
            keysAt = E.busy() > 0.35 ? [2, 7, 10, 14] : E.busy() > 0.15 ? [2, 10, 13] : [2, 10];
            if (dub) dubR = rhythm(16, 0.1 + E.busy() * 0.25, [3]);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          const six = Tone.Time("16n").toSeconds(), at = s % 2 ? t + six * 0.14 : t; // lekki swing
          hat.triggerAttackRelease("32n", at, s % 2 ? 0.35 + Math.random() * 0.15 : 0.6);
          if (s % 4 === 2) ohat.triggerAttackRelease("16n", t, 0.6);
          if (s === 4 || s === 12) clap.triggerAttackRelease("16n", t, 0.7);
          if (s % 4 === 2) bass.triggerAttackRelease(E.n(chordDeg + (s === 14 && bar % 2 ? 4 : 0), -2), "8n", t, 0.9);
          if (retro && s === 0 && bar % 16 === 0) oldR = rhythm(16, 0.1 + E.busy() * 0.25, [3]);
          if (retro && oldR[s]) oldKeys.triggerAttackRelease(chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), "16n", t, 0.5);
          if (dub && dubR[s] && s % 4 !== 0) dubStab.triggerAttackRelease(chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), "16n", t, 0.45 + Math.random() * 0.15);
          if (keysAt.includes(s)) keys.triggerAttackRelease(voicing, s === keysAt[0] ? "4n" : "8n", t, s === keysAt[0] ? 0.55 : 0.4);
          // Melodia jak w starym Deep: każdy pomiar wiatru to ósemka, fraza trwa dwa takty. Bez danych gra motyw.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), md = leadMotif.at(s);
          if (mel ? s % 2 === 0 && mel[i] != null : md != null) {
            melF.frequency.setValueAtTime(1600 + E.bright() * 2200, t);
            const n = E.n(mel ? mel[i] : md, 0);
            melody.triggerAttackRelease(n, "16n", t, mel ? 0.5 + Math.min(windChange(i) / 12, 1) * 0.35 : 0.6);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          if (s === 0 && bar % 4 === 0) leadMotif.mutate(0.5);
        },
        // Stopa na każdy błysk (1:1); akordy, tło i bas lekko przysiadają.
        pulse(t) {
          kick.triggerAttackRelease(E.n(0, -3), "8n", t, 1);
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.35); }
        },
      };
    },
  },

  // Minimal techno, wersja w jakości Deep house (autor, 7.12.2026: „chciałbym w takiej jakości minimal i inne stacje, ale bez
  // mocnego odejścia”): na B0626 tylko pod ?dev (devGenre), bez ?dev gra stary. Te same role i charakter co stary Minimal
  // (autor o nim: „mega”): organy z wiatru, szepty, płynące tło z pił z filtrem, sub, hi-hat na ósemkach, klaps na 2 i 4,
  // dwa takty oddechu przed nową frazą. Lepsze brzmienia: stopa okrąglejsza z krótkim klikiem, bas z nasyceniem, organy
  // z chorusem (jak obrotowy głośnik) i pogłosem, tło szersze (chorus) bez błota w dole, hi-hat z lekkim swingiem i otwarty
  // między stopami; akordy tła z septymą. Miks z pomiaru warstw względem stopy.
  minimal: {
    label: "Deep house" /* do 26.12.2026 „Minimal techno”; autor: „to nie jest minimal techno, skłaniam się ku deep house” */, level: -1, /* pełny pomiar 13.12.2026: przy −1,5 −0,7 od mediany */ pulseRole: "Stopa", thin: true, scales: ["dorian", "phrygian"],
    make(B) {
      // Miks z pomiaru warstw solo (7.12.2026), względem stopy: bas −3, melodia −10, tło −13, otwarty hi-hat −13, klaps −12,
      // hi-hat −14, szepty ok. −20 (pojawiają się tylko przy zmianie wiatru, więc w LUFS wychodzą ciszej).
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Stopa: okrągła, krótsza niż odstęp błysków (0,48 s), z cichym klikiem.
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 5.5, envelope: { attack: 0.001, decay: 0.36, sustain: 0, release: 0.04 } }), -4).connect(B.lim);
      const clickF = new Tone.Filter(2500, "highpass").connect(B.lim);
      const click = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.01, sustain: 0 } }), -24).connect(clickF);
      // Bas: sinus z nasyceniem, krótki, między stopami, z motywu jak w starym.
      const bassSat = new Tone.Chebyshev(3).connect(pumped(B.lim, 0.4));
      bassSat.wet.value = 0.2;
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, filter: { type: "lowpass", frequency: 260 }, envelope: { attack: 0.005, decay: 0.25, sustain: 0.5, release: 0.12 }, filterEnvelope: { baseFrequency: 260, octaves: 0 } }), -12).connect(bassSat);
      // Organy: te same alikwoty co w starym, ale przez chorus (jak obrotowy głośnik), filtr z wiatrem, echo i pogłos.
      const melF = new Tone.Filter(3200, "lowpass");
      // Chorus wolny jak obrotowy głośnik na wolnym biegu (autor, 7.12.2026: przy 5 Hz melodia była „kaczkowa”).
      const orgCh = new Tone.Chorus(0.8, 2.5, 0.3).start();
      // Bez pogłosu, samo echo (autor, 7.12.2026, z próby „bardziej minimal”: tak melodia „lepiej leci, chyba szybciej”).
      melF.connect(orgCh); orgCh.connect(B.side(B.lim)); orgCh.connect(B.side(B.delay));
      const melody = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "custom", partials: [1, 0.7, 0.5, 0.25, 0.15, 0.1] }, envelope: { attack: 0.006, decay: 0.2, sustain: 0.15, release: 0.12 } }), -18).connect(melF);
      // Szepty jak w starym: szum przez wąski filtr, który w każdej sylabie stoi gdzie indziej.
      const whF = new Tone.Filter({ type: "bandpass", frequency: 2600, Q: 2.5 }).connect(B.delay);
      const whisper = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.012, decay: 0.09, sustain: 0 } }), 2).connect(whF);
      // Tło: płynące piły z filtrem na wolnym LFO, szersze (chorus), bez dołu, pompowane stopą.
      const plF = new Tone.Filter({ type: "lowpass", frequency: 800, Q: 2.5, rolloff: -24 });
      const plHp = new Tone.Filter({ type: "highpass", frequency: 150 });
      const plCh = new Tone.Chorus(0.4, 4, 0.5).start();
      plF.connect(plHp); plHp.connect(plCh); plCh.connect(pumped(B.rev, 0.55)); plCh.connect(pumped(B.lim, 0.55));
      const plLfo = new Tone.LFO({ frequency: "8m", min: 300, max: 2400 }).connect(plF.frequency).start();
      const plama = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 22 }, envelope: { attack: 1.2, decay: 0.5, sustain: 0.8, release: 3 } }), -35).connect(plF);
      // Perkusja: hi-hat na ósemkach z lekkim swingiem szesnastek, otwarty między stopami, klaps na 2 i 4 w pogłosie.
      const hf = new Tone.Filter(8000, "highpass").connect(B.lim);
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.035, sustain: 0 } }), -18).connect(hf);
      const ohat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.002, decay: 0.17, sustain: 0 } }), -17).connect(hf);
      const cf = new Tone.Filter({ frequency: 1600, type: "bandpass", Q: 1.2 });
      cf.connect(B.lim); cf.connect(B.rev);
      const clap = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.13, sustain: 0 } }), -1).connect(cf);
      const plProg = [0, 0, 5, 3];
      let inBreakdown = false, chordDeg = 0, whKey = null, whBars = 0;
      const leadMotif = new Motif(16, [0, 7], 0.4);
      const bassLine = new Motif(4, [0, 4], 0.8);
      return {
        mix: { Melodia: melody, "Tło": plama, Bas: bass, Stopa: kick, Klaps: clap, "Hi-hat": hat, "Otwarty hi-hat": ohat, Szepty: whisper },
        nodes: [kick, clickF, click, bassSat, bass, melF, orgCh, melody, whF, whisper, plF, plHp, plCh, plLfo, plama, hf, hat, ohat, cf, clap, ...pumps.map(([g]) => g)],
        tun: [kick, bass, melody, plama],
        step(t, s, bar) {
          const phrase = bar % 16, breakdown = phrase >= 14; // dwa takty oddechu przed nową frazą
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? plProg[part];
            const notes = chordDegs(chordDeg, 4).map((x) => E.n(x, -1)); // z septymą
            plama.releaseAll(t); plama.triggerAttack(notes, t + 0.02, 0.7);
            bassLine.mutate(0.5); E.chord(notes, t);
          }
          inBreakdown = breakdown;
          if (!breakdown && s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          const six = Tone.Time("16n").toSeconds();
          if (s % 2 === 0) hat.triggerAttackRelease("32n", t, s % 4 === 2 ? 0.8 : 0.55 + Math.random() * 0.2);
          else if (E.busy() > 0.3) hat.triggerAttackRelease("32n", t + six * 0.12, 0.3); // przy gęstym wietrze szesnastki ze swingiem
          if (s % 4 === 2) ohat.triggerAttackRelease("16n", t, 0.5);
          if (!breakdown && (s === 4 || s === 12)) clap.triggerAttackRelease("16n", t, 0.8);
          const d = bassLine.at(s);
          if (!breakdown && d != null && s % 4 !== 0) bass.triggerAttackRelease(E.n(d + chordDeg, -3), "16n", t, 0.9);
          // Melodia jak w starym: każdy pomiar wiatru to ósemka, fraza trwa dwa takty. Bez danych gra motyw.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), gust = windChange(i), md = leadMotif.at(s);
          if (mel ? s % 2 === 0 && mel[i] != null : md != null) {
            const n = E.n(mel ? mel[i] : md, -1), v = mel ? 0.5 + Math.min(gust / 12, 1) * 0.4 : 0.7;
            melF.frequency.setValueAtTime(3200 * (0.6 + E.bright() * 0.8), t);
            melody.triggerAttackRelease(n, 0.12, t, v);
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          // Szepty przy większej zmianie wiatru: nowy pomiar z różnicą od 5 km/s daje 4 takty szeptów.
          if (s === 0) {
            const w = windValues(), key = w && w[15] + "/" + w[16];
            if (whBars > 0) whBars--;
            if (w && key !== whKey) { whKey = key; if (Math.abs(w[16] - w[15]) >= 5) whBars = 4; }
          }
          if (whBars > 0 && ([8, 11, 14].includes(s) || (E.busy() > 0.3 && (s === 10 || s === 13)))) {
            whF.frequency.setValueAtTime(1800 + windDegrees(0, 100)[i] * 26, t);
            whisper.triggerAttackRelease("16n", t, 0.6 + Math.random() * 0.3);
          }
          if (s === 0 && phrase === 0) leadMotif.mutate(0.5);
        },
        // Stopa na każdy błysk (1:1), poza dwoma taktami oddechu; tło i bas przysiadają.
        pulse(t) {
          if (inBreakdown) return;
          kick.triggerAttackRelease(E.n(0, -3), "8n", t, 1);
          click.triggerAttackRelease(0.01, t, 0.8);
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.3); }
        },
      };
    },
  },

  // B2106+44 (autor, 6.12.2026, tylko pod ?dev): 144,6 błysku na minutę, każdy błysk to stopa, bez mnożenia. Hipnotyczne techno,
  // nastrój z nagrania autora (Altinbas, Cirkle – Time in Motion; cechy stylu, bez kopiowania): ciemno, moll, prawie cała energia
  // w basie 60–400 Hz, równo, bez dropów. Wersja 2 (autor po odsłuchu v1: „bardzo zachowawczo, brak mocy, ciemności, elektroniki,
  // prawdziwego techno”; w nagraniu „bit wali porządnie”): stopa i bas niosą całość, perkusja przez przester i kompresor
  // (sklejona, gęsta), bas przesterowany i ciemny, mocne dudnienie, kwaśna sekwencja z piły zamiast grzecznego arpeggio,
  // metaliczny ride, szum narastający przed nową frazą, wszystko poza stopą mocno pompuje.
  hypno2: { label: "Techno", level: -16.5, /* z pomiaru 8.12.2026, z zachowaniem −2 dB ze słuchu (autor 6.12) */ pulseRole: "Stopa", thin: true, scales: ["phrygian", "phrygian"], make(B) { return GENRES.hypno.make(B, true); } },
  hypno: {
    // level −2 dB ze słuchu (autor, 6.12.2026: „przy innych te dwa są głośniej”; LUFS równe, ale gęste techno brzmi głośniej).
    // Na karcie i w odtwarzaczu po prostu „Techno” (autor, 6.12.2026: osobne nazwy robią osobne kategorie; stacje techno
    // mają być jednym gatunkiem do skakania między nimi). B0626 (do 26.12.2026 „Minimal techno”, teraz Deep house) zostaje osobno, bo jest spokojniejsze.
    label: "Techno", level: -15.5, pulseRole: "Stopa", thin: true, scales: ["phrygian", "phrygian"],
    make(B, q) { // q: nowa jakość (8.12.2026, pod ?dev jako hypno2)
      // Miks v3 (autor: „wszystko pod spodem ginie, cała perkusja w tle”; „zmiksuj wg zasad do techno”): poziomy z pomiaru
      // każdej warstwy solo (tests/loudness.mjs --layers, LUFS), ustawione względem stopy (obie stopy razem = 0):
      // bas ok. −4, dudnienie −7, arpeggio −8, klaps −10, otwarty hi-hat −11, hi-hat −12, melodia −12, ride −16, tło −16.
      // Krótkie uderzenia (klaps, hi-hat) wychodzą w LUFS ciszej, niż się je słyszy, a niski bas też (filtr K), stąd zapas.
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Szyna perkusji: lekki przester i kompresor, jak w klubowym miksie (gęsto, „mięso”).
      const drumComp = new Tone.Compressor({ threshold: -20, ratio: 4, attack: 0.008, release: 0.09, knee: 4 }).connect(B.lim);
      const drumDrive = new Tone.Distortion({ distortion: 0.3, wet: 0.35, oversample: "2x" }).connect(drumComp);
      // Stopa: długie, niskie ciało ze zjazdem wysokości, przesterowane, plus twardy klik. Najgłośniejsza rzecz w stacji.
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.085, octaves: 4.5, envelope: { attack: 0.0015, decay: 0.42, sustain: 0, release: 0.04 } }), 2).connect(drumDrive);
      // Po odsłuchu v2 (autor, 6.12.2026): arpeggio −4 dB i mocniej przysiada pod stopą („zagłusza stopę”), klaps +3 dB i poza
      // kompresorem perkusji („stopa przygłusza klaps”), dudnienie +3 dB („ciut głośniej”).
      // Druga stopa w tym samym czasie (autor, 6.12.2026, odsłuch v2): prawdziwy bęben basowy z próbki (VCSL), obniżony o tercję,
      // przez ten sam przester; daje „mięso” pod syntetyczną stopą.
      const kick2 = vol(sampler({ C2: "hh-stopa-1" }, 0.2), -4).connect(drumDrive);
      const clickF = new Tone.Filter(2200, "highpass").connect(drumComp);
      const click = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.012, sustain: 0 } }), -12).connect(clickF);
      // Uderzenie w średnicy (knock, ok. 150 Hz, 60 ms): stopę czuć także na małych głośnikach, bez podnoszenia głośności (autor, 6.12.2026).
      const knock = vol(new Tone.MembraneSynth({ pitchDecay: 0.015, octaves: 2, envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.02 } }), -10).connect(drumDrive);
      // Dudnienie: stopa przez mocny przester i echo szesnastkowe, zostaje sam dół; długie i mocne, pompowane do zera.
      const rumF = new Tone.Filter({ type: "lowpass", frequency: 150, rolloff: -24 }).connect(pumped(B.lim, 0.02));
      const rumEcho = new Tone.FeedbackDelay({ delayTime: "16n", feedback: 0.68, wet: 1 }).connect(rumF);
      const rumDist = new Tone.Distortion(0.8).connect(rumEcho);
      const rumble = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 3, envelope: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.05 } }), -6.5).connect(rumDist);
      // Bas: ciemna przesterowana piła, trzy szesnastki między stopami, pod nią sinus. Filtr nisko, otwiera się z wiatrem.
      const bassOut = pumped(B.lim, 0.08);
      const bassDrive = new Tone.Distortion({ distortion: 0.55, wet: 0.6 }).connect(bassOut);
      const bassF = new Tone.Filter({ type: "lowpass", frequency: 900, rolloff: -24 }).connect(bassDrive);
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 2, spread: 18 }, filter: { type: "lowpass", rolloff: -24, Q: 5 }, envelope: { attack: 0.002, decay: 0.1, sustain: 0.25, release: 0.05 }, filterEnvelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.05, baseFrequency: 60, octaves: 2.8 } }), -6).connect(bassF);
      const bassSub = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, filter: { type: "lowpass", frequency: 200 }, envelope: { attack: 0.003, decay: 0.12, sustain: 0.4, release: 0.05 }, filterEnvelope: { baseFrequency: 200, octaves: 0 } }), -5).connect(bassOut);
      // Sekwencja (Arpeggio): kwaśna piła z rezonującym filtrem, oktawę niżej, trzy dźwięki akordu w poprzek taktu (3 na 4).
      // Filtr otwiera się przez 16 taktów i z wiatrem, przester i echo robią z niej elektronikę, nie grzeczne arpeggio.
      const seqOut = pumped(B.lim, 0.15);
      const seqHp = new Tone.Filter({ type: "highpass", frequency: 110 }).connect(seqOut); // dół zostaje stopie i basowi
      const seqDrive = new Tone.Distortion({ distortion: 0.4, wet: 0.5 }).connect(seqHp);
      seqDrive.connect(B.delay);
      const seq = vol(new Tone.MonoSynth({ oscillator: { type: "sawtooth" }, filter: { type: "lowpass", rolloff: -24, Q: 9 }, envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.04 }, filterEnvelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.05, baseFrequency: 160, octaves: 2.2 } }), -19.5).connect(seqDrive); // +1,5 dB ze słuchu (autor, 6.12.2026: „1 dB głośniej albo 2 nawet”)
      // Melodia (v3, autor: lead z pił „dominuje” i „tak sobie pasuje do techno”): krótki elektroniczny stab z prostokątów,
      // bez dołu (od 300 Hz), przez rezonujący filtr, który przy każdej nucie krótko się otwiera; dużo echa i pogłosu,
      // więc stoi w głębi za perkusją, jak w hipnotycznym techno, a nie z przodu. W głosie z By.
      // v4 (autor: „bardziej elektroniczna i wyżej… może polifoniczna”, wzór: brzmienie z seta Modeselektora, nagranie autora
      // z 6.12.2026). Z pomiaru nagrania: gęsty, zgrzytliwy akord w średnicy (szczyty 250–750 Hz, środek ciężkości ok. 1 kHz),
      // dźwięki tuż obok siebie (Fis, G, Gis: sekundy), trzymany prawie cały takt. Stąd: klaster z pięciu rozstrojonych pił,
      // nuta z wiatru na górze i dwa sąsiednie stopnie skali pod nią (we frygijskiej to też półtony), lekki przester na zgrzyt,
      // filtr otwiera się na każdy akord, chorus, echo i pogłos.
      // v5 (autor: klaster „brzmi jak śmieszny klakson, a nie synth techno”, „podnieś maksymalnie w górę”; pomysł autora: melodia
      // w tempie, jak w ReBirth RB-338): 16 kroków wiatru to 16 szesnastek jednego taktu, fraza wraca co takt, jak w sekwencerze
      // TB-303. Piła przez rezonujący filtr z krótką obwiednią, oktawę wyżej; akcent (filtr szerzej, mocniej) przy dużej zmianie
      // wiatru, poślizg do nuty, gdy poprzedni krok też grał; lekki przester, echo.
      // v6 (autor: v5 „brzmi jak zabawka, brakuje oryginalności”; wybrał „brudny acid”): ten sam rytm, ale oktawę niżej (D4–D5),
      // mocny przester za filtrem jak w przesterowanym 303, rezonans wyżej, a odcięcie filtra jeździ przez 8 taktów w górę i w dół
      // (z wiatrem szerzej).
      const melF = new Tone.Filter({ type: "highpass", frequency: 180 });
      const melDrive = new Tone.Distortion({ distortion: 0.8, wet: 0.85, oversample: "2x" }).connect(melF);
      const melOut = pumped(B.side(B.lim), 0.5);
      melF.connect(melOut); melF.connect(B.side(B.delay));
      const melody = vol(new Tone.MonoSynth({ portamento: 0, oscillator: { type: "sawtooth" }, filter: { type: "lowpass", rolloff: -24, Q: 16 }, envelope: { attack: 0.002, decay: 0.2, sustain: 0.35, release: 0.03 }, filterEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.1, release: 0.05, baseFrequency: 250, octaves: 3 } }), -34).connect(melDrive); // −4 i jeszcze −4 dB ze słuchu (autor, 6.12.2026, dwa razy: „melodia za głośno”)
      // Tło: ciemny akord z pił za nisko ustawionym filtrem, w pogłosie, pompowany do prawie zera.
      const padF = new Tone.Filter({ type: "lowpass", frequency: 500, Q: 2, rolloff: -24 });
      const padHp = new Tone.Filter({ type: "highpass", frequency: 160 });
      const padCh = q ? new Tone.Chorus(0.5, 3.5, 0.45).start() : null; // q: wolny chorus na tle
      if (padCh) { padF.connect(padCh); padCh.connect(padHp); } else padF.connect(padHp);
      padHp.connect(pumped(B.rev, 0.1)); padHp.connect(pumped(B.lim, 0.1));
      const padLfo = new Tone.LFO({ frequency: "32m", min: 250, max: 900 }).connect(padF.frequency).start();
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 35 }, envelope: { attack: 1.5, decay: 0.5, sustain: 0.85, release: 2.5 } }), -34).connect(padF);
      // Szum: biały szum przez filtr, który rośnie przez ostatnie 4 takty frazy i opada na jej początku.
      const noiseF = new Tone.Filter({ type: "bandpass", frequency: 400, Q: 1.5 });
      noiseF.connect(pumped(B.lim, 0.4)); noiseF.connect(B.rev);
      const noiseVol = new Tone.Volume(-80).connect(noiseF);
      const noise = new Tone.Noise("white").connect(noiseVol).start();
      // Perkusja przez szynę z przesterem: hi-hat szesnastkami, metaliczny otwarty hi-hat między stopami, ride, klaps z pogłosem.
      const hf = new Tone.Filter(8000, "highpass").connect(drumComp);
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.03, sustain: 0 } }), -12).connect(hf);
      // Otwarty hi-hat: szum przez wąskie pasmo, metaliczny (MetalSynth też rzucał błąd ponownego startu).
      const ohF = new Tone.Filter({ type: "bandpass", frequency: 7200, Q: 3 }).connect(drumComp);
      const ohat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.04 } }), -5).connect(ohF);
      // Ride z szumu przez dwa wąskie pasma (metaliczny dzwon); MetalSynth tu rzucał w Tone 14 „Start time must be…” przy ponownym starcie.
      const rideF = new Tone.Filter({ type: "bandpass", frequency: 5200, Q: 6 }).connect(drumComp);
      const rideF2 = new Tone.Filter({ type: "bandpass", frequency: 8400, Q: 5 }).connect(drumComp);
      const ride = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.05 } }), -12);
      ride.connect(rideF); ride.connect(rideF2);
      const cf = new Tone.Filter({ type: "bandpass", frequency: 1400, Q: 0.9 });
      cf.connect(B.lim); cf.connect(B.rev); // klaps obok szyny perkusji: kompresor pod stopą go przyciszał (autor, 6.12.2026)
      const clap = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.002, decay: 0.18, sustain: 0 } }), 4).connect(cf);
      // Syntezatory z sustain 0 muszą wybrzmieć przed następnym uderzeniem (szesnastka 0,104 s, ćwierćnuta 0,415 s): inaczej Tone 14
      // przy ponownym starcie oscylatora rzuca „Start time must be strictly greater…” (pomiar głośności v2, 6.12.2026).
      const ROLLS = [[0, 0, 0], [0, 0, 7], [0, 7, 0], [0, 0, 1]];
      const prog = [0, 5, 3, 1];
      const leadMotif = new Motif(16, [0, 7], 0.4);
      let chordDeg = 0, roll = ROLLS[0], seqN = 0;
      return {
        mix: { Melodia: melody, Arpeggio: seq, "Tło": pad, Szum: { output: noiseVol }, Bas: bass, "Bas niski": bassSub, Dudnienie: rumble, Stopa: kick, "Stopa 2": kick2, "Stopa średnica": knock, Klaps: clap, "Hi-hat": hat, "Otwarty hi-hat": ohat, Ride: ride },
        nodes: [...(padCh ? [padCh] : []), drumComp, drumDrive, kick, kick2, knock, clickF, click, rumF, rumEcho, rumDist, rumble, bassOut, bassDrive, bassF, bass, bassSub, seqOut, seqHp, seqDrive, seq, melF, melDrive, melody, padF, padHp, padLfo, pad, noiseF, noiseVol, noise, hf, hat, ohF, ohat, rideF, rideF2, ride, cf, clap, ...pumps.map(([g]) => g)],
        tun: [kick, knock, rumble, bass, bassSub, seq, melody, pad],
        step(t, s, bar) {
          const phrase = bar % 16;
          const sw = q && s % 2 ? Tone.Time("16n").toSeconds() * 0.07 : 0; // q: delikatny swing w hi-hatach
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            roll = E.busy() > 0.2 || bar % 8 === 4 ? ROLLS[1 + ((bar / 4) % 3)] : ROLLS[0];
            const notes = (q ? [...chordDegs(chordDeg, 4), chordDeg + 8] : chordDegs(chordDeg, 3)).map((x) => E.n(x, -1)); // q: septyma i nona
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.02, 0.7);
            E.chord(notes, t); leadMotif.mutate(0.5);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Szum: narasta przez takty 12–15 frazy, na raz nowej frazy cichnie.
          if (s === 0 && phrase === 12) { noiseVol.volume.cancelScheduledValues(t); noiseVol.volume.setValueAtTime(-40, t); noiseVol.volume.linearRampToValueAtTime(-20, t + Tone.Time("4m").toSeconds()); noiseF.frequency.setValueAtTime(400, t); noiseF.frequency.exponentialRampToValueAtTime(6000, t + Tone.Time("4m").toSeconds()); }
          if (s === 0 && phrase === 0) { noiseVol.volume.cancelScheduledValues(t); noiseVol.volume.setValueAtTime(-20, t); noiseVol.volume.linearRampToValueAtTime(-80, t + 1.5); }
          // Bas: trzy szesnastki między stopami, ostatnia najmocniej.
          if (s % 4 !== 0) {
            const k = (s % 4) - 1;
            bass.filterEnvelope.baseFrequency = 50 + E.bright() * 90;
            bass.triggerAttackRelease(E.n(chordDeg + roll[k], -2), "32n", t, k === 2 ? 1 : 0.75);
            bassSub.triggerAttackRelease(E.n(chordDeg, -2), "32n", t, 0.85);
          }
          // Sekwencja 3 na 4, filtr z wolnego LFO i wiatru, akcent między stopami.
          const ch = chordDegs(chordDeg, 3);
          const sweep = 1 - Math.abs(((bar % 16) + s / 16) / 8 - 1); // trójkąt przez 16 taktów: filtr otwiera się i zamyka
          // Filtr najwyżej do ok. 600 Hz (autor po v2: „jak schodzi niżej, jest mega; na wysokich brzmi średnio”).
          seq.filterEnvelope.baseFrequency = 120 + (sweep * 0.7 + E.bright() * 0.3) * 480;
          seq.triggerAttackRelease(E.n(ch[seqN++ % 3], -1), "32n", t, s % 4 === 2 ? 1 : 0.6);
          // Perkusja: hi-hat szesnastkami z akcentem, metaliczny otwarty między stopami, ride na ćwierćnutach przy gęstszym wietrze.
          hat.triggerAttackRelease("32n", t + sw, s % 2 ? 0.35 + Math.random() * 0.2 : q ? 0.62 + Math.random() * 0.14 : 0.7);
          if (s % 4 === 2) ohat.triggerAttackRelease("16n", t, q ? 0.7 + Math.random() * 0.15 : 0.8);
          if (E.busy() > 0.15 && s % 4 === 0) ride.triggerAttackRelease("16n", t, 0.6);
          if (s === 4 || s === 12) clap.triggerAttackRelease("16n", t, q ? 0.9 + Math.random() * 0.1 : 1);
          // Melodia w tempie (v5): krok wiatru = szesnastka, cała fraza w jednym takcie. Bez danych gra motyw.
          const mel = windMelody(), at = (k) => (mel ? mel[k % 16] : leadMotif.at(k % 16)), d = at(s);
          if (d != null) {
            const slide = at(s + 15) != null, tie = at(s + 1) != null, acc = mel ? windChange(s) >= 6 : s % 4 === 2;
            melody.portamento = slide ? 0.045 : 0;
            const ride8 = 1 - Math.abs(((bar % 8) + s / 16) / 4 - 1); // trójkąt przez 8 taktów
            melody.filterEnvelope.baseFrequency = 120 + ride8 * (350 + E.bright() * 650);
            melody.filterEnvelope.octaves = acc ? 3.6 : 2.4;
            const n = E.n(d, 0);
            melody.triggerAttackRelease(n, Tone.Time("16n").toSeconds() * (tie ? 0.95 : 0.5), t, acc ? 1 : 0.65);
            E.note(n, t); if (mel) E.mel(s, t, n);
          }
        },
        // Stopa na każdy błysk pulsara (1:1), z kliknięciem i dudnieniem; reszta przysiada pod nią.
        pulse(t) {
          kick.triggerAttackRelease(E.n(0, -3), "8n", t, 1);
          if (kick2.loaded) kick2.triggerAttack("A1", t, 1);
          knock.triggerAttackRelease(E.n(0, -1), "32n", t, 1);
          click.triggerAttackRelease(0.012, t, 1);
          rumble.triggerAttackRelease(E.n(0, -3), "16n", t, 1);
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.3); }
        },
      };
    },
  },

  // B0919+06 (autor, 6.12.2026, tylko pod ?dev): 139,3 błysku na minutę, każdy błysk to stopa, bez mnożenia. Industrial / hard
  // techno (kierunek: Surgeon, Ancient Methods, Perc; cechy stylu, bez kopiowania): twarda przesterowana stopa, dudnienie zamiast
  // toczącego się basu, metaliczne perkusjonalia, hałas, mało melodii, dużo napięcia. Inne instrumenty niż Hypnotic techno:
  // werbel z membrany i szumu, metaliczne uderzenia z rezonujących filtrów, melodia jako metaliczny dzwon FM, tło jako niski dron
  // z trytonem i szumem. Miks od razu wg zasad techno (stopa = 0, reszta względem niej), poprawiany z pomiaru warstw solo.
  indus2: { label: "Techno", level: -15, /* z pomiaru 8.12.2026, z zachowaniem −2 dB ze słuchu (autor 6.12) */ pulseRole: "Stopa", thin: true, scales: ["phrygian", "phrygian"], make(B) { return GENRES.indus.make(B, true); } },
  indus3: { label: "Techno", level: -15, /* z pomiaru 8.12.2026, z zachowaniem −2 dB ze słuchu (autor 6.12) */ pulseRole: "Stopa", thin: true, scales: ["phrygian", "phrygian"], make(B) { return GENRES.indus.make(B, true, true); } },
  indus: {
    // level −2 dB ze słuchu (autor, 6.12.2026: „przy innych te dwa są głośniej”).
    label: "Techno", level: -14, pulseRole: "Stopa", thin: true, scales: ["phrygian", "phrygian"],
    make(B, q, m) { // m: czytelna niska melodia (8.12.2026, pod ?dev jako indus3) // q: nowa jakość (8.12.2026, pod ?dev jako indus2)
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      // Szyna perkusji: mocny przester i kompresor, wszystko brudne i sklejone.
      const drumComp = new Tone.Compressor({ threshold: -18, ratio: 5, attack: 0.005, release: 0.08, knee: 3 }).connect(B.lim);
      const drumDrive = new Tone.Distortion({ distortion: 0.6, wet: 0.5, oversample: "2x" }).connect(drumComp);
      // Stopa: krótka, twarda, mocno przesterowana, z klikiem; druga stopa z próbki (VCSL) pod nią.
      const kickF = new Tone.Filter({ type: "lowpass", frequency: 5000 }).connect(drumComp);
      const kickDist = new Tone.Distortion({ distortion: 0.85, oversample: "2x" }).connect(kickF);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.06, octaves: 5, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.03 } }), -4).connect(kickDist);
      const kick2 = vol(sampler({ C2: "hh-stopa-2" }, 0.2), -8).connect(drumDrive);
      const clickF = new Tone.Filter(3000, "highpass").connect(drumComp);
      const click = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.008, sustain: 0 } }), -10).connect(clickF);
      // Dudnienie: przesterowana stopa w echu ósemkowym, zostaje dół do 140 Hz; tu niesie cały bas.
      // m (autor, 8.12.2026: niskiej melodii nie słychać, „może przyciszyć dudnienie”): dudnienie −2 dB i przysiada pod każdą nutą melodii.
      const rumDuck = new Tone.Gain(1).connect(pumped(B.lim, 0));
      const rumF = new Tone.Filter({ type: "lowpass", frequency: 140, rolloff: -24 }).connect(rumDuck);
      const rumEcho = new Tone.FeedbackDelay({ delayTime: "16n", feedback: 0.72, wet: 1 }).connect(rumF);
      const rumDist = new Tone.Distortion(0.95).connect(rumEcho);
      const rumble = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 3, envelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.05 } }), m ? -14 : -12).connect(rumDist); // −3,5 dB (autor: „coś zdjąć z tła, może dudnienie”)
      // Bas: krótkie, brudne uderzenie między stopami (sinus przez przester), na „i”.
      const bassOut = pumped(B.lim, 0.1);
      const bassDist = new Tone.Distortion({ distortion: 0.7, wet: 0.6 }).connect(new Tone.Filter({ type: "lowpass", frequency: 400 }).connect(bassOut));
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, filter: { type: "lowpass", frequency: 400 }, envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.04 }, filterEnvelope: { baseFrequency: 400, octaves: 0 } }), -6).connect(bassDist);
      // Werbel: membrana i szum razem, przez przester i duży pogłos, na 2 i 4.
      const snF = new Tone.Filter({ type: "highpass", frequency: 180 });
      snF.connect(drumDrive); snF.connect(B.rev);
      const snBody = vol(new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.03 } }), -9).connect(snF);
      const snNoise = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.05 } }), -16).connect(snF);
      // Perkusjonalia: metaliczne uderzenia, szum przez trzy wąskie, rezonujące pasma (jak blacha), wzór synkopowany.
      const metOut = new Tone.Gain(1).connect(drumComp);
      metOut.connect(B.delay);
      const metF = [1730, 2890, 4470].map((f) => new Tone.Filter({ type: "bandpass", frequency: f, Q: 18 }).connect(metOut));
      const metal = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.09, sustain: 0, release: 0.03 } }), 8);
      metF.forEach((f) => metal.connect(f));
      // Hi-hat szesnastkami (brudny), otwarty hi-hat na „i”.
      const hf = new Tone.Filter(7500, "highpass").connect(drumDrive);
      const hat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 } }), -21).connect(hf);
      const ohF = new Tone.Filter({ type: "bandpass", frequency: 8000, Q: 2 }).connect(drumComp);
      const ohat = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.14, sustain: 0, release: 0.03 } }), -9).connect(ohF);
      // Melodia (v2, autor: „melodię zrobiłbym mega nisko czymś”): niski, brudny syntezator w rejestrze basu (D2–D3), piła
      // i prostokąt przez przester i ciemny filtr z krótkim otwarciem, bez echa; gdy gra, offbeatowy bas milknie, żeby się nie dublowały.
      // m: filtr melodii wyżej (1600 zamiast 900 Hz), żeby wysokość było słychać z alikwotów nad dudnieniem i basem.
      const melF = new Tone.Filter({ type: "lowpass", frequency: m ? 1600 : 900, rolloff: -24 });
      melF.connect(pumped(B.lim, 0.2));
      const melDist = new Tone.Distortion({ distortion: 0.75, wet: 0.7, oversample: "2x" }).connect(melF);
      const melody = vol(new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 2, spread: 20 }, filter: { type: "lowpass", rolloff: -24, Q: 6 }, envelope: { attack: 0.003, decay: 0.2, sustain: 0.4, release: 0.06 }, filterEnvelope: { attack: 0.003, decay: 0.15, sustain: 0.2, release: 0.06, baseFrequency: 110, octaves: 2.5 } }), -10).connect(melDist); // +1 dB ze słuchu (autor, 6.12.2026: „słabo słychać melodię”)
      // Tło: niski dron, podstawa i tryton z rozstrojonych pił, za wolnym filtrem, i szum jak wentylacja hali.
      const padF = new Tone.Filter({ type: "lowpass", frequency: 400, Q: 3, rolloff: -24 });
      const padHp = new Tone.Filter({ type: "highpass", frequency: 70 }).connect(pumped(B.lim, 0.2));
      const padCh = q ? new Tone.Chorus(0.4, 4, 0.5).start() : null; // q: wolny chorus na dronie
      if (padCh) { padF.connect(padCh); padCh.connect(padHp); } else padF.connect(padHp);
      padHp.connect(B.rev);
      const padLfo = new Tone.LFO({ frequency: "16m", min: 180, max: m ? 550 : 900 }) /* m: dron nie wchodzi w pasmo melodii */.connect(padF.frequency).start();
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 40 }, envelope: { attack: 3, decay: 0.5, sustain: 0.9, release: 4 } }), -30).connect(padF);
      const airF = new Tone.Filter({ type: "bandpass", frequency: 900, Q: 0.7 }).connect(pumped(B.lim, 0.3));
      const air = new Tone.Volume(-50).connect(airF);
      const airNoise = new Tone.Noise("brown").connect(air).start();
      // Szum: uderzenie hałasu na raz co 8 taktów (biały szum przez opadający filtr i pogłos).
      const crashF = new Tone.Filter({ type: "lowpass", frequency: 9000 });
      crashF.connect(B.lim); crashF.connect(B.rev);
      const crash = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.002, decay: 1.6, sustain: 0, release: 0.2 } }), -18).connect(crashF);
      const prog = [0, 1, 0, 6];
      let chordDeg = 0, metR = rhythm(16, 0.25, [3, 11]);
      const leadMotif = new Motif(16, [0, 7], 0.3);
      return {
        mix: { Melodia: melody, "Tło": pad, "Tło szum": { output: air }, Szum: crash, Bas: bass, Dudnienie: rumble, Stopa: kick, "Stopa 2": kick2, Werbel: snBody, "Werbel szum": snNoise, Perkusjonalia: metal, "Hi-hat": hat, "Otwarty hi-hat": ohat },
        nodes: [...(padCh ? [padCh] : []), rumDuck, drumComp, drumDrive, kickF, kickDist, kick, kick2, clickF, click, rumF, rumEcho, rumDist, rumble, bassOut, bassDist, bass, snF, snBody, snNoise, metOut, ...metF, metal, hf, hat, ohF, ohat, melF, melDist, melody, padF, padHp, padLfo, pad, airF, air, airNoise, crashF, crash, ...pumps.map(([g]) => g)],
        tun: [kick, rumble, bass, snBody, melody, pad],
        step(t, s, bar) {
          const sw = q && s % 2 ? Tone.Time("16n").toSeconds() * 0.07 : 0; // q: delikatny swing w hi-hatach
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            // Dron: podstawa i tryton (w skali frygijskiej stopień 4 to kwinta zmniejszona od drugiego stopnia; tu wprost +6 półtonów).
            const root = E.m(chordDeg, -2);
            pad.releaseAll(t); pad.triggerAttack([nn(root), nn(root + 6), nn(root + 12)], t + 0.02, 0.7);
            E.chord(chordDegs(chordDeg, 3).map((x) => E.n(x, -1)), t);
            if (bar % 16 === 0) metR = rhythm(16, 0.18 + E.busy() * 0.3, [3, 11]);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          if (s === 0 && bar % 8 === 0) crash.triggerAttackRelease(1.6, t, 0.9);
          const melNow = (() => { const m = windMelody(); return s % 2 === 0 && (m ? m[(bar % 2) * 8 + (s >> 1)] != null : leadMotif.at(s) != null); })();
          if (s % 4 === 2) { if (!melNow) bass.triggerAttackRelease(E.n(chordDeg, -2), "16n", t, 0.9); ohat.triggerAttackRelease("16n", t, q ? 0.7 + Math.random() * 0.15 : 0.8); }
          if (s === 4 || s === 12) { const sv = q ? 0.82 + Math.random() * 0.14 : 0.9; snBody.triggerAttackRelease(E.n(4, -1), "16n", t, sv); snNoise.triggerAttackRelease("8n", t, sv); }
          hat.triggerAttackRelease("32n", t + sw, s % 2 ? 0.4 + Math.random() * 0.2 : q ? 0.66 + Math.random() * 0.14 : 0.75);
          if (metR[s] && s % 4 !== 0) metal.triggerAttackRelease("32n", t, 0.5 + Math.random() * 0.4);
          // Melodia z wiatru: każdy pomiar to ósemka, fraza na dwa takty; metaliczny dzwon w głębi. Bez danych gra motyw.
          const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), md = leadMotif.at(s);
          if (mel ? s % 2 === 0 && mel[i] != null : md != null && s % 2 === 0) {
            const n = E.n(mel ? mel[i] : md, -2), v = mel ? 0.6 + Math.min(windChange(i) / 12, 1) * 0.35 : 0.7;
            melody.triggerAttackRelease(n, 0.18, t, v);
            if (m) { rumDuck.gain.cancelScheduledValues(t); rumDuck.gain.setValueAtTime(0.55, t); rumDuck.gain.linearRampToValueAtTime(1, t + 0.2); }
            E.note(n, t); if (mel) E.mel(i, t, n);
          }
          if (s === 0 && bar % 4 === 3) leadMotif.mutate(0.5);
        },
        // Stopa na każdy błysk pulsara (1:1), z drugą stopą, klikiem i dudnieniem; reszta przysiada pod nią.
        pulse(t) {
          kick.triggerAttackRelease(E.n(0, -3), "16n", t, 1);
          if (kick2.loaded) kick2.triggerAttack("C2", t, 1);
          click.triggerAttackRelease(0.008, t, 1);
          rumble.triggerAttackRelease(E.n(0, -3), "16n", t, 1);
          for (const [g, depth] of pumps) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(depth, t); g.gain.linearRampToValueAtTime(1, t + 0.3); }
        },
      };
    },
  },

  // Vela (autor, 17–18.11.2026), kierunek: Ryoji Ikeda, data.matrix. Bez BPM i bez perkusji: krok to jeden prawdziwy błysk
  // (11,19 na sekundę, tempoFloor 160 daje szesnastkę równą okresowi pulsara). Trzy warstwy wg opisu autora:
  // wysoka iskra na każdy błysk, co jakiś czas gładki niski bas, sonar jako melodia, piknięcie jak monitor w szpitalu.
  // Wszystkie wysokości to wielokrotności częstotliwości Veli.
  vela: {
    label: "Experimental", level: -3.5, tempoFloor: 160, pulseBurst: true, flashes: true, bzBass: 2, scales: ["lydian", "phrygian"],
    how: (psr) => `No tempo and no drums: every flash is a high electric spark, ${fmt(1 / psr.P, 1)} a second, jumping left and right, right between rhythm and pitch. A deep bass strikes and rings on now and then and with each new reading from the spacecraft, which also changes the quiet chord in the background. A sonar ping plays the melody written by the solar wind, and a soft beep keeps time like a monitor. Every pitch is a whole multiple of the spin.`,
    make(B) {
      const F = 1 / psr.P; // 11,19 Hz
      // Zawsze mrocznie (autor): spokojnie to ciemna skala z 17. i 19. harmonicznej, przy Bz na południe jeszcze ciemniej (trytony, 23. i 37. harmoniczna).
      const HARM = { bright: [32, 34, 38, 43, 48, 51, 57, 64, 68, 76, 86, 96, 102, 114], dark: [32, 34, 37, 45, 46, 51, 55, 64, 68, 74, 90, 92, 102, 110] };
      const mood = () => (E.dark() ? "dark" : "bright");
      // Impuls: wysoka, cicha iskra na każdy błysk, jak spięcie elektryczne (autor: ciszej i wyżej). Prędkość wiatru: jasność iskry.
      const zPan = new Tone.Panner(0).connect(B.lim); // stereo (autor): iskry na zmianę lewo i prawo wokół środka, który przesuwa By
      const zf = new Tone.Filter({ frequency: 9000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.005, sustain: 0 } }), -4).connect(crush); // impulsy są ważne (autor): głośniej
      // Piknięcie jak monitor w szpitalu (autor): krótki ton 88 × F (985 Hz) co 64 błyski, podwójne przy nowym pomiarze.
      const bf2 = new Tone.Filter(2500, "lowpass").connect(B.lim);
      const beep = vol(new Tone.Synth({ oscillator: { type: "square" }, envelope: { attack: 0.003, decay: 0.01, sustain: 1, release: 0.01 } }), -22).connect(bf2);
            // Bas, kolejna wersja (autor: za krótki, za słaby, brzmiał jak bęben): długi, gładki sinus 4 × F (45 Hz) bez uderzenia,
      // z łagodnie dodaną 2. harmoniczną (Chebyshev), żeby był mocny i słyszalny, ale nie buczał jak piła.
      const bassBus = new Tone.Volume(-7).connect(B.lim); // autor 18.11: mocniej, ale nie dużo
      const cheb = new Tone.Chebyshev({ order: 2, wet: 0.7 }).connect(bassBus);
      const purr = new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.006, decay: 0.7, sustain: 0.62, release: 1.8 } }).connect(cheb); // autor: ma uderzyć i trwać, a nie wchodzić jak pad; bez opadania wysokości, bo wtedy brzmiał jak bęben
      // Tło: bardzo ciche pady daleko w pogłosie, akord z wielokrotności pulsara, nowy przy każdym nowym pomiarze (autor).
      const CLOUD = { bright: [[16, 19, 24, 34], [17, 24, 26, 34], [19, 24, 29, 38], [16, 21, 24, 32]], dark: [[16, 19, 23, 34], [17, 23, 25, 34], [19, 23, 27, 38], [16, 22, 23, 32]] };
      const cf = new Tone.Filter(550, "lowpass").connect(B.rev);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 12 }, envelope: { attack: 6, decay: 2, sustain: 0.8, release: 10 } }), -34).connect(cf);
      let ci = 0;
      // Sonar: jeden ping na nutę (autor): czysty sinus z miękkim wejściem, lekko opadający, krótko trzyma i gaśnie w pogłosie.
      const sonar = vol(new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.012, decay: 0.35, sustain: 0, release: 0.4 } }), -15); // autor 18.11: najgłośniejsza, ciszej
      sonar.connect(B.side(B.rev)); sonar.connect(B.lim);
      const dataStamp = () => (onRecording() ? replayIdx : lastLive ? lastLive.time : 0);
      let flash = 0, stamp = null, ping = 0;
      return {
        melHz: (d) => F * 2 * HARM[mood()][clamp(d + 3, 0, 13)], // wysokość nuty dla panelu danych, jak w sonarze
        mix: { Melodia: sonar, "Tło": pad, Impuls: zap, "Piknięcie": beep, Bas: { output: bassBus } },
        nodes: [zPan, zf, crush, zap, bf2, beep, bassBus, cheb, purr, cf, pad, sonar], tun: [],
        step(t, s, bar) {
          const k = flash++;
          // Pomruk co 64 błyski (około 6 s); przy nowym pomiarze z sondy mocniej i dłużej.
          const st = dataStamp(), fresh = st !== stamp;
          if (fresh) {
            stamp = st;
            const ch = CLOUD[mood()][ci++ % 4].map((h) => F * h);
            pad.releaseAll(t); pad.triggerAttack(ch, t + 0.05, 0.5); E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
          }
          if (fresh || k % 64 === 32) { purr.triggerAttackRelease(F * 4, fresh ? 3.5 : 2.6, t, fresh ? 1 : 0.85); Tone.Draw.schedule(() => vis.cut(), t); } // Struny: nowy kadr na basie
          zf.frequency.setValueAtTime(lerp(7000, 11000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + (k % 2 ? 0.6 : -0.6) * (0.6 + Math.random() * 0.4), -1, 1), t);
          zap.triggerAttackRelease(0.005, t, 0.5 + Math.random() * 0.4);
          // Piknięcie w połowie między pomrukami; przy nowym pomiarze dwa razy.
          if (k % 64 === 0 && !fresh) beep.triggerAttackRelease(F * 88, 0.11, t, 0.8);
          if (fresh) { beep.triggerAttackRelease(F * 88, 0.08, t, 0.8); beep.triggerAttackRelease(F * 88, 0.08, t + 0.18, 0.8); }
          // Sonar co 16 błysków (około 1,4 s), jeśli melodia z wiatru ma w tym miejscu nutę.
          if (k % 16 !== 8) return;
          const mel = windMelody(), pi = ping % 16, d = mel ? mel[ping++ % 16] : chance(0.4) ? (ping++ * 5) % 9 : null;
          if (d == null) return;
          const hz = F * 2 * HARM[mood()][clamp(d + 3, 0, 13)]; // oktawę wyżej (autor), około 0,7–2,6 kHz
          if (mel) E.mel(pi, t, hz);
          sonar.triggerAttackRelease(hz * 1.015, 0.25, t, 0.85); sonar.frequency.exponentialRampToValueAtTime(hz, t + 0.3); E.note(Tone.Frequency(hz).toNote(), t);
        },
      };
    },
  },

  // Vela w nowej jakości (7.12.2026, najpierw pod ?dev): te same role i proporcje co w starym, a do tego przestrzeń i ciało.
  // Tło przez wolny chorus i bez dołu; sonar w echu ping-pong; bas (autor 18.11: „to jeszcze nie to”) dostaje drugi głos:
  // ciepłą piłę oktawę wyżej przez filtr, który się otwiera i zamyka („zawija” jak bas w nowym Liquidzie, autor: „podoba mi się”),
  // więc słychać go też na małych głośnikach; sinus pod spodem zostaje. Iskry z losową siłą i trochę szumu w tle, krążącego w stereo.
  vela2: {
    label: "Experimental", level: -3.5, tempoFloor: 160, pulseBurst: true, flashes: true, bzBass: 2, scales: ["lydian", "phrygian"],
    how: (psr) => GENRES.vela.how(psr),
    make(B) {
      const F = 1 / psr.P;
      const HARM = { bright: [32, 34, 38, 43, 48, 51, 57, 64, 68, 76, 86, 96, 102, 114], dark: [32, 34, 37, 45, 46, 51, 55, 64, 68, 74, 90, 92, 102, 110] };
      const mood = () => (E.dark() ? "dark" : "bright");
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: 9000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.005, sustain: 0 } }), -4).connect(crush);
      // Piknięcie: to samo, ale z odrobiną pogłosu, żeby nie było suche.
      const bf2 = new Tone.Filter(2500, "lowpass").connect(B.lim);
      const beepRev = new Tone.Volume(-10).connect(B.rev); bf2.connect(beepRev);
      const beep = vol(new Tone.Synth({ oscillator: { type: "square" }, envelope: { attack: 0.003, decay: 0.01, sustain: 1, release: 0.01 } }), -22).connect(bf2);
      // Bas: sinus 4 × F jak w starym plus ciepła piła 8 × F przez otwierający się i zamykający filtr; razem przez nasycenie.
      const bassBus = new Tone.Volume(-7).connect(B.lim);
      const cheb = new Tone.Chebyshev({ order: 2, wet: 0.7 }).connect(bassBus);
      const purr = new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.006, decay: 0.7, sustain: 0.62, release: 1.8 } }).connect(cheb);
      const body = vol(new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, filter: { type: "lowpass", rolloff: -24, Q: 2 }, envelope: { attack: 0.04, decay: 0.8, sustain: 0.5, release: 1.4 }, filterEnvelope: { attack: 0.35, decay: 1.4, sustain: 0.2, release: 1.2, baseFrequency: 90, octaves: 1.7 } }), -14).connect(cheb); // autor: „poo” na początku dziwne, więc filtr otwiera się wolniej i mniej
      // Tło: te same akordy z wielokrotności pulsara, przez wolny chorus, bez dołu, w pogłosie i trochę wprost.
      const CLOUD = { bright: [[16, 19, 24, 34], [17, 24, 26, 34], [19, 24, 29, 38], [16, 21, 24, 32]], dark: [[16, 19, 23, 34], [17, 23, 25, 34], [19, 23, 27, 38], [16, 22, 23, 32]] };
      const cHp = new Tone.Filter(150, "highpass").connect(B.rev);
      const cDry = new Tone.Volume(-8).connect(B.lim); cHp.connect(cDry);
      const cCh = new Tone.Chorus(0.6, 3.5, 0.4).start().connect(cHp);
      const cf = new Tone.Filter(650, "lowpass").connect(cCh);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 12 }, envelope: { attack: 6, decay: 2, sustain: 0.8, release: 10 } }), -34).connect(cf);
      let ci = 0;
      // Szum w tle jak oddech przestrzeni: bardzo cichy, filtrowany, krąży w stereo; jaśniejszy przy szybkim wietrze.
      const airPan = new Tone.AutoPanner(0.05).start().connect(B.rev);
      const airF = new Tone.Filter({ frequency: 1800, type: "bandpass", Q: 0.8 }).connect(airPan);
      const air = new Tone.Noise("pink"); const airV = new Tone.Volume(-36); air.connect(airV); airV.connect(airF); air.start();
      // Sonar: ten sam ping, w echu ping-pong (kropka ósemkowa w czasie błysków) i w pogłosie.
      const echo = new Tone.PingPongDelay({ delayTime: psr.P * 6, feedback: 0.38, wet: 1 }).connect(B.rev);
      const echoIn = new Tone.Volume(-9).connect(echo);
      const sonar = vol(new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.012, decay: 0.35, sustain: 0, release: 0.4 } }), -15);
      sonar.connect(B.side(B.rev)); sonar.connect(B.lim); sonar.connect(echoIn);
      const dataStamp = () => (onRecording() ? replayIdx : lastLive ? lastLive.time : 0);
      let flash = 0, stamp = null, ping = 0;
      return {
        melHz: (d) => F * 2 * HARM[mood()][clamp(d + 3, 0, 13)],
        mix: { Melodia: sonar, "Tło": pad, Szum: { output: airV }, Impuls: zap, "Piknięcie": beep, Bas: { output: bassBus } },
        nodes: [zPan, zf, crush, zap, bf2, beepRev, beep, bassBus, cheb, purr, body, cHp, cDry, cCh, cf, pad, airPan, airF, air, airV, echo, echoIn, sonar], tun: [],
        step(t, s, bar) {
          const k = flash++;
          const st = dataStamp(), fresh = st !== stamp;
          if (fresh) {
            stamp = st;
            const ch = CLOUD[mood()][ci++ % 4].map((h) => F * h);
            pad.releaseAll(t); pad.triggerAttack(ch, t + 0.05, 0.5); E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
          }
          if (fresh || k % 64 === 32) {
            const len = fresh ? 3.5 : 2.6, v = fresh ? 1 : 0.85;
            purr.triggerAttackRelease(F * 4, len, t, v); body.triggerAttackRelease(F * 8, len * 0.8, t, v * 0.9);
            Tone.Draw.schedule(() => vis.cut(), t);
          }
          if (k % 16 === 0) { airF.frequency.rampTo(lerp(900, 3200, E.bright()), 1.5); airV.volume.rampTo(-38 + E.busy() * 6, 1.5); }
          zf.frequency.setValueAtTime(lerp(7000, 11000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + (k % 2 ? 0.6 : -0.6) * (0.6 + Math.random() * 0.4), -1, 1), t);
          zap.triggerAttackRelease(0.005, t, 0.4 + Math.random() * 0.5);
          if (k % 64 === 0 && !fresh) beep.triggerAttackRelease(F * 88, 0.11, t, 0.8);
          if (fresh) { beep.triggerAttackRelease(F * 88, 0.08, t, 0.8); beep.triggerAttackRelease(F * 88, 0.08, t + 0.18, 0.8); }
          if (k % 16 !== 8) return;
          const mel = windMelody(), pi = ping % 16, d = mel ? mel[ping++ % 16] : chance(0.4) ? (ping++ * 5) % 9 : null;
          if (d == null) return;
          const hz = F * 2 * HARM[mood()][clamp(d + 3, 0, 13)];
          if (mel) E.mel(pi, t, hz);
          sonar.triggerAttackRelease(hz * 1.015, 0.25, t, 0.75 + Math.random() * 0.2); sonar.frequency.exponentialRampToValueAtTime(hz, t + 0.3); E.note(Tone.Frequency(hz).toNote(), t);
        },
      };
    },
  },

  // Krab: 30 Hz to najniższy bas. Dub: głęboki bas, akordy na słabą część taktu w długim echu, uderzenie na trzy.
  dub: {
    label: "Dub", scales: ["dorian", "aeolian"],
    make(B) {
      const echo = new Tone.FeedbackDelay({ delayTime: "8n.", feedback: 0.62, wet: 0.55 }).connect(B.rev);
      const ef = new Tone.Filter(1800, "lowpass").connect(echo);
      const skank = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "square" }, envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.1 } }), -24).connect(B.side(ef)); // w Dubie melodia jest w basie, więc w bok idą akordy
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "sine" }, envelope: { attack: 0.02, decay: 0.3, sustain: 0.8, release: 0.4 }, filterEnvelope: { baseFrequency: 200, octaves: 1 } }), -17).connect(B.lim);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 5, envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.1 } }), -13).connect(B.lim);
      const rf = new Tone.Filter({ frequency: 2500, type: "bandpass", Q: 3 }).connect(echo);
      const rim = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.04, sustain: 0 } }), -16).connect(rf);
      const line = new Motif(16, [-7, 0], 0.35);
      const prog = [0, 0, 3, 4];
      return {
        mix: { "Bas (melodia)": bass, Akordy: skank, Stopa: kick, Rimshot: rim },
        nodes: [echo, ef, skank, bass, kick, rf, rim], tun: [skank, bass, kick],
        step(t, s, bar) {
          ef.frequency.rampTo(map(E.bright(), 0, 1, 700, 3500), 2);
          echo.feedback.rampTo(0.5 + E.busy() * 0.25, 2);
          const deg = prog[bar % 4];
          if (s === 4 || s === 12) { const notes = chordDegs(deg, 3).map((x) => E.n(x, 0)); skank.triggerAttackRelease(notes, "16n", t, 0.6); E.note(notes[2], t); }
          if (s === 8) { kick.triggerAttackRelease(E.n(0, -3), "8n", t, 1); rim.triggerAttackRelease("16n", t, 0.7); Tone.Draw.schedule(() => vis.beat(), t); }
          if (s === 14 && chance(0.15 + E.busy() * 0.3)) rim.triggerAttackRelease("16n", t, 0.5); // echo „rzucone” w delay
          // Bas gra tu melodię z wiatru. Bez danych własna linia idąca za akordem.
          const mel = windMelody(), mi = (bar % 2) * 8 + (s >> 1), d = mel ? (s % 2 === 0 && mel[mi] != null ? mel[mi] - 7 : null) : line.at(s);
          if (d != null) { const bn = E.n(mel ? d : d + deg, -2); bass.triggerAttackRelease(bn, "8n", t, 0.9); if (mel) E.mel(mi, t, bn); }
          if (s === 0) E.chord(chordDegs(deg, 3).map((x) => E.n(x, -1)), t);
          if (s === 0 && bar % 4 === 3) line.mutate(0.5);
        },
      };
    },
  },

  // Krab w nowej jakości (7.12.2026, najpierw pod ?dev): te same role i proporcje co w starym, a do tego przestrzeń i dół.
  // Tło przez wolny chorus, trochę wprost; trąbka dostaje cichy cień oktawę niżej (przesunięcie wysokości, znak rozpoznawczy
  // Jona Hassella) i wolny chorus w echu; nowa warstwa Bas: niski ton 2 × F (59 Hz) przez nasycenie, narasta z każdym akordem
  // i oddycha razem z tłem. Iskry z losową siłą.
  crab2: {
    label: "Experimental", level: -3.5, /* z pomiaru: nowy bas dodał 1,8 dB */ pulseBurst: true, flashes: true, scales: ["dorian", "phrygian"],
    how: (psr) => `No drums. Every fourth turn of the pulsar is a high electric spark, ${fmt(1 / psr.P / 4, 1)} a second, circling slowly around you. Soft, detuned pads drift far behind it and breathe once every ${fmt(psr.P * 256, 1)} seconds, the spin slowed down 256 times, over a deep tone at twice the spin. A muted trumpet plays the melody written by the solar wind, in long notes with echo and a quiet shadow an octave below. Every pitch is a whole multiple of the spin.`,
    make(B) {
      const F = 1 / psr.P;
      const mood = () => (E.dark() ? "dark" : "bright");
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: 11000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), 3).connect(crush);
      let spark = 0;
      // Tło: te same rozstrojone sinusy, przez wolny chorus, w pogłosie i trochę wprost.
      const PADS = { bright: [[4, 6, 11, 15], [3, 7, 10, 14], [5, 8, 11, 13], [3, 6, 10, 13]], dark: [[4, 7, 13, 17], [3, 8, 11, 16], [5, 7, 12, 17], [3, 7, 11, 13]] };
      const pOut = new Tone.Volume(-16).connect(B.rev);
      const pDry = new Tone.Volume(-24).connect(B.lim); pOut.connect(pDry);
      const pCh = new Tone.Chorus(0.5, 4, 0.5).start().connect(pOut);
      const pf = new Tone.Filter({ frequency: 600, type: "lowpass", rolloff: -24 }).connect(pCh);
      const breathe = new Tone.LFO(F / 256, 260, 950).connect(pf.frequency).start();
      const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 4, spread: 32 }, envelope: { attack: 5, decay: 2, sustain: 0.8, release: 8 } }).connect(pf);
      // Bas: niski ton 2 × F, nasycony, żeby był słyszalny na małych głośnikach; narasta z akordem, oddycha z tłem.
      const bassBus = new Tone.Volume(-15).connect(B.lim);
      const bSat = new Tone.Chebyshev({ order: 2, wet: 0.5 }).connect(bassBus);
      const bAmp = new Tone.Gain(1).connect(bSat);
      new Tone.LFO(F / 256, 0.6, 1).connect(bAmp.gain).start();
      const bass = new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 2.5, decay: 1, sustain: 0.8, release: 4 } }).connect(bAmp);
      // Trąbka: te same próbki; echo przez wolny chorus, cichy cień oktawę niżej w pogłosie.
      const echo = new Tone.FeedbackDelay({ delayTime: "4n.", feedback: 0.42, wet: 1 }).connect(B.rev);
      const eCh = new Tone.Chorus(0.7, 3, 0.4).start().connect(echo);
      const shadowV = new Tone.Volume(-11).connect(B.rev);
      const shadow = new Tone.PitchShift({ pitch: -12, windowSize: 0.12 }).connect(shadowV);
      const tpt = vol(sampler({ "A#3": "trabka-As3", C4: "trabka-C4", "D#4": "trabka-Ds4", "G#4": "trabka-Gs4", "A#4": "trabka-As4", D5: "trabka-D5", F5: "trabka-F5", A5: "trabka-A5" }, 0.9), -18);
      tpt.connect(B.lim); tpt.connect(B.side(eCh)); tpt.connect(B.rev); tpt.connect(shadow);
      const TPT = { bright: [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 21, 22, 24], dark: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 21, 22, 23] };
      let fallback = 0;
      const blow = (hz, dur, t) => { if (!tpt.loaded) return; tpt.triggerAttackRelease(hz, dur, t, 0.72 + Math.random() * 0.16); E.note(Tone.Frequency(hz).toNote(), t); };
      return {
        melHz: (d) => F * TPT[mood()][clamp(d + 3, 0, 13)],
        mix: { Melodia: tpt, "Tło": { output: pOut }, Bas: { output: bassBus }, Impuls: zap },
        nodes: [zPan, zf, crush, zap, pOut, pDry, pCh, pf, breathe, pad, bassBus, bSat, bAmp, bass, echo, eCh, shadowV, shadow, tpt], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(lerp(9000, 13000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.6 * Math.sin(k * Math.PI / 16), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 4 ? 0.35 + Math.random() * 0.3 : 0.9 + Math.random() * 0.1));
          if (s === 0 && bar % 4 === 0) {
            const ch = PADS[mood()][(bar >> 2) % 4].slice(0, E.busy() > 0.5 ? 4 : 3).map((h) => F * h);
            pad.releaseAll(t); pad.triggerAttack(ch, t + 0.05, 0.5); E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
            bass.triggerAttackRelease(F * 2, Tone.Time("1m").toSeconds() * 3.5, t + 0.05, 0.9);
          }
          if (s % 8 !== 0) return;
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3);
          let d = mel ? mel[mi] : null;
          if (!mel && chance(0.35)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) return;
          const long = mel ? mel[(mi + 1) % 16] == null : chance(0.5);
          if (mel) E.mel(mi, t, F * TPT[mood()][clamp(d + 3, 0, 13)]);
          blow(F * TPT[mood()][clamp(d + 3, 0, 13)], long ? Tone.Time("1m").toSeconds() * 0.9 : Tone.Time("2n").toSeconds() * 0.85, t);
        },
      };
    },
  },

  // Krab, próba (autor, 18.11.2026): hipnotyczne pady w tle, niski terkot pulsara, melodia na trąbce. Wzór: Jon Hassell, Nils Petter Molvær.
  // Bez perkusji. Terkot to sam pulsar: wąskie impulsy 29,5 na sekundę, na granicy słyszalności. Wszystkie wysokości to wielokrotności
  // częstotliwości Kraba, więc trąbka i pady grają trochę „obok” naszych nut. Trąbka z próbek (autor: syntetyczna brzmiała jak syntezator).
  crab: {
    label: "Experimental", level: -1.5, pulseBurst: true, flashes: true, scales: ["dorian", "phrygian"],
    how: (psr) => `No drums. Every fourth turn of the pulsar is a high electric spark, ${fmt(1 / psr.P / 4, 1)} a second, circling slowly around you. Soft, detuned pads drift far behind it and breathe once every ${fmt(psr.P * 256, 1)} seconds, the spin slowed down 256 times. A muted trumpet plays the melody written by the solar wind, in long notes with echo. Every pitch is a whole multiple of the spin.`,
    make(B) {
      const F = 1 / psr.P; // 29,5 Hz (dziś, z ATNF; wcześniej 29,6)
      const mood = () => (E.dark() ? "dark" : "bright");
      // Impuls jak w Veli (autor: terkot 30 razy na sekundę „pierdział”), ale wyżej i rzadziej: iskra co 4. obrót (7,4 na sekundę),
      // akcent co 4. iskrę, a stereo krąży powoli wokół środka z By zamiast skakać lewo-prawo. Prędkość wiatru: jasność iskry.
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: 11000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), 3).connect(crush);
      let spark = 0;
      // Tło (autor: brzmiało jak organy): zamiast ułożonych harmonicznych i pulsowania miękkie, rozstrojone sinusy, nisko i szeroko, prawie całe
      // w pogłosie. Akordy przenikają się co 4 takty, a filtr oddycha raz na 256 obrotów (8,6 s). Gęstość wiatru: czwarty głos.
      const PADS = { bright: [[4, 6, 11, 15], [3, 7, 10, 14], [5, 8, 11, 13], [3, 6, 10, 13]], dark: [[4, 7, 13, 17], [3, 8, 11, 16], [5, 7, 12, 17], [3, 7, 11, 13]] };
      const pOut = new Tone.Volume(-16).connect(B.rev);
      const pf = new Tone.Filter({ frequency: 600, type: "lowpass", rolloff: -24 }).connect(pOut);
      const breathe = new Tone.LFO(F / 256, 260, 950).connect(pf.frequency).start();
      const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 4, spread: 32 }, envelope: { attack: 5, decay: 2, sustain: 0.8, release: 8 } }).connect(pf);
      // Trąbka z tłumikiem Harmon: prawdziwe próbki (VSCO 2 CE), długie nuty z echem i pogłosem.
      const echo = new Tone.FeedbackDelay({ delayTime: "4n.", feedback: 0.42, wet: 1 }).connect(B.rev);
      const tpt = vol(sampler({ "A#3": "trabka-As3", C4: "trabka-C4", "D#4": "trabka-Ds4", "G#4": "trabka-Gs4", "A#4": "trabka-As4", D5: "trabka-D5", F5: "trabka-F5", A5: "trabka-A5" }, 0.9), -18); // autor: zniknęła pod tłem przy -21, przy -14 dominowała na głośnikach laptopa
      tpt.connect(B.lim); tpt.connect(B.side(echo)); tpt.connect(B.rev);
      const TPT = { bright: [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 21, 22, 24], dark: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 21, 22, 23] };
      let fallback = 0;
      const blow = (hz, dur, t) => { if (!tpt.loaded) return; tpt.triggerAttackRelease(hz, dur, t, 0.8); E.note(Tone.Frequency(hz).toNote(), t); };
      return {
        melHz: (d) => F * TPT[mood()][clamp(d + 3, 0, 13)],
        mix: { Melodia: tpt, "Tło": { output: pOut }, Impuls: zap },
        nodes: [zPan, zf, crush, zap, pOut, pf, breathe, pad, echo, tpt], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(lerp(9000, 13000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.6 * Math.sin(k * Math.PI / 16), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 4 ? 0.5 : 0.95) + Math.random() * 0.05);
          if (s === 0 && bar % 4 === 0) {
            const ch = PADS[mood()][(bar >> 2) % 4].slice(0, E.busy() > 0.5 ? 4 : 3).map((h) => F * h);
            pad.releaseAll(t); pad.triggerAttack(ch, t + 0.05, 0.5); E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
          }
          // Trąbka: co pół taktu następna nuta frazy z wiatru (16 nut na 8 taktów); długa, gdy po niej pauza.
          if (s % 8 !== 0) return;
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3);
          let d = mel ? mel[mi] : null;
          if (!mel && chance(0.35)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) return;
          const long = mel ? mel[(mi + 1) % 16] == null : chance(0.5);
          if (mel) E.mel(mi, t, F * TPT[mood()][clamp(d + 3, 0, 13)]);
          blow(F * TPT[mood()][clamp(d + 3, 0, 13)], long ? Tone.Time("1m").toSeconds() * 0.9 : Tone.Time("2n").toSeconds() * 0.85, t);
        },
      };
    },
  },

  // J0437−4715, próba (autor, 18.11.2026): najdokładniejszy zegar na niebie. Czysty ton pulsara (173,69 Hz) gra bez przerwy i nigdy się nie zmienia,
  // melodia z wiatru na ciepłym, wielogłosowym padzie rozjeżdża się względem niego i wraca. Impuls jak w Krabie. Prawdziwa orbita (5,74 dnia, ATNF)
  // to forma utworu: wybiera układ współbrzmień i to, jak daleko pad odpływa od tonu, więc każdego dnia brzmi trochę inaczej.
  orbit: {
    label: "Experimental", level: -0.5, pulseBurst: true, flashes: true, melGlow: 4, scales: ["lydian", "aeolian"],
    tuning: (psr) => `pure intervals from ${fmt(1 / psr.P, 2)} Hz`,
    how: (psr) => {
      const rate = bpmFor(psr) * 4 / 60, turns = Math.round(1 / rate / psr.P), o = psr.orbit;
      return `No drums. A pure tone at ${fmt(1 / psr.P, 2)} Hz, the real spin of the pulsar, never stops and never moves. A warm pad plays the melody written by the solar wind, drifting away from that tone and coming back, and a soft bass fills its longer silences. The wind's notes swell in slowly and melt into the chords, so here you hear them more as a shift in colour than as separate notes. Once every ${turns} turns there is a high electric spark, ${fmt(rate, 1)} a second. The piece follows the real ${fmt(o.pb, 2)}-day orbit around a white dwarf: right now it is ${fmt(orbitPhase(o) * 100, 0)}% of the way round, so tomorrow it will sound a little different.`;
    },
    make(B) {
      const F = 1 / psr.P; // 173,69 Hz
      const orb = psr.orbit; // zapamiętana: przy zmianie stacji ostatni krok gra, gdy psr to już nowy pulsar
      // Oś utworu: czysty sinus o prawdziwej częstotliwości obrotu, bez żadnego ruchu.
      const axisOut = new Tone.Volume(-27).connect(B.lim);
      const axis = new Tone.Oscillator(F, "sine").connect(axisOut).start();
      // Impuls jak w Krabie: wysoka iskra na każdy krok, akcent co 4., stereo krąży jeszcze wolniej.
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: 11000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), -5).connect(crush);
      // Melodia: ciepły, wielogłosowy pad (autor). Nuty nakładają się na siebie, stroje czyste względem tonu pulsara.
      // Autor: mniej organowo, cieplej, a nuta ma się rozchodzić, nie urywać: miękka barwa z kilku alikwotów, powolne wejście, opadanie w trakcie nuty,
      // długie wybrzmienie i echo, które niesie ją dalej w pogłos.
      const chorus = new Tone.Chorus({ frequency: 0.25, delayTime: 3, depth: 0.3, wet: 0.25 }).start();
      const tail = new Tone.FeedbackDelay({ delayTime: "2n.", feedback: 0.45, wet: 1 }).connect(B.rev);
      const tailIn = new Tone.Gain(0.35).connect(tail);
      const dry = new Tone.Gain(0.3); dry.connect(B.side(B.lim)); // ciepło z dalekiego pogłosu: mało dźwięku wprost
      chorus.connect(B.side(B.rev)); chorus.connect(dry); chorus.connect(tailIn);
      const pf = new Tone.Filter({ frequency: 4000, type: "lowpass", rolloff: -12 });
      // Wzór autora: Aphex Twin, #3. Z pomiaru nagrania: prawie czyste tony około 150–300 Hz, trzy dźwięki blisko siebie, akord trzyma wiele sekund,
      // a nad nimi bardzo cichy, długi ogon alikwotów aż do kilku kHz. Stąd ciepło i poczucie wysokości naraz.
      pf.connect(chorus);
      // Organy stoją w miejscu, a w nagraniu #3 każdy dźwięk pływa niezależnie (około 10 centów) i ma wokół siebie szum. Dlatego trzy osobne głosy,
      // każdy z własnym, losowo pływającym opóźnieniem, a pod akordem szum strojony do jego dźwięków, który oddycha razem z nim.
      const padBus = new Tone.Volume(0).connect(pf);
      const voices = [0, 1, 2].map(() => {
        const d = new Tone.Delay(0.014, 0.04).connect(padBus);
        const n = new Tone.Noise("white").start(), lp = new Tone.Filter({ frequency: 2.5, type: "lowpass", rolloff: -24 }), g = new Tone.Gain(0.075);
        n.connect(lp); lp.connect(g); g.connect(d.delayTime);
        return { syn: vol(new Tone.PolySynth({ maxPolyphony: 10, voice: Tone.MonoSynth, options: { oscillator: { type: "fatcustom", partials: [1, 0.09, 0.06, 0.03, 0.02, 0.012, 0.006, 0.003, 0.002, 0.002, 0.0016, 0.0016, 0.0013, 0.0013, 0.001, 0.001, 0.0007, 0.0007], count: 3, spread: 7 }, envelope: { attack: 2.2, decay: 7, sustain: 0.35, release: 5.5 },
        filter: { type: "lowpass", Q: 0.7, rolloff: -12 }, filterEnvelope: { attack: 2.2, decay: 5, sustain: 0.6, release: 5.5, baseFrequency: 2400, octaves: 0.6, exponent: 2 } } }), -15).connect(d), parts: [d, n, lp, g] };
      });
      let vi = 0;
      const play = (f, dur, t, v) => voices[vi++ % 3].syn.triggerAttackRelease(f, dur, t, v);
      const airOut = new Tone.Volume(-12).connect(padBus);
      const airEnv = new Tone.AmplitudeEnvelope({ attack: 2.5, decay: 7, sustain: 0.35, release: 5 }).connect(airOut);
      const air = new Tone.Noise("pink").start();
      const airF = [0, 1, 2].map(() => { const b = new Tone.Filter({ frequency: 220, type: "bandpass", Q: 9 }).connect(airEnv); air.connect(b); return b; });
      // Bas wchodzi tylko w dłuższe przerwy melodii (autor): miękki, nisko, na dźwięku, na którym melodia skończyła.
      const bass = vol(new Tone.Synth({ oscillator: { type: "custom", partials: [1, 0.22, 0.05] }, envelope: { attack: 0.18, decay: 0.9, sustain: 0.7, release: 2.4 } }), -15).connect(B.lim);
      const SC = { bright: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], dark: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5] };
      const WALK = [1, 2, 3, 2]; // cztery odcinki orbity: o ile stopni przechodzi akord
      const hz = (d) => F * 2 ** Math.floor(d / 7) * SC[E.dark() ? "dark" : "bright"][((d % 7) + 7) % 7]; // od tonu pulsara w górę
      const fold = (f) => { while (f > 300) f /= 2; while (f < 145) f *= 2; return f; }; // akord zostaje blisko siebie, około 150–300 Hz
      const tune = (f, bar) => f * 2 ** ((drift(bar) + (Math.random() - 0.5) * 6) / 1200);
      const drift = (bar) => (4 + 22 * Math.sin(Math.PI * orbitPhase(orb)) ** 2) * (1 - Math.abs((bar % 16) / 8 - 1)); // odpływ od tonu pulsara w centach
      let spark = 0, fallback = 0, rests = 0, lastLow = F / 2, root = 0;
      return {
        melHz: (d) => hz(d),
        mix: { Melodia: { output: padBus }, "Tło": { output: axisOut }, Impuls: zap, Bas: bass },
        nodes: [axisOut, axis, zPan, zf, crush, zap, chorus, dry, tail, tailIn, pf, padBus, ...voices.flatMap((v) => [v.syn, ...v.parts]), airOut, airEnv, air, ...airF, bass], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(lerp(9000, 13000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.6 * Math.sin(k * Math.PI / 24), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 4 ? 0.5 : 0.95) + Math.random() * 0.05);
          if (s === 0) pf.frequency.rampTo(lerp(3000, 5000, E.bright()), 2);
          // Akord co 4 takty (około 12 s), trzy dźwięki blisko siebie. Idzie w stronę, w którą zmienił się wiatr, także gdy melodia stoi; orbita mówi, jak daleko.
          if (s === 0 && bar % 4 === 0) {
            const raw = windDegrees(0, 7), way = raw ? Math.sign(raw[15] - raw[0]) || 1 : 1;
            root = (root + way * WALK[Math.floor(orbitPhase(orb) * 4) % 4] + 14) % 7;
            const ch = [root, root + 2, root + 4].map((x) => tune(fold(hz(x)), bar));
            lastLow = fold(hz(root)); while (lastLow > 130) lastLow /= 2;
            const len = Tone.Time("1m").toSeconds() * 3.8;
            ch.forEach((f, i) => { play(f, len, t, 0.55); airF[i].frequency.rampTo(f, 1.5, t); });
            airEnv.triggerAttackRelease(len, t);
            E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
          }
          // Co pół taktu następna nuta frazy z wiatru. Pad odpływa od tonu pulsara i wraca w ciągu 16 taktów, najdalej w połowie orbity.
          if (s % 8 !== 0) return;
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3);
          let d = mel ? mel[mi] : null;
          if (!mel && chance(0.35)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) {
            // Druga pauza z rzędu i przed nami jeszcze co najmniej dwie: bas trzyma przerwę do następnej nuty.
            rests++;
            if (rests !== 2) return;
            let left = 1;
            if (mel) while (left < 8 && mel[(mi + left) % 16] == null) left++; else left = 3;
            if (left >= 2) { bass.triggerAttackRelease(lastLow, Tone.Time("2n").toSeconds() * left * 0.9, t, 0.85); E.note(Tone.Frequency(lastLow).toNote(), t); }
            return;
          }
          rests = 0;
          const n = tune(hz(d), bar);
          play(n, Tone.Time("1m").toSeconds() * 1.1, t, 0.7);
          E.note(Tone.Frequency(n).toNote(), t); if (mel) E.mel(mi, t, n);
        },
      };
    },
  },


  // J0437−4715, próba (autor, 18.11.2026): najdokładniejszy zegar na niebie. Czysty ton pulsara (173,69 Hz) gra bez przerwy i nigdy się nie zmienia,
  // melodia z wiatru na ciepłym, wielogłosowym padzie rozjeżdża się względem niego i wraca. Impuls jak w Krabie. Prawdziwa orbita (5,74 dnia, ATNF)
  // to forma utworu: wybiera układ współbrzmień i to, jak daleko pad odpływa od tonu, więc każdego dnia brzmi trochę inaczej.
  // J0437 w nowej jakości (7.12.2026, pod ?dev): autor o padzie: „organowy charakter mi nie siedzi”, „czasem jak dźwięk się
  // zaczyna, jest fajnie”. Organowo brzmiała stała część nuty (po 2 s opadała do równego, przymkniętego dźwięku). Teraz rozkwit
  // trwa dłużej (wejście 3,5 s, filtr dłużej otwarty, nuta mniej opada), a każdy głos ma bardzo wolne, nierówne oddychanie
  // filtra (raz na 8–14 s), więc moment otwierania wraca w trakcie nuty; dźwięki pływają mocniej (bliżej 5–14 centów
  // z pomiaru wzoru), szum wokół akordu głośniej (więcej powietrza), bas nasycony.
  orbit2: {
    label: "Experimental", level: 0, pulseBurst: true, flashes: true, melGlow: 4, scales: ["lydian", "aeolian"],
    tuning: (psr) => `pure intervals from ${fmt(1 / psr.P, 2)} Hz`,
    how: (psr) => {
      const rate = bpmFor(psr) * 4 / 60, turns = Math.round(1 / rate / psr.P), o = psr.orbit;
      return `No drums. A pure tone at ${fmt(1 / psr.P, 2)} Hz, the real spin of the pulsar, never stops and never moves. A warm pad plays the melody written by the solar wind, drifting away from that tone and coming back, and a soft bass fills its longer silences. The wind's notes swell in slowly and melt into the chords, so here you hear them more as a shift in colour than as separate notes. Once every ${turns} turns there is a high electric spark, ${fmt(rate, 1)} a second. The piece follows the real ${fmt(o.pb, 2)}-day orbit around a white dwarf: right now it is ${fmt(orbitPhase(o) * 100, 0)}% of the way round, so tomorrow it will sound a little different.`;
    },
    make(B) {
      const F = 1 / psr.P; // 173,69 Hz
      const orb = psr.orbit; // zapamiętana: przy zmianie stacji ostatni krok gra, gdy psr to już nowy pulsar
      // Oś utworu: czysty sinus o prawdziwej częstotliwości obrotu, bez żadnego ruchu.
      const axisOut = new Tone.Volume(-27).connect(B.lim);
      const axis = new Tone.Oscillator(F, "sine").connect(axisOut).start();
      // Impuls jak w Krabie: wysoka iskra na każdy krok, akcent co 4., stereo krąży jeszcze wolniej.
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: 11000, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), -5).connect(crush);
      // Melodia: ciepły, wielogłosowy pad (autor). Nuty nakładają się na siebie, stroje czyste względem tonu pulsara.
      // Autor: mniej organowo, cieplej, a nuta ma się rozchodzić, nie urywać: miękka barwa z kilku alikwotów, powolne wejście, opadanie w trakcie nuty,
      // długie wybrzmienie i echo, które niesie ją dalej w pogłos.
      const chorus = new Tone.Chorus({ frequency: 0.25, delayTime: 3, depth: 0.3, wet: 0.25 }).start();
      const tail = new Tone.FeedbackDelay({ delayTime: "2n.", feedback: 0.45, wet: 1 }).connect(B.rev);
      const tailIn = new Tone.Gain(0.35).connect(tail);
      const dry = new Tone.Gain(0.3); dry.connect(B.side(B.lim)); // ciepło z dalekiego pogłosu: mało dźwięku wprost
      chorus.connect(B.side(B.rev)); chorus.connect(dry); chorus.connect(tailIn);
      const pf = new Tone.Filter({ frequency: 4000, type: "lowpass", rolloff: -12 });
      // Wzór autora: Aphex Twin, #3. Z pomiaru nagrania: prawie czyste tony około 150–300 Hz, trzy dźwięki blisko siebie, akord trzyma wiele sekund,
      // a nad nimi bardzo cichy, długi ogon alikwotów aż do kilku kHz. Stąd ciepło i poczucie wysokości naraz.
      pf.connect(chorus);
      // Organy stoją w miejscu, a w nagraniu #3 każdy dźwięk pływa niezależnie (około 10 centów) i ma wokół siebie szum. Dlatego trzy osobne głosy,
      // każdy z własnym, losowo pływającym opóźnieniem, a pod akordem szum strojony do jego dźwięków, który oddycha razem z nim.
      const padBus = new Tone.Volume(0).connect(pf);
      const voices = [0, 1, 2].map(() => {
        const af = new Tone.AutoFilter({ frequency: 1 / (8 + Math.random() * 6), type: "sine", depth: 0.55, baseFrequency: 700, octaves: 2.2, filter: { type: "lowpass", rolloff: -12, Q: 0.8 } }).connect(padBus).start();
        const d = new Tone.Delay(0.014, 0.04).connect(af);
        const n = new Tone.Noise("white").start(), lp = new Tone.Filter({ frequency: 2.5, type: "lowpass", rolloff: -24 }), g = new Tone.Gain(0.1);
        n.connect(lp); lp.connect(g); g.connect(d.delayTime);
        return { af, syn: vol(new Tone.PolySynth({ maxPolyphony: 10, voice: Tone.MonoSynth, options: { oscillator: { type: "fatcustom", partials: [1, 0.09, 0.06, 0.03, 0.02, 0.012, 0.006, 0.003, 0.002, 0.002, 0.0016, 0.0016, 0.0013, 0.0013, 0.001, 0.001, 0.0007, 0.0007], count: 3, spread: 7 }, envelope: { attack: 3.5, decay: 10, sustain: 0.6, release: 6 },
        filter: { type: "lowpass", Q: 0.7, rolloff: -12 }, filterEnvelope: { attack: 3.5, decay: 9, sustain: 0.85, release: 6, baseFrequency: 2400, octaves: 0.8, exponent: 2 } } }), -15).connect(d), parts: [af, d, n, lp, g] };
      });
      // Głos melodii (autor, 7.12.2026: rozmycie mu się podoba, ale „może zdjąć trochę, niewiele”): ta sama barwa, wejście ok. 1 s
      // zamiast 3,5 s (akordy dalej narastają wolno), tak głośno jak akordy; nowa nuta wypływa, kiedy zapala się w panelu.
      const melAf = new Tone.AutoFilter({ frequency: 0.09, type: "sine", depth: 0.4, baseFrequency: 900, octaves: 2, filter: { type: "lowpass", rolloff: -12, Q: 0.8 } }).connect(pf).start(); // obok szyny akordów, osobny włącznik
      const melSyn = vol(new Tone.PolySynth({ maxPolyphony: 8, voice: Tone.MonoSynth, options: { oscillator: { type: "fatcustom", partials: [1, 0.09, 0.06, 0.03, 0.02, 0.012, 0.006, 0.003], count: 3, spread: 8 }, envelope: { attack: 1, decay: 3.5, sustain: 0.45, release: 4.5 },
        filter: { type: "lowpass", Q: 0.7, rolloff: -12 }, filterEnvelope: { attack: 1.2, decay: 4, sustain: 0.7, release: 4.5, baseFrequency: 1800, octaves: 1, exponent: 2 } } }), -15).connect(melAf);
      let vi = 0;
      const play = (f, dur, t, v) => voices[vi++ % 3].syn.triggerAttackRelease(f, dur, t, v);
      const airOut = new Tone.Volume(-9).connect(padBus);
      const airEnv = new Tone.AmplitudeEnvelope({ attack: 3.5, decay: 9, sustain: 0.55, release: 6 }).connect(airOut);
      const air = new Tone.Noise("pink").start();
      const airF = [0, 1, 2].map(() => { const b = new Tone.Filter({ frequency: 220, type: "bandpass", Q: 9 }).connect(airEnv); air.connect(b); return b; });
      // Bas wchodzi tylko w dłuższe przerwy melodii (autor): miękki, nisko, na dźwięku, na którym melodia skończyła.
      const bassSat = new Tone.Chebyshev(2).connect(B.lim);
      bassSat.wet.value = 0.2;
      const bass = vol(new Tone.Synth({ oscillator: { type: "custom", partials: [1, 0.22, 0.05] }, envelope: { attack: 0.18, decay: 0.9, sustain: 0.7, release: 2.4 } }), -19).connect(bassSat); // −4 dB ze słuchu (autor, 7.12.2026: „basy za głośno”; pomiar go nie łapie, gra tylko w dłuższych pauzach)
      const SC = { bright: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], dark: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5] };
      const WALK = [1, 2, 3, 2]; // cztery odcinki orbity: o ile stopni przechodzi akord
      const hz = (d) => F * 2 ** Math.floor(d / 7) * SC[E.dark() ? "dark" : "bright"][((d % 7) + 7) % 7]; // od tonu pulsara w górę
      const fold = (f) => { while (f > 300) f /= 2; while (f < 145) f *= 2; return f; }; // akord zostaje blisko siebie, około 150–300 Hz
      const tune = (f, bar) => f * 2 ** ((drift(bar) + (Math.random() - 0.5) * 6) / 1200);
      const drift = (bar) => (4 + 22 * Math.sin(Math.PI * orbitPhase(orb)) ** 2) * (1 - Math.abs((bar % 16) / 8 - 1)); // odpływ od tonu pulsara w centach
      let spark = 0, fallback = 0, rests = 0, lastLow = F / 2, root = 0;
      return {
        melHz: (d) => hz(d),
        mix: { Melodia: melSyn, Akordy: { output: padBus }, "Tło": { output: axisOut }, Impuls: zap, Bas: bass },
        nodes: [axisOut, axis, zPan, zf, crush, zap, chorus, dry, tail, tailIn, pf, padBus, ...voices.flatMap((v) => [v.syn, ...v.parts]), airOut, airEnv, air, ...airF, bassSat, bass, melAf, melSyn], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(lerp(9000, 13000, E.bright()), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.6 * Math.sin(k * Math.PI / 24), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 4 ? 0.5 : 0.95) + Math.random() * 0.05);
          if (s === 0) pf.frequency.rampTo(lerp(3000, 5000, E.bright()), 2);
          // Akord co 4 takty (około 12 s), trzy dźwięki blisko siebie. Idzie w stronę, w którą zmienił się wiatr, także gdy melodia stoi; orbita mówi, jak daleko.
          if (s === 0 && bar % 4 === 0) {
            const raw = windDegrees(0, 7), way = raw ? Math.sign(raw[15] - raw[0]) || 1 : 1;
            root = (root + way * WALK[Math.floor(orbitPhase(orb) * 4) % 4] + 14) % 7;
            const ch = [root, root + 2, root + 4].map((x) => tune(fold(hz(x)), bar));
            lastLow = fold(hz(root)); while (lastLow > 130) lastLow /= 2;
            const len = Tone.Time("1m").toSeconds() * 3.8;
            ch.forEach((f, i) => { play(f, len, t, 0.55); airF[i].frequency.rampTo(f, 1.5, t); });
            airEnv.triggerAttackRelease(len, t);
            E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
          }
          // Co pół taktu następna nuta frazy z wiatru. Pad odpływa od tonu pulsara i wraca w ciągu 16 taktów, najdalej w połowie orbity.
          if (s % 8 !== 0) return;
          const mel = windMelody(), mi = (bar % 8) * 2 + (s >> 3);
          let d = mel ? mel[mi] : null;
          if (!mel && chance(0.35)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) {
            // Druga pauza z rzędu i przed nami jeszcze co najmniej dwie: bas trzyma przerwę do następnej nuty.
            rests++;
            if (rests !== 2) return;
            let left = 1;
            if (mel) while (left < 8 && mel[(mi + left) % 16] == null) left++; else left = 3;
            if (left >= 2) { bass.triggerAttackRelease(lastLow, Tone.Time("2n").toSeconds() * left * 0.9, t, 0.85); E.note(Tone.Frequency(lastLow).toNote(), t); }
            return;
          }
          rests = 0;
          const n = tune(hz(d), bar);
          melSyn.triggerAttackRelease(n, Tone.Time("1m").toSeconds() * 0.9, t, 0.7);
          E.note(Tone.Frequency(n).toNote(), t); if (mel) E.mel(mi, t, n);
        },
      };
    },
  },
  // B2255+58 (od 17.11.2026, wcześniej J0437): 162,9 błysku na minutę, każdy błysk to uderzenie, tempo liquid drum and bass. Szybki rytm pod wolnym chórem i szkłem.
  glass: {
    label: "Liquid drum and bass", level: -7, melShift: 5, thin: true, tempoFloor: 100, pulseBurst: true, scales: ["lydian", "aeolian"],
    make(B) {
      const vf = new Tone.Filter({ frequency: 900, type: "bandpass", Q: 0.8 }).connect(B.rev);
      const choir = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 4, spread: 25 }, envelope: { attack: 3, decay: 1, sustain: 0.8, release: 6 } }), -23).connect(vf);
      const vib = new Tone.Vibrato(5.5, 0.06).connect(B.rev);
      // Kilka głosów: nuta melodii wybrzmiewa, zamiast urywać się na następnej.
      const glass = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: 0.03, decay: 3, sustain: 0, release: 3 } }), -22).connect(B.side(vib));
      // Perkusja z prawdziwych próbek. Dwa pliki pod różnymi nutami: uderzenia nie są identyczne, a wysokość się nie zmienia.
      const kick = vol(sampler({ C2: "dnb-stopa" }, 0.1), -13).connect(B.lim);
      const snare = vol(sampler({ C3: "dnb-werbel-1", D3: "dnb-werbel-2" }, 0.1), -17);
      snare.connect(B.lim); snare.connect(B.rev);
      const ghost = vol(sampler({ C3: "dnb-ghost" }, 0.05), -18).connect(B.lim);
      const hat = vol(sampler({ C3: "dnb-hat-1", D3: "dnb-hat-2" }, 0.03), -25).connect(B.lim);
      const ohat = vol(sampler({ C3: "dnb-ohat" }, 0.1), -24).connect(B.lim);
      const shaker = vol(sampler({ C3: "dnb-shaker" }, 0.03), -26).connect(B.lim);
      // Bas: niski i łagodny, miękkie wejście i poślizg między nutami.
      const sub = vol(new Tone.Synth({ portamento: 0.07, oscillator: { type: "custom", partials: [1, 0.12] }, envelope: { attack: 0.035, decay: 0.15, sustain: 0.85, release: 0.2 } }), -11).connect(B.lim);
      // Tło melodyczne: to samo miękkie brzmienie co chór, wolno idzie po dźwiękach akordu.
      const pad2 = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 18 }, envelope: { attack: 0.5, decay: 1, sustain: 0.5, release: 3 } }), -25).connect(vf);
      const motif = new Motif(16, [5, 12], 0.4);
      // Stopa prosta i cicha, łamie się werbel: co drugi takt mocne uderzenie spóźnia się o ósemkę, a między nimi grają ciche. Pozycje to szesnastki.
      const BREAK = [{ kick: [0, 10], snare: [4, 12], ghost: [7, 9, 15] }, { kick: [0, 10], snare: [4, 14], ghost: [7, 9, 12, 15] }];
      // Bas na dwa takty: buum buum bum bum bum buum, pozycja w szesnastkach i długość.
      const BASS = [[0, 6], [6, 6], [12, 2], [14, 2], [16, 2], [20, 8]];
      const padTones = [4, 6, 7, 9, 7, 6];
      const prog = [0, 3, 5, 4];
      let chordDeg = prog[0];
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      return {
        mix: { Melodia: glass, Akordy: choir, "Tło": pad2, Bas: sub, Stopa: kick, Werbel: snare, "Werbel cichy": ghost, "Hi-hat": hat, "Otwarty hi-hat": ohat, Shaker: shaker },
        nodes: [vf, choir, pad2, vib, glass, kick, snare, ghost, hat, ohat, shaker, sub], tun: [choir, pad2, glass, sub],
        step(t, s, bar) {
          vf.frequency.rampTo(map(E.bright(), 0, 1, 600, 1600), 2, t);
          // Impuls pulsara nie gra ciągle: krótki błysk co 4 takty.
          if (M.kind === "tone" && s === 0 && bar % 4 === 0) { A.starVol.volume.setValueAtTime(-30, t); A.starVol.volume.linearRampToValueAtTime(-80, t + 0.3); }
          // Akord co 8 taktów, około 11 s: pod szybkim rytmem chór ma płynąć wolno.
          if (s === 0 && bar % 8 === 0) {
            const part = (bar / 8) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = chordDegs(chordDeg, 4).map((x) => E.n(x, -1));
            choir.releaseAll(t); choir.triggerAttack(notes, t, 0.5); E.chord(notes, t);
          }
          // Co 32 takty dwa takty samego chóru i melodii.
          if (bar % 32 < 30) {
            if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
            const br = BREAK[bar % 2];
            if (br.kick.includes(s)) fire(kick, "C2", t, 1);
            if (br.snare.includes(s)) fire(snare, bar % 4 === 3 ? "D3" : "C3", t, 0.9);
            if (br.ghost.includes(s) || (E.busy() > 0.3 && s === 13)) fire(ghost, "C3", t, 0.5 + Math.random() * 0.3);
            if (s % 2 === 0 && s !== 14) fire(hat, s % 4 ? "D3" : "C3", t, s % 4 ? 0.8 : 0.55);
            if (s === 14) fire(ohat, "C3", t, 0.7);
            if (s % 2 === 1) fire(shaker, "C3", t, 0.4 + E.busy() * 0.4);
            // Wysokości basu pisze wiatr, pierwsza nuta to zawsze podstawa akordu. Co drugi raz ostatnia nuta jest dłuższa.
            const pos = (bar % 2) * 16 + s, nb = BASS.findIndex(([at]) => at === pos);
            if (nb >= 0) {
              const w = windDegrees(0, 4), last = nb === BASS.length - 1;
              const deg = chordDeg + (nb === 0 || !w ? [0, 0, 2, 4, 2, 0][nb] : [0, 2, 4, 6, 7][w[nb * 2]]); // tylko dźwięki akordu, żeby bas nie gryzł się z melodią
              sub.triggerAttackRelease(E.n(deg, -3), (BASS[nb][1] + (last && bar % 4 === 3 ? 3 : 0)) * Tone.Time("16n").toSeconds(), t, nb < 2 || last ? 0.9 : 0.75);
            }
          }
          if (s === 0 && bar % 2 === 0) pad2.triggerAttackRelease(E.n(chordDeg + padTones[(bar / 2) % padTones.length], 0), 2.5, t, 0.5);
          // Melodia ćwierćnutami, fraza na 4 takty: jeden pomiar wiatru na ćwierćnutę.
          if (s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? (mel[i] != null ? 5 + mel[i] : null) : motif.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              glass.triggerAttackRelease(n, "2n", t, 0.5 + Math.min(windChange(i) / 12, 1) * 0.3);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
      };
    },
  },


  // B2255+58 (od 17.11.2026, wcześniej J0437): 162,9 błysku na minutę, każdy błysk to uderzenie, tempo liquid drum and bass. Szybki rytm pod wolnym chórem i szkłem.
  // Liquid w nowej jakości (7.12.2026, pod ?dev na B2255): te same instrumenty i rytm; chór z noną, przez wolny chorus
  // i trochę wprost (nie tylko w pogłosie), akordy i tło pompują pod stopą i werblem, bas nasycony, szkło też w echu,
  // hi-hat i shaker z losową siłą.
  glass2: {
    label: "Liquid drum and bass", level: -7.5, melShift: 5, thin: true, tempoFloor: 100, pulseBurst: true, scales: ["lydian", "aeolian"],
    make(B) {
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      const duck = (t, k = 1) => { for (const [g, depth] of pumps) { const d = 1 - (1 - depth) * k; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(d, t); g.gain.linearRampToValueAtTime(1, t + 0.25); } };
      const vf = new Tone.Filter({ frequency: 900, type: "bandpass", Q: 0.8 });
      const vCh = new Tone.Chorus(0.6, 3.5, 0.45).start();
      vf.connect(vCh); vCh.connect(pumped(B.rev, 0.55)); vCh.connect(pumped(B.lim, 0.55));
      const choir = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 4, spread: 25 }, envelope: { attack: 3, decay: 1, sustain: 0.8, release: 6 } }), -27.5).connect(vf); // z pomiaru 7.12.2026: przy −23 akordy wyszły −7,5 względem stopy (stary −16), cel ok. −12
      const vib = new Tone.Vibrato(5.5, 0.06).connect(B.rev);
      const glassEcho = new Tone.Gain(0.35).connect(B.side(B.delay));
      // Kilka głosów: nuta melodii wybrzmiewa, zamiast urywać się na następnej.
      const glass = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: 0.03, decay: 3, sustain: 0, release: 3 } }), -22).connect(B.side(vib));
      glass.connect(glassEcho);
      // Perkusja z prawdziwych próbek. Dwa pliki pod różnymi nutami: uderzenia nie są identyczne, a wysokość się nie zmienia.
      const kick = vol(sampler({ C2: "dnb-stopa" }, 0.1), -13).connect(B.lim);
      const snare = vol(sampler({ C3: "dnb-werbel-1", D3: "dnb-werbel-2" }, 0.1), -17);
      snare.connect(B.lim); snare.connect(B.rev);
      const ghost = vol(sampler({ C3: "dnb-ghost" }, 0.05), -18).connect(B.lim);
      const hat = vol(sampler({ C3: "dnb-hat-1", D3: "dnb-hat-2" }, 0.03), -25).connect(B.lim);
      const ohat = vol(sampler({ C3: "dnb-ohat" }, 0.1), -24).connect(B.lim);
      const shaker = vol(sampler({ C3: "dnb-shaker" }, 0.03), -26).connect(B.lim);
      // Bas: niski i łagodny, miękkie wejście i poślizg między nutami.
      const subSat = new Tone.Chebyshev(2).connect(B.lim);
      subSat.wet.value = 0.22;
      const sub = vol(new Tone.Synth({ portamento: 0.07, oscillator: { type: "custom", partials: [1, 0.12] }, envelope: { attack: 0.035, decay: 0.15, sustain: 0.85, release: 0.2 } }), -11).connect(subSat);
      // Tło melodyczne: to samo miękkie brzmienie co chór, wolno idzie po dźwiękach akordu.
      const pad2 = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 18 }, envelope: { attack: 0.5, decay: 1, sustain: 0.5, release: 3 } }), -27.5).connect(vf); // tło: przy −25 było −12,8 (stary −17,8), cel ok. −15
      const motif = new Motif(16, [5, 12], 0.4);
      // Stopa prosta i cicha, łamie się werbel: co drugi takt mocne uderzenie spóźnia się o ósemkę, a między nimi grają ciche. Pozycje to szesnastki.
      const BREAK = [{ kick: [0, 10], snare: [4, 12], ghost: [7, 9, 15] }, { kick: [0, 10], snare: [4, 14], ghost: [7, 9, 12, 15] }];
      // Bas na dwa takty: buum buum bum bum bum buum, pozycja w szesnastkach i długość.
      const BASS = [[0, 6], [6, 6], [12, 2], [14, 2], [16, 2], [20, 8]];
      const padTones = [4, 6, 7, 9, 7, 6];
      const prog = [0, 3, 5, 4];
      let chordDeg = prog[0];
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      return {
        mix: { Melodia: glass, Akordy: choir, "Tło": pad2, Bas: sub, Stopa: kick, Werbel: snare, "Werbel cichy": ghost, "Hi-hat": hat, "Otwarty hi-hat": ohat, Shaker: shaker },
        nodes: [vf, vCh, choir, pad2, vib, glassEcho, glass, kick, snare, ghost, hat, ohat, shaker, subSat, sub, ...pumps.map(([g]) => g)], tun: [choir, pad2, glass, sub],
        step(t, s, bar) {
          vf.frequency.rampTo(map(E.bright(), 0, 1, 600, 1600), 2, t);
          // Impuls pulsara nie gra ciągle: krótki błysk co 4 takty.
          if (M.kind === "tone" && s === 0 && bar % 4 === 0) { A.starVol.volume.setValueAtTime(-30, t); A.starVol.volume.linearRampToValueAtTime(-80, t + 0.3); }
          // Akord co 8 taktów, około 11 s: pod szybkim rytmem chór ma płynąć wolno.
          if (s === 0 && bar % 8 === 0) {
            const part = (bar / 8) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = [...chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), E.n(chordDeg + 8, -1)]; // z noną
            choir.releaseAll(t); choir.triggerAttack(notes, t, 0.5); E.chord(notes, t);
          }
          // Co 32 takty dwa takty samego chóru i melodii.
          if (bar % 32 < 30) {
            if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
            const br = BREAK[bar % 2];
            if (br.kick.includes(s)) { fire(kick, "C2", t, 1); duck(t); }
            if (br.snare.includes(s)) { fire(snare, bar % 4 === 3 ? "D3" : "C3", t, 0.9); duck(t, 0.6); }
            if (br.ghost.includes(s) || (E.busy() > 0.3 && s === 13)) fire(ghost, "C3", t, 0.5 + Math.random() * 0.3);
            if (s % 2 === 0 && s !== 14) fire(hat, s % 4 ? "D3" : "C3", t, (s % 4 ? 0.72 : 0.5) + Math.random() * 0.15);
            if (s === 14) fire(ohat, "C3", t, 0.7);
            if (s % 2 === 1) fire(shaker, "C3", t, 0.35 + E.busy() * 0.4 + Math.random() * 0.1);
            // Wysokości basu pisze wiatr, pierwsza nuta to zawsze podstawa akordu. Co drugi raz ostatnia nuta jest dłuższa.
            const pos = (bar % 2) * 16 + s, nb = BASS.findIndex(([at]) => at === pos);
            if (nb >= 0) {
              const w = windDegrees(0, 4), last = nb === BASS.length - 1;
              const deg = chordDeg + (nb === 0 || !w ? [0, 0, 2, 4, 2, 0][nb] : [0, 2, 4, 6, 7][w[nb * 2]]); // tylko dźwięki akordu, żeby bas nie gryzł się z melodią
              sub.triggerAttackRelease(E.n(deg, -3), (BASS[nb][1] + (last && bar % 4 === 3 ? 3 : 0)) * Tone.Time("16n").toSeconds(), t, nb < 2 || last ? 0.9 : 0.75);
            }
          }
          if (s === 0 && bar % 2 === 0) pad2.triggerAttackRelease(E.n(chordDeg + padTones[(bar / 2) % padTones.length], 0), 2.5, t, 0.5);
          // Melodia ćwierćnutami, fraza na 4 takty: jeden pomiar wiatru na ćwierćnutę.
          if (s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? (mel[i] != null ? 5 + mel[i] : null) : motif.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              glass.triggerAttackRelease(n, "2n", t, 0.5 + Math.min(windChange(i) / 12, 1) * 0.3);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
      };
    },
  },

  // Liquid, krok dalej (autor, 7.12.2026: „nie różni się tak diametralnie jak Deep czy Minimal”, wybrał wszystkie trzy
  // pomysły; wzór LTJ Bukem, Calibre; cechy stylu, bez kopiowania): Rhodes z FM zamiast chóru (akordy z septymą i noną bez
  // prymy, tremolo w stereo, na raz i dogranie w poprzek taktu), smyczki z próbek (wiolonczele i skrzypce) jako długie tło
  // zamiast padu, ciepły bas: gruba piła przez filtr, który lekko się otwiera, z sinusem pod spodem. Akord co 4 takty.
  // Perkusja, melodia (szkło) i rytm bez zmian. Pod ?dev na B2255.
  glass3: {
    label: "Liquid drum and bass", level: -5.5, // z pomiaru 7.12.2026 (−7,5 → −6 → −5,5)
    melShift: 5, thin: true, tempoFloor: 100, pulseBurst: true, scales: ["lydian", "aeolian"],
    make(B) {
      const pumps = [];
      const pumped = (dest, depth) => { const g = new Tone.Gain(1).connect(dest); pumps.push([g, depth]); return g; };
      const duck = (t, k = 1) => { for (const [g, depth] of pumps) { const d = 1 - (1 - depth) * k; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(d, t); g.gain.linearRampToValueAtTime(1, t + 0.25); } };
      const vf = new Tone.Filter({ type: "highpass", frequency: 160 });
      const vCh = new Tone.Chorus(0.6, 3.5, 0.45).start();
      vf.connect(vCh); vCh.connect(pumped(B.rev, 0.55)); vCh.connect(pumped(B.lim, 0.55));
      // Rhodes: FM 1:1 z szybko gasnącym modulatorem (młoteczek), przez tremolo w stereo i chorus.
      const trem = new Tone.Tremolo({ frequency: 4.2, depth: 0.35, spread: 160 }).start();
      const rhF = new Tone.Filter({ type: "lowpass", frequency: 2600, rolloff: -12 });
      rhF.connect(trem); trem.connect(vf);
      const choir = vol(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 1, modulationIndex: 3.2, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.003, decay: 2.6, sustain: 0.28, release: 1.1 }, modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0.12, release: 0.6 } }), -21).connect(rhF);
      const vib = new Tone.Vibrato(5.5, 0.06).connect(B.rev);
      const glassEcho = new Tone.Gain(0.35).connect(B.side(B.delay));
      // Kilka głosów: nuta melodii wybrzmiewa, zamiast urywać się na następnej.
      const glass = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: 0.03, decay: 3, sustain: 0, release: 3 } }), -22).connect(B.side(vib));
      glass.connect(glassEcho);
      // Perkusja z prawdziwych próbek. Dwa pliki pod różnymi nutami: uderzenia nie są identyczne, a wysokość się nie zmienia.
      const kick = vol(sampler({ C2: "dnb-stopa" }, 0.1), -13).connect(B.lim);
      const snare = vol(sampler({ C3: "dnb-werbel-1", D3: "dnb-werbel-2" }, 0.1), -17);
      snare.connect(B.lim); snare.connect(B.rev);
      const ghost = vol(sampler({ C3: "dnb-ghost" }, 0.05), -18).connect(B.lim);
      const hat = vol(sampler({ C3: "dnb-hat-1", D3: "dnb-hat-2" }, 0.03), -25).connect(B.lim);
      const ohat = vol(sampler({ C3: "dnb-ohat" }, 0.1), -24).connect(B.lim);
      const shaker = vol(sampler({ C3: "dnb-shaker" }, 0.03), -26).connect(B.lim);
      // Bas: niski i łagodny, miękkie wejście i poślizg między nutami.
      const subSat = new Tone.Chebyshev(2).connect(B.lim);
      subSat.wet.value = 0.22;
      const sub = vol(new Tone.Synth({ portamento: 0.07, oscillator: { type: "sine" }, envelope: { attack: 0.03, decay: 0.15, sustain: 0.85, release: 0.2 } }), -13.5).connect(subSat); // −0,5 dB ze słuchu (autor, 7.12.2026: bas „po chwili może być męczący”)
      // Ciepły bas nad sinusem: gruba piła przez filtr, który przy każdej nucie lekko się otwiera (jak w liquidowych liniach basu).
      const warm = vol(new Tone.MonoSynth({ portamento: 0.07, oscillator: { type: "fatsawtooth", count: 2, spread: 12 }, filter: { type: "lowpass", rolloff: -24, Q: 1.5 }, envelope: { attack: 0.02, decay: 0.3, sustain: 0.6, release: 0.2 }, filterEnvelope: { attack: 0.03, decay: 0.35, sustain: 0.3, release: 0.3, baseFrequency: 110, octaves: 1.7 } }), -20.5).connect(subSat); // −0,5 dB ze słuchu, jak wyżej
      // Tło melodyczne: to samo miękkie brzmienie co chór, wolno idzie po dźwiękach akordu.
      const strHp = new Tone.Filter({ type: "highpass", frequency: 150 });
      strHp.connect(pumped(B.rev, 0.6)); strHp.connect(pumped(B.lim, 0.6));
      const strings = new Tone.Volume(-2.5).connect(strHp); // ze słuchu (autor, 7.12.2026: po przyciszeniu do −8 „smyczki są za cicho”, potem „ciut głośniej”)
      const cello = vol(sampler({ D3: "th-wiolonczela-D3", F3: "th-wiolonczela-F3", A3: "th-wiolonczela-A3", C4: "th-wiolonczela-C4", E4: "th-wiolonczela-E4", G4: "th-wiolonczela-G4" }, 2.5), -24).connect(strings);
      const violin = vol(sampler({ G3: "th-skrzypce-G3", B3: "th-skrzypce-B3", D4: "th-skrzypce-D4", "F#4": "th-skrzypce-Fs4", A4: "th-skrzypce-A4", C5: "th-skrzypce-C5", E5: "th-skrzypce-E5" }, 2.5), -28).connect(strings);
      const motif = new Motif(16, [5, 12], 0.4);
      // Stopa prosta i cicha, łamie się werbel: co drugi takt mocne uderzenie spóźnia się o ósemkę, a między nimi grają ciche. Pozycje to szesnastki.
      const BREAK = [{ kick: [0, 10], snare: [4, 12], ghost: [7, 9, 15] }, { kick: [0, 10], snare: [4, 14], ghost: [7, 9, 12, 15] }];
      // Bas na dwa takty: buum buum bum bum bum buum, pozycja w szesnastkach i długość.
      const BASS = [[0, 6], [6, 6], [12, 2], [14, 2], [16, 2], [20, 8]];
      const padTones = [4, 6, 7, 9, 7, 6];
      const prog = [0, 3, 5, 4];
      let chordDeg = prog[0], voicing = [];
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      return {
        mix: { Melodia: glass, Akordy: choir, "Tło": { output: strings }, Bas: warm, "Bas niski": sub, Stopa: kick, Werbel: snare, "Werbel cichy": ghost, "Hi-hat": hat, "Otwarty hi-hat": ohat, Shaker: shaker },
        nodes: [vf, vCh, trem, rhF, choir, strHp, strings, cello, violin, vib, glassEcho, glass, kick, snare, ghost, hat, ohat, shaker, subSat, sub, warm, ...pumps.map(([g]) => g)], tun: [choir, glass, sub, warm],
        step(t, s, bar) {
          rhF.frequency.rampTo(map(E.bright(), 0, 1, 1800, 3600), 2, t);
          // Impuls pulsara nie gra ciągle: krótki błysk co 4 takty.
          if (M.kind === "tone" && s === 0 && bar % 4 === 0) { A.starVol.volume.setValueAtTime(-30, t); A.starVol.volume.linearRampToValueAtTime(-80, t + 0.3); }
          // Akord co 4 takty (ok. 6 s). Rhodes bez prymy (tercja, kwinta, septyma, nona), prymę gra bas; smyczki: wiolonczele pryma i kwinta, skrzypce tercja i septyma.
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            voicing = [2, 4, 6, 8].map((x) => E.n(chordDeg + x, -1));
            cello.releaseAll(t); violin.releaseAll(t);
            if (cello.loaded) cello.triggerAttack([E.n(chordDeg, -2), E.n(chordDeg + 4, -2)], t, 0.5);
            if (violin.loaded) violin.triggerAttack([E.n(chordDeg + 2, 0), E.n(chordDeg + 6, -1)], t + 0.04, 0.45);
            E.chord(voicing, t);
          }
          // Rhodes: na raz (dłużej) i dogranie na „i” trójki, czasem też przed czwórką; lekko rozłożone jak ręką.
          if (voicing.length && (s === 0 || s === 10 || (s === 14 && E.busy() > 0.25))) {
            const v = s === 0 ? 0.55 : 0.4;
            voicing.forEach((n, k) => choir.triggerAttackRelease(n, s === 0 ? "2n" : "8n", t + k * 0.008, v + Math.random() * 0.06));
          }
          // Co 32 takty dwa takty samego chóru i melodii.
          if (bar % 32 < 30) {
            if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
            const br = BREAK[bar % 2];
            if (br.kick.includes(s)) { fire(kick, "C2", t, 1); duck(t); }
            if (br.snare.includes(s)) { fire(snare, bar % 4 === 3 ? "D3" : "C3", t, 0.9); duck(t, 0.6); }
            if (br.ghost.includes(s) || (E.busy() > 0.3 && s === 13)) fire(ghost, "C3", t, 0.5 + Math.random() * 0.3);
            if (s % 2 === 0 && s !== 14) fire(hat, s % 4 ? "D3" : "C3", t, (s % 4 ? 0.72 : 0.5) + Math.random() * 0.15);
            if (s === 14) fire(ohat, "C3", t, 0.7);
            if (s % 2 === 1) fire(shaker, "C3", t, 0.35 + E.busy() * 0.4 + Math.random() * 0.1);
            // Wysokości basu pisze wiatr, pierwsza nuta to zawsze podstawa akordu. Co drugi raz ostatnia nuta jest dłuższa.
            const pos = (bar % 2) * 16 + s, nb = BASS.findIndex(([at]) => at === pos);
            if (nb >= 0) {
              const w = windDegrees(0, 4), last = nb === BASS.length - 1;
              const deg = chordDeg + (nb === 0 || !w ? [0, 0, 2, 4, 2, 0][nb] : [0, 2, 4, 6, 7][w[nb * 2]]); // tylko dźwięki akordu, żeby bas nie gryzł się z melodią
              const len = (BASS[nb][1] + (last && bar % 4 === 3 ? 3 : 0)) * Tone.Time("16n").toSeconds(), vv = nb < 2 || last ? 0.9 : 0.75;
              sub.triggerAttackRelease(E.n(deg, -3), len, t, vv); warm.triggerAttackRelease(E.n(deg, -2), len, t, vv);
            }
          }
          // Melodia ćwierćnutami, fraza na 4 takty: jeden pomiar wiatru na ćwierćnutę.
          if (s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? (mel[i] != null ? 5 + mel[i] : null) : motif.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              glass.triggerAttackRelease(n, "2n", t, 0.5 + Math.min(windChange(i) / 12, 1) * 0.3);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
      };
    },
  },
  // B1706−16 (od 19.11.2026): 91,9 błysku na minutę, każdy błysk to ćwierćnuta, tempo hip-hopu bez mnożenia. Boom bap w stylu lo-fi:
  // perkusja z próbek ze swingiem, głęboki bas 808, akordy na pianinie przez filtr i falowanie taśmy, melodia z wiatru na wibrafonie, trzaski płyty.
  hiphop2: { label: "Hip-hop", level: 0, /* z pomiaru 8.12.2026 */ melShift: 4, pulseRole: "Hi-hat", thin: true, scales: ["dorian", "aeolian"], make(B) { return GENRES.hiphop.make(B, true); } },
  hiphop: {
    label: "Hip-hop", level: -1, melShift: 4, pulseRole: "Hi-hat", thin: true, scales: ["dorian", "aeolian"],
    make(B, q) { // q: nowa jakość (8.12.2026, pod ?dev jako hiphop2)
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      const kick = vol(sampler({ C2: "hh-stopa-1", D2: "hh-stopa-2" }, 0.2), -12).connect(B.lim);
      const snare = vol(sampler({ C3: "hh-werbel-1", D3: "hh-werbel-2" }, 0.2), -16);
      snare.connect(B.lim); snare.connect(B.rev);
      const clap = vol(sampler({ C3: "hh-klask" }, 0.2), -22);
      clap.connect(B.lim); clap.connect(B.rev);
      const hat = vol(sampler({ C3: "hh-hat-1", D3: "hh-hat-2" }, 0.05), -22).connect(B.lim);
      // Bas 808: sinus z poślizgiem; lekkie nasycenie dokłada alikwoty, żeby był słyszalny także na małych głośnikach.
      const sat = new Tone.Chebyshev(2).connect(B.lim); sat.wet.value = q ? 0.45 : 0.25; // q: mocniej, słychać na małych głośnikach
      const bass = vol(new Tone.MonoSynth({ portamento: 0.04, oscillator: { type: "sine" }, filter: { type: "lowpass", frequency: 300, rolloff: -12 }, envelope: { attack: 0.005, decay: 0.6, sustain: 0.55, release: 0.25 }, filterEnvelope: { attack: 0.001, decay: 0.1, sustain: 1, release: 0.2, baseFrequency: 300, octaves: 0 } }), -12).connect(sat);
      // Akordy: pianino przyciemnione filtrem i lekko pływające jak stara taśma.
      const wow = new Tone.Vibrato({ frequency: 0.55, depth: 0.06 });
      const pPump = new Tone.Gain(1).connect(B.side(B.lim)); pPump.connect(B.rev);
      const pCh = q ? new Tone.Chorus(0.6, 3, 0.35).start() : null; // q: wolny chorus na pianinie
      if (pCh) { wow.connect(pCh); pCh.connect(pPump); } else wow.connect(pPump);
      const pf = new Tone.Filter({ type: "lowpass", frequency: 1800, rolloff: -12 }).connect(wow);
      // Pompowanie (q): akordy przysiadają pod stopą.
      const pumpOn = (g, t, depth) => { if (!q) return; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1 - depth, t); g.gain.linearRampToValueAtTime(1, t + 0.28); };

      const piano = vol(sampler({ F3: "hh-pianino-F3", A3: "hh-pianino-A3", "C#4": "hh-pianino-Cs4", F4: "hh-pianino-F4", A4: "hh-pianino-A4", "C#5": "hh-pianino-Cs5", F5: "hh-pianino-F5", A5: "hh-pianino-A5" }, 0.8), -27).connect(pf);
      // Melodia: wibrafon miękkimi pałkami, z echem w tempie.
      const vib = vol(sampler({ E4: "hh-wibrafon-E4", G4: "hh-wibrafon-G4", B4: "hh-wibrafon-B4", D5: "hh-wibrafon-D5", F5: "hh-wibrafon-F5", A5: "hh-wibrafon-A5", C6: "hh-wibrafon-C6", E6: "hh-wibrafon-E6" }, 1.2), -34);
      vib.connect(B.side(B.lim)); vib.connect(B.side(B.delay)); if (q) vib.connect(B.rev); // q: wibrafon też w pogłosie
      // Tło: trzaski i szum płyty winylowej.
      const vinyl = new Tone.Volume(0).connect(B.lim);
      const hissF = new Tone.Filter({ type: "bandpass", frequency: 3500, Q: 0.6 }).connect(vinyl);
      const hissOut = new Tone.Volume(-42).connect(hissF);
      const hiss = new Tone.Noise("pink").connect(hissOut).start();
      const crackF = new Tone.Filter({ type: "highpass", frequency: 1500 }).connect(vinyl);
      const crack = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0005, decay: 0.002, sustain: 0 } }), -22).connect(crackF);
      // Boom bap: stopa na 1 i przed 3, werbel na 2 i 4, co drugi takt stopa się przesuwa. Pozycje to szesnastki.
      const KICK = [[0, 10], [0, 7, 10, 15]];
      const prog = [0, 5, 3, 4];
      let chordDeg = 0;
      const melody = new Motif(16, [2, 9], 0.4);
      return {
        mix: { Melodia: vib, Akordy: piano, Bas: bass, Stopa: kick, Werbel: snare, Klaps: clap, "Hi-hat": hat, "Tło": { output: vinyl } },
        nodes: [kick, snare, clap, hat, sat, bass, wow, pPump, ...(pCh ? [pCh] : []), pf, piano, vib, vinyl, hissF, hiss, hissOut, crackF, crack], tun: [bass],
        step(t, s, bar) {
          const sixteenth = Tone.Time("16n").toSeconds(), at = s % 2 ? t + sixteenth * 0.28 : t; // swing na nieparzystych szesnastkach
          const phrase = bar % 16, drop = phrase === 15; // ostatni takt frazy bez bębnów
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            E.chord(chordDegs(chordDeg, 4).map((x) => E.n(x, -1)), t);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Akord na raz i spóźniony na „i” dwójki, jak cięty z płyty.
          if (s === 0 || (s === 7 && bar % 2 === 1)) {
            const notes = [...chordDegs(chordDeg, 4), ...(q ? [chordDeg + 8] : [])].map((x) => E.n(x, -1)); // q: z noną
            notes.forEach((n, k) => fire(piano, n, at + k * 0.012, s === 0 ? 0.55 : 0.4));
          }
          if (s === 0 || s === 7) piano.releaseAll(at + sixteenth * (s === 0 ? 6 : 8));
          if (!drop) {
            if (KICK[bar % 2].includes(s)) { fire(kick, s === 0 ? "C2" : "D2", at, s === 0 ? 1 : 0.8); pumpOn(pPump, at, 0.35); }
            if (s === 4 || s === 12) { fire(snare, bar % 4 === 3 && s === 12 ? "D3" : "C3", at, q ? 0.82 + Math.random() * 0.14 : 0.9); fire(clap, "C3", at + 0.008, q ? 0.6 + Math.random() * 0.15 : 0.7); }
            if (s % 4 === 2) fire(hat, "D3", at, 0.45 + Math.random() * 0.15);
            if (E.busy() > 0.35 && s % 2 === 1) fire(hat, "D3", at, 0.25 + Math.random() * 0.1);
            // Bas idzie za stopą: długa nuta na raz, krótsze na pozostałych uderzeniach.
            if (KICK[bar % 2].includes(s)) bass.triggerAttackRelease(E.n(chordDeg + (s === 15 ? 4 : 0), -3), s === 0 ? sixteenth * 6 : sixteenth * 2, at, 0.9);
          }
          if (chance(0.22)) crack.triggerAttackRelease(0.002, t + Math.random() * sixteenth, 0.3 + Math.random() * 0.7);
          // Melodia ćwierćnutami: jeden pomiar wiatru na ćwierćnutę, fraza na 4 takty. Co drugi raz nuta wchodzi ósemkę później.
          if (s % 4 === 0 || s % 4 === 2) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), late = i % 4 === 3;
            if ((s % 4 === 2) !== late) return;
            const d = mel ? (mel[i] != null ? 4 + mel[i] : null) : melody.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              fire(vib, n, at, 0.45 + Math.min(windChange(i) / 12, 1) * 0.35);
              E.note(n, at); if (mel) E.mel(i, at, n);
            }
          }
          if (s === 0 && bar % 4 === 3) melody.mutate(0.5);
        },
        // Każdy błysk pulsara to ćwierćnuta: hi-hat dokładnie na błysku.
        pulse(t) {
          fire(hat, "C3", t, 0.6 + Math.random() * 0.2);
        },
      };
    },
  },

  // B1508+55 (od 19.11.2026): 81,1 błysku na minutę, każdy błysk to ćwierćnuta, bez mnożenia. Trip-hop, kierunek Massive Attack i Tricky
  // (cechy stylu, bez kopiowania utworów): ciężki, wolny bit jak spowolniony sampel, dubowy bas, smyczki w pogłosie, klawesyn z melodią z wiatru.
  triphop2: { label: "Trip-hop", level: -2.5, /* z pomiaru 8.12.2026 */ melShift: 4, pulseRole: "Impuls", thin: true, scales: ["aeolian", "phrygian"], make(B) { return GENRES.triphop.make(B, true); } },
  triphop: {
    label: "Trip-hop", level: -3, melShift: 4, pulseRole: "Impuls", thin: true, scales: ["aeolian", "phrygian"],
    make(B, q) { // q: nowa jakość (8.12.2026, pod ?dev jako triphop2)
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      // Bębny przez wspólny, przybrudzony tor: lekkie nasycenie i przyciemnienie, jak bit zgrany z płyty i zwolniony.
      const drums = new Tone.Volume(0);
      const dDist = new Tone.Distortion({ distortion: 0.18, wet: 0.35 }).connect(B.lim);
      const dF = new Tone.Filter({ type: "lowpass", frequency: 6500, rolloff: -12 }).connect(dDist);
      drums.connect(dF);
      // Stopa: krótka i głęboka, z szybkim zjazdem wysokości, bez wybrzmiewania membrany (autor: próbka brzmiała jak luźny naciąg).
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.035, octaves: 5, oscillator: { type: "sine" }, envelope: { attack: 0.001, decay: 0.42, sustain: 0, release: 0.1 } }), -7).connect(drums);
      const snare = vol(sampler({ C3: "th-werbel-1", D3: "th-werbel-2" }, 0.3), -16);
      snare.connect(drums); snare.connect(B.rev);
      const rim = vol(sampler({ C3: "th-rim" }, 0.1), -24).connect(drums);
      const tamb = vol(sampler({ C3: "th-tamb-1", D3: "th-tamb-2" }, 0.1), -32).connect(drums);
      // Bas dubowy: długie, okrągłe nuty z poślizgiem, nisko.
      const bF = new Tone.Filter({ type: "lowpass", frequency: 220, rolloff: -24 }).connect(B.lim);
      const bSat = q ? new Tone.Chebyshev({ order: 2, wet: 0.4 }).connect(B.lim) : null; // q: nasycenie za filtrem, słychać na małych głośnikach
      if (bSat) { bF.disconnect(); bF.connect(bSat); }
      const bass = vol(new Tone.Synth({ portamento: 0.12, oscillator: { type: "custom", partials: [1, 0.35, 0.12, 0.05] }, envelope: { attack: 0.02, decay: 0.4, sustain: 0.85, release: 0.6 } }), -17).connect(bF);
      // Akordy: wiolonczele na dole, skrzypce wyżej, wolne wejście, prawie wszystko w pogłosie.
      const sF = new Tone.Filter({ type: "lowpass", frequency: 2600, rolloff: -12 });
      sF.connect(B.rev); const sDry = new Tone.Gain(0.35).connect(B.lim);
      const sPump = new Tone.Gain(1).connect(sDry); sF.connect(sPump);
      const sCh = q ? new Tone.Chorus(0.5, 3.5, 0.4).start().connect(sF) : null; // q: wolny chorus na smyczkach
      const strings = new Tone.Volume(0).connect(sCh || sF);
      // Pompowanie (q): akordy przysiadają pod stopą.
      const pumpOn = (g, t, depth) => { if (!q) return; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1 - depth, t); g.gain.linearRampToValueAtTime(1, t + 0.28); };

      const cello = vol(sampler({ D3: "th-wiolonczela-D3", F3: "th-wiolonczela-F3", A3: "th-wiolonczela-A3", C4: "th-wiolonczela-C4", E4: "th-wiolonczela-E4", G4: "th-wiolonczela-G4" }, 2.5), -27).connect(strings);
      const violin = vol(sampler({ G3: "th-skrzypce-G3", B3: "th-skrzypce-B3", D4: "th-skrzypce-D4", "F#4": "th-skrzypce-Fs4", A4: "th-skrzypce-A4", C5: "th-skrzypce-C5", E5: "th-skrzypce-E5" }, 2.5), -31).connect(strings);
      for (const s of [cello, violin]) s.attack = 1.2;
      // Melodia: klawesyn z echem w tempie.
      const harp = vol(sampler({ C4: "th-klawesyn-C4", E4: "th-klawesyn-E4", "G#4": "th-klawesyn-Gs4", C5: "th-klawesyn-C5", E5: "th-klawesyn-E5", "G#5": "th-klawesyn-Gs5", C6: "th-klawesyn-C6" }, 1), -27);
      harp.connect(B.side(B.lim)); harp.connect(B.side(B.delay)); if (q) harp.connect(B.rev);
      // Bit na dwa takty: stopa ciężko na raz, potem spóźniona; werbel na 2 i 4, cichy rimshot między nimi.
      const KICK = [[0, 10], [0, 3, 10]];
      // Bas na takt: pozycja w szesnastkach, długość, stopień względem akordu.
      const BASS = [[[0, 6, 0], [6, 2, 0], [8, 6, 0], [14, 2, -1]], [[0, 6, 0], [6, 2, 2], [8, 4, 4], [12, 4, 3]]];
      const prog = [0, 5, 3, 4];
      let chordDeg = 0;
      const motif = new Motif(16, [2, 9], 0.35);
      return {
        mix: { Melodia: harp, Akordy: { output: strings }, Bas: bass, Stopa: kick, Werbel: snare, "Werbel cichy": rim, Impuls: tamb },
        nodes: [drums, dDist, dF, kick, snare, rim, tamb, bF, ...(bSat ? [bSat] : []), bass, sF, sDry, sPump, ...(sCh ? [sCh] : []), strings, cello, violin, harp], tun: [bass],
        step(t, s, bar) {
          const six = Tone.Time("16n").toSeconds(), phrase = bar % 16, drop = phrase === 15, sw = q && s % 2 ? six * 0.12 : 0; // q: lekki swing
          // Akord co 2 takty (około 5,9 s): smyczki wchodzą wolno i wybrzmiewają w pogłosie.
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const low = [E.n(chordDeg, -1), E.n(chordDeg + 4, -1)], high = [E.n(chordDeg + 2, 0), E.n(chordDeg + 6, 0), ...(q ? [E.n(chordDeg + 8, 0)] : [])]; // q: nona w skrzypcach
            cello.releaseAll(t); violin.releaseAll(t);
            low.forEach((n) => fire(cello, n, t, 0.6)); high.forEach((n) => fire(violin, n, t + 0.15, 0.5));
            E.chord([...low, ...high], t);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          if (!drop) {
            if (KICK[bar % 2].includes(s)) { kick.triggerAttackRelease("D1", 0.3, t, s === 0 ? 1 : 0.75); pumpOn(sPump, t, 0.3); }
            if (s === 4 || s === 12) fire(snare, bar % 4 === 3 && s === 12 ? "B2" : "A2", t, q ? 0.86 + Math.random() * 0.12 : 0.95); // werbel obniżony, jak zwolniony sampel
            if ((s === 7 || s === 15) && chance(0.35 + E.busy() * 0.4)) fire(rim, "C3", t + sw, 0.4 + Math.random() * 0.3);
            if (s % 4 === 2) fire(tamb, "C3", t + sw, 0.35 + Math.random() * 0.15);
            const nb = BASS[bar % 2].find(([at]) => at === s);
            if (nb) bass.triggerAttackRelease(E.n(chordDeg + nb[2], -3), nb[1] * six * 0.95, t, 0.9);
          }
          // Melodia ósemkami: jeden pomiar wiatru na ósemkę, fraza na dwa takty, jak w Deepie.
          if (s % 2 === 0) {
            const i = (bar % 2) * 8 + (s >> 1), mel = windMelody(), d = mel ? (mel[i] != null ? 4 + mel[i] : null) : motif.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              fire(harp, n, t, 0.5 + Math.min(windChange(i) / 12, 1) * 0.3);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
        // Każdy błysk pulsara to ćwierćnuta: tamburyn dokładnie na błysku.
        pulse(t) { fire(tamb, "D3", t, 0.55 + Math.random() * 0.15); },
      };
    },
  },

  // B0031−07 (od 19.11.2026): 63,6 błysku na minutę, każdy błysk to ćwierćnuta, bez mnożenia. Downtempo ciepłe i organiczne, w stronę Bonobo
  // i Nightmares on Wax: perkusja z rąk, kalimba w pętli, flet z melodią z wiatru, okrągły bas. Gęstość wiatru dokłada perkusję.
  downtempo2: { label: "Downtempo", level: -1, /* z pomiaru 8.12.2026 */ pulseRole: "Stopa", thin: true, tempoFloor: 60, scales: ["mixo", "dorian"], make(B) { return GENRES.downtempo.make(B, true); } },
  downtempo3: { label: "Downtempo", level: -1, /* z pomiaru 8.12.2026 */ pulseRole: "Stopa", thin: true, tempoFloor: 60, scales: ["mixo", "dorian"], make(B) { return GENRES.downtempo.make(B, true, true); } },
  downtempo: {
    label: "Downtempo", level: -1.5, pulseRole: "Stopa", thin: true, tempoFloor: 60, scales: ["mixo", "dorian"],
    make(B, q, fluteLow) { // q: nowa jakość (8.12.2026, pod ?dev jako downtempo2); fluteLow: flet oktawę niżej (autor, 8.12.2026: „za wysoko”, downtempo3)
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      const low = vol(sampler({ C2: "dt-cajon-bas" }, 0.3), -5).connect(B.lim);
      const slap = vol(sampler({ C3: "dt-cajon-slap" }, 0.2), -12);
      slap.connect(B.lim); slap.connect(B.rev);
      const perc = vol(sampler({ C2: "dt-konga-1", E2: "dt-konga-2", G2: "dt-konga-3", C3: "dt-bongo-2", E3: "dt-bongo-1" }, 0.2), -16);
      perc.connect(B.side(B.lim)); perc.connect(B.rev);
      const shaker = vol(sampler({ C3: "dt-shaker-1", D3: "dt-shaker-2" }, 0.05), -20).connect(B.lim);
      // Bas: okrągły, z krótkim otwarciem filtra na początku nuty, jak szarpnięta struna.
      const bOut = q ? new Tone.Chebyshev({ order: 2, wet: 0.4 }).connect(B.lim) : B.lim; // q: nasycony bas
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "custom", partials: [1, 0.25, 0.08] }, filter: { type: "lowpass", Q: 1, rolloff: -24 }, envelope: { attack: 0.01, decay: 0.35, sustain: 0.6, release: 0.3 }, filterEnvelope: { attack: 0.005, decay: 0.25, sustain: 0.3, release: 0.3, baseFrequency: 120, octaves: 2.5 } }), -18).connect(bOut);
      // Akordy: kalimba (strój wyrównany do nut) w powtarzalnym wzorze, z echem.
      const kal = vol(sampler({ G4: "dt-kalimba-G4", B4: "dt-kalimba-B4", "C#5": "dt-kalimba-Cs5", "D#5": "dt-kalimba-Ds5", G5: "dt-kalimba-G5", "A#5": "dt-kalimba-As5" }, 1), -21);
      const kCh = q ? new Tone.Chorus(0.7, 2.5, 0.3).start() : null; // q: wolny chorus i trochę pogłosu na kalimbie
      if (kCh) { kal.connect(kCh); kCh.connect(B.lim); kCh.connect(B.rev); } else kal.connect(B.lim);
      kal.connect(B.delay);
      // Melodia: flet, długie nuty z wiatru.
      const flute = vol(sampler({ C5: "dt-flet-C5", E5: "dt-flet-E5", A5: "dt-flet-A5", C6: "dt-flet-C6", E6: "dt-flet-E6", A6: "dt-flet-A6" }, 1.2), -30);
      flute.attack = 0.08; flute.connect(B.side(B.lim)); flute.connect(B.side(B.rev));
      const KAL = [[0, 0], [3, 2], [6, 4], [8, 6], [11, 4], [14, 2]]; // pozycja w szesnastkach, dźwięk akordu
      const PERC = [[3, "G2", 0], [6, "C2", 0], [9, "E3", 0.12], [11, "G2", 0.06], [13, "C3", 0.18], [14, "C2", 0.25]]; // pozycja, bęben, od jakiej gęstości gra
      const BASS = [[0, 7, 0], [8, 2, 4], [10, 4, 0], [14, 2, -1]];
      const prog = [0, 3, 5, 4];
      let chordDeg = 0, beat = 0;
      const motif = new Motif(16, [0, 7], 0.4);
      return {
        mix: { Melodia: flute, Akordy: kal, Bas: bass, Stopa: low, Werbel: slap, Perkusjonalia: perc, Shaker: shaker },
        nodes: [low, slap, perc, shaker, ...(q ? [bOut, kCh] : []), bass, kal, flute], tun: [bass],
        step(t, s, bar) {
          const six = Tone.Time("16n").toSeconds(), at = s % 2 ? t + six * 0.18 : t, rest = bar % 16 === 15;
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            E.chord(chordDegs(chordDeg, 4).map((x) => E.n(x, 0)), t);
          }
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          const k = KAL.find(([p]) => p === s);
          if (k) fire(kal, E.n(chordDeg + (q && s === 11 ? 8 : k[1]), 0), at, s === 0 ? 0.7 : 0.45 + Math.random() * 0.15);
          const b = BASS.find(([p]) => p === s);
          if (b && !rest) bass.triggerAttackRelease(E.n(chordDeg + b[2], -2), b[1] * six * 0.95, at, 0.85);
          // Ostatni takt z 16 to oddech: sama kalimba, bas i bicie pulsara. Bz na południe zmienia tylko skalę
          // (autor, 10.12.2026; wcześniej przy Bz na południe milkły flet i perkusja, więc panel nie zapalał nut).
          if (rest) return;
          if (s === 4 || s === 12) fire(slap, "C3", at, q ? 0.7 + Math.random() * 0.18 : 0.8);
          if (s % 2 === 0 || E.busy() > 0.15) fire(shaker, s % 4 === 2 ? "C3" : "D3", at, (s % 2 ? 0.25 : 0.45) + Math.random() * 0.1);
          for (const [p, drum, from] of PERC) if (p === s && E.busy() >= from) fire(perc, drum, at, 0.5 + Math.random() * 0.25);
          // Melodia ćwierćnutami: jeden pomiar wiatru na ćwierćnutę, fraza na 4 takty; nuta trzyma pół taktu.
          if (s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), d = mel ? mel[i] : motif.at(i);
            if (d != null) {
              const n = E.n(d, fluteLow ? 0 : 1);
              if (flute.loaded) flute.triggerAttackRelease(n, six * 7, t, 0.45 + Math.min(windChange(i) / 12, 1) * 0.3);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
        // Każdy błysk pulsara to ćwierćnuta: niskie uderzenie cajónu, mocniej na raz, jak bicie serca.
        pulse(t) { fire(low, "C2", t, beat++ % 4 === 0 ? 1 : 0.55); },
      };
    },
  },

  // B0823+26 (od 5.12.2026): 113,1 błysku na minutę, każdy błysk to ćwierćnuta i stopa. Kierunek autora: Four Tet („Watersynth”,
  // przykład z rolki), bez kopiowania utworu. Ciepła elektronika z żywych brzmień: pętla marimby w długości trzech ćwierćnut na tle
  // czterech (wzór co takt przesuwa się względem stopy i wraca po trzech taktach), melodia z wiatru na wietnamskiej cytrze Dan Tranh,
  // miękki bas na „i”, shaker szesnastkami ze swingiem, cabasa na „i”, werbel na 2 i 4, ciche ciepłe tło. Utwór się rozwija:
  // w 32 taktach warstwy wchodzą po kolei (najpierw marimba, shaker i stopa, potem bas i werbel, potem melodia),
  // a w ostatnich dwóch zostają marimba i melodia. Wszystkie próbki z VCSL (CC0).
  folk: {
    label: "Folktronica", level: -4.5, melShift: 0, pulseRole: "Stopa", thin: true, scales: ["mixo", "dorian"],
    make(B) {
      // Stopa: krótka, okrągła membrana i pod nią bęben ramowy z próbki (żywa faktura).
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.035, octaves: 4, envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.05 } }), -6).connect(B.lim);
      const frame = vol(sampler({ C2: "folk-beben" }, 0.1), -16).connect(B.lim);
      const snare = vol(sampler({ C3: "folk-werbel-1", D3: "folk-werbel-2" }, 0.08), -12);
      snare.connect(B.lim); snare.connect(B.rev);
      const shaker = vol(sampler({ C3: "folk-shaker-1", D3: "folk-shaker-2" }, 0.04), -15).connect(B.lim);
      const cabasa = vol(sampler({ C3: "folk-cabasa-1", D3: "folk-cabasa-2" }, 0.04), -18).connect(B.lim);
      // Marimba: pętla z dźwięków akordu, z echem w tempie.
      const marimba = vol(sampler({ G3: "folk-marimba-G3", B3: "folk-marimba-B3", F4: "folk-marimba-F4", C5: "folk-marimba-C5", G5: "folk-marimba-G5", B5: "folk-marimba-B5" }, 0.6), -17);
      marimba.connect(B.lim); marimba.connect(new Tone.Gain(0.35).connect(B.delay));
      // Melodia: cytra, nuty wybrzmiewają, lekko w pogłosie i w echu.
      const zither = vol(sampler({ B2: "folk-cytra-B2", "C#3": "folk-cytra-Cs3", "D#3": "folk-cytra-Ds3", "F#3": "folk-cytra-Fs3", "G#3": "folk-cytra-Gs3", B3: "folk-cytra-B3",
        "C#4": "folk-cytra-Cs4", "D#4": "folk-cytra-Ds4", "F#4": "folk-cytra-Fs4", "G#4": "folk-cytra-Gs4", B4: "folk-cytra-B4", "C#5": "folk-cytra-Cs5", "D#5": "folk-cytra-Ds5",
        "F#5": "folk-cytra-Fs5", "G#5": "folk-cytra-Gs5", B5: "folk-cytra-B5" }, 1.2), -7);
      const zSide = B.side(B.lim);
      zither.connect(zSide); zither.connect(new Tone.Gain(0.3).connect(B.rev)); zither.connect(new Tone.Gain(0.2).connect(B.delay));
      // Bas: okrągły sinus z odrobiną drugiej harmonicznej.
      const bass = vol(new Tone.Synth({ oscillator: { type: "custom", partials: [1, 0.25] }, envelope: { attack: 0.01, decay: 0.25, sustain: 0.5, release: 0.12 } }), -13).connect(B.lim);
      // Tło: ciepły, cichy akord.
      const padF = new Tone.Filter({ frequency: 900, type: "lowpass" }).connect(B.rev);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 20 }, envelope: { attack: 1.5, decay: 1, sustain: 0.7, release: 3 } }), -25).connect(padF);
      const motif = new Motif(16, [0, 9], 0.4);
      // Pętla marimby: 12 szesnastek (trzy ćwierćnuty), uderzenia i który dźwięk akordu (stopnie od podstawy).
      const LOOP = [[0, 0], [2, 4], [3, 7], [6, 4], [8, 9], [10, 7]];
      const BASS = [[2, 0], [6, 0], [10, 4], [14, 0]]; // na „i”, pozycja i stopień od podstawy akordu
      const prog = [0, 3, 5, 4];
      let chordDeg = prog[0], kickOn = true, beat = 0;
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      return {
        mix: { Melodia: zither, Akordy: marimba, "Tło": pad, Bas: bass, Stopa: kick, "Bęben": frame, Werbel: snare, Shaker: shaker, Perkusjonalia: cabasa },
        nodes: [kick, frame, snare, shaker, cabasa, marimba, zither, zSide, bass, padF, pad], tun: [bass, pad],
        step(t, s, bar) {
          const part32 = bar % 32, x = Tone.Time("16n").toSeconds();
          const full = part32 >= 4, mel = part32 >= 8, breath = part32 >= 30;
          kickOn = !breath;
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = chordDegs(chordDeg, 3).map((d) => E.n(d, -1));
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.02, 0.5); E.chord(notes, t);
            padF.frequency.rampTo(map(E.bright(), 0, 1, 600, 1600), 3, t);
          }
          if (s === 0 && kickOn) Tone.Draw.schedule(() => vis.beat(), t);
          // Pętla marimby liczona od początku utworu, więc trzy ćwierćnuty idą w poprzek taktu.
          const k = (bar * 16 + s) % 12, lp = LOOP.find(([at]) => at === k);
          if (lp) fire(marimba, E.n(chordDeg + lp[1], 0), t, k === 0 ? 0.75 : 0.55 + Math.random() * 0.1);
          // Shaker szesnastkami ze swingiem, mocniej na „i”; cabasa na „i” od 5. taktu.
          const sw = s % 2 ? x * 0.22 : 0;
          if (!breath) fire(shaker, s % 4 === 2 ? "C3" : "D3", t + sw, s % 4 === 2 ? 0.75 : 0.4 + E.busy() * 0.2);
          if (full && !breath && s % 4 === 2) fire(cabasa, (s >> 2) % 2 ? "D3" : "C3", t, 0.6);
          if (full && !breath && (s === 4 || s === 12)) fire(snare, s === 12 ? "D3" : "C3", t, 0.75);
          if (full && !breath && E.busy() > 0.45 && s === 15) fire(snare, "C3", t + sw, 0.25);
          if (full) { const b = BASS.find(([at]) => at === s); if (b) bass.triggerAttackRelease(E.n(chordDeg + b[1], -2), x * 2.5, t, 0.85); }
          // Melodia od 9. taktu: nuta z wiatru na ćwierćnutę, fraza na 4 takty.
          if (mel && s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), wm = windMelody(), d = wm ? wm[i] : motif.at(i);
            if (d != null) {
              const n = E.n(d, 0);
              fire(zither, n, t, 0.55 + Math.min(windChange(i) / 12, 1) * 0.35);
              E.note(n, t); if (wm) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.5);
        },
        // Każdy błysk to stopa (1:1), pod nią bęben ramowy, mocniej na raz.
        pulse(t) { if (kickOn) { kick.triggerAttack(E.n(0, -3), t, 0.85); fire(frame, "C2", t, beat % 4 === 0 ? 0.7 : 0.45); } beat++; },
      };
    },
  },

  // B2224+65, pulsar Mgławicy Gitara (od 5.12.2026): 87,9 błysku na minutę, każdy błysk to ćwierćnuta, bez mnożenia. Space rock,
  // kierunek autora: Pink Floyd, „Shine On You Crazy Diamond” (cechy stylu, bez kopiowania utworu). Gitara elektryczna (FreePats,
  // Fender, czysta, CC0) gra melodię z wiatru ćwierćnutami; pomysł autora: nuty blisko siebie są krótkie, a przed pauzą ostatnia
  // ciągnie się do następnej (do 8 s), z wibratem, które narasta po chwili. Pod spodem mroczny pad, który zmienia akord wolno
  // co 4 takty (około 11 s), z długim przenikaniem; bas długimi nutami. Błysk to cichy talerz (ride). Perkusja zależy od gęstości
  // wiatru: przy rzadkim sam talerz, pad i gitara (jak długi wstęp), przy średnim stopa na raz i werbel z pogłosem na 3,
  // przy gęstym dochodzą tomy na końcu frazy.
  space: {
    label: "Space rock", level: 1.5, melShift: 4, pulseRole: "Talerz", thin: true, scales: ["aeolian", "phrygian"],
    make(B) {
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      // Gitara jak u Gilmoura w „Shine On” (autor, 5.12.2026): kompresor, lekki przester (boost), phaser, chorus, długie echo i pogłos;
      // wibrato włączane na długich nutach, a część długich nut wchodzi bendem (podciągnięciem struny o cały ton).
      const gtr = vol(sampler({ E3: "gt-gitara-E3", G3: "gt-gitara-G3", B3: "gt-gitara-B3", "C#4": "gt-gitara-Cs4", E4: "gt-gitara-E4", G4: "gt-gitara-G4", B4: "gt-gitara-B4", C5: "gt-gitara-C5", D5: "gt-gitara-D5", F5: "gt-gitara-F5", "G#5": "gt-gitara-Gs5", "A#5": "gt-gitara-As5" }, 1.2), -29); // −29: mocno ciszej, melodia na wierzchu (autor) // −12 → −20 dB (autor: głośniejsza od innych pulsarów; z ważeniem A była o 9 dB wyżej), −23 po dodaniu przesteru
      const comp = new Tone.Compressor({ threshold: -26, ratio: 4, attack: 0.004, release: 0.25 });
      const drive = new Tone.Distortion({ distortion: 0.22, wet: 0.4, oversample: "2x" });
      const phaser = new Tone.Phaser({ frequency: 0.3, octaves: 3, baseFrequency: 450, Q: 4, wet: 0.45 });
      const chorus = new Tone.Chorus({ frequency: 0.8, delayTime: 3.5, depth: 0.6, wet: 0.45 }).start(); // więcej chorusa (autor)
      const vib = new Tone.Vibrato({ frequency: 5.2, depth: 0 });
      const echo = new Tone.FeedbackDelay({ delayTime: "4n", feedback: 0.5, wet: 1 });
      const echoVol = new Tone.Gain(0.3);
      gtr.chain(comp, drive, phaser, chorus, vib);
      vib.connect(B.side(B.lim)); vib.connect(echoVol); echoVol.connect(echo); echo.connect(B.side(B.rev)); vib.connect(B.rev);
      // Bend: Sampler nie daje dostępu do nuty, ale trzyma źródła w _activeSources (Tone 14.8.49): ostatnie źródło tej nuty
      // zaczyna o cały ton niżej i po chwili podjeżdża do właściwej wysokości.
      const bend = (n, t) => {
        const list = gtr._activeSources && gtr._activeSources.get(Tone.Frequency(n).toMidi());
        const src = list && list[list.length - 1];
        if (!src) return;
        const base = src.playbackRate.value, low = base * 2 ** (-2 / 12);
        src.playbackRate.setValueAtTime(low, t); src.playbackRate.setValueAtTime(low, t + 0.07); src.playbackRate.linearRampToValueAtTime(base, t + 0.33);
      };
      // Melodia: Hammond z syntezy (autor, 5.12.2026: „spróbujmy Hammonda” zamiast miękkiego syntezatora). Suwaki 16′ 8′ 5⅓′ 4′
      // (88 8 6 0…): ton grany oktawę niżej, alikwoty 1, 2, 3, 4 względem 16′. Krótkie kliknięcie klawisza, lekki przester lampowy
      // i Leslie (obracający się głośnik: drżenie wysokości i głośności), który przy gęstym wietrze kręci się szybciej.
      const lesTrem = new Tone.Tremolo({ frequency: 0.8, depth: 0.35, spread: 120 }).start();
      const lesVib = new Tone.Vibrato({ frequency: 0.8, depth: 0.06 });
      const organDrive = new Tone.Distortion({ distortion: 0.12, wet: 0.35 });
      const organF = new Tone.Filter({ type: "lowpass", frequency: 4500, rolloff: -12 });
      organF.chain(organDrive, lesVib, lesTrem);
      lesTrem.connect(B.side(B.lim)); lesTrem.connect(B.rev);
      const lead = vol(new Tone.Synth({ oscillator: { type: "custom", partials: [0.9, 1, 0.75, 0.45] }, envelope: { attack: 0.006, decay: 0.05, sustain: 1, release: 0.09 } }), -23).connect(organF);
      const click = vol(new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.001, decay: 0.012, sustain: 0, release: 0.01 } }), -40).connect(organF);
      // Pad: ciemne, rozstrojone piły za niskim filtrem, który wolno oddycha; wolne wejście i długie wybrzmienie, bez organowego brzmienia.
      const padF = new Tone.Filter({ type: "lowpass", frequency: 520, rolloff: -24, Q: 0.6 });
      const padLfo = new Tone.LFO(0.045, 300, 820).connect(padF.frequency).start();
      const padDry = new Tone.Gain(0.55).connect(B.lim);
      padF.connect(padDry); padF.connect(B.rev);
      const pad = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 3, spread: 22 }, envelope: { attack: 4, decay: 1, sustain: 0.85, release: 7 } }), -28).connect(padF); // pady ciszej (autor)
      // Bas: długie, okrągłe nuty.
      const bF = new Tone.Filter({ type: "lowpass", frequency: 240, rolloff: -24 }).connect(B.lim);
      const bass = vol(new Tone.Synth({ oscillator: { type: "custom", partials: [1, 0.4, 0.15, 0.05] }, envelope: { attack: 0.08, decay: 0.8, sustain: 0.75, release: 1.5 } }), -20).connect(bF);
      // Perkusja: miękka stopa, stary werbel w dużym pogłosie, tomy, talerz na błysku.
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, oscillator: { type: "sine" }, envelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.2 } }), -10).connect(B.lim);
      const snare = vol(sampler({ C3: "th-werbel-1", D3: "th-werbel-2" }, 0.4), -19);
      snare.connect(B.lim); snare.connect(B.rev);
      const toms = vol(sampler({ C3: "gt-tom-2", G3: "gt-tom-1" }, 0.4), -17);
      toms.connect(B.side(B.lim)); toms.connect(B.rev);
      const ride = vol(sampler({ C3: "gt-ride-1", D3: "gt-ride-2" }, 1), -27);
      const rideRev = new Tone.Gain(0.2).connect(B.rev); // talerz prawie bez pogłosu (autor: za dużo echa)
      ride.connect(B.lim); ride.connect(rideRev);
      const prog = [0, 5, 3, 4];
      let chordDeg = 0, beat = 0, shape = 1;
      const motif = new Motif(16, [2, 9], 0.35);
      // Najbliższy stopień, który należy do zbioru (stopnie liczone modulo 7); przy remisie w dół.
      const PENTA = [0, 2, 3, 4, 6];
      const snapTo = (deg, set) => { const ok = (x) => set.some((c) => ((x - c) % 7 + 7) % 7 === 0); for (let k = 0; k < 4; k++) { if (ok(deg - k)) return deg - k; if (ok(deg + k)) return deg + k; } return deg; };
      return {
        mix: { Melodia: lead, Solo: gtr, Tło: pad, Bas: bass, Stopa: kick, Werbel: snare, Perkusjonalia: toms, Talerz: ride },
        nodes: [lead, click, organF, organDrive, lesVib, lesTrem, gtr, comp, drive, phaser, chorus, vib, echo, echoVol, padF, padLfo, padDry, pad, bF, bass, kick, snare, toms, ride, rideRev], tun: [bass],
        step(t, s, bar) {
          const q = Tone.Time("4n").toSeconds(), busy = E.busy();
          // Akord co 4 takty: stary wybrzmiewa 7 s, nowy wchodzi przez 4 s, więc przechodzą jeden w drugi.
          if (s === 0 && bar % 4 === 0) {
            const part = (bar / 4) % 4;
            chordDeg = windChord(part) ?? prog[part];
            const notes = [E.n(chordDeg, -2), E.n(chordDeg + 4, -2), E.n(chordDeg + 2, -1), E.n(chordDeg + 4, -1)];
            pad.releaseAll(t); pad.triggerAttack(notes, t + 0.05, 0.6);
            E.chord(notes, t);
          }
          // Leslie: przy gęstym wietrze szybki obrót (około 6 Hz), przy rzadkim wolny (0,8 Hz); zmiana trwa jak w prawdziwym głośniku.
          if (s === 0) { const f = E.busy() > 0.3 ? 6 : 0.8; lesTrem.frequency.rampTo(f, 2.5, t); lesVib.frequency.rampTo(f, 2.5, t); }
          if (s === 0 && bar % 2 === 0) bass.triggerAttackRelease(E.n(chordDeg, -3), q * 8 * 0.95, t, 0.85);
          if (s === 0) Tone.Draw.schedule(() => vis.beat(), t);
          // Perkusja według gęstości wiatru; ostatni takt frazy bez niej.
          if (bar % 16 !== 15 && !E.dark()) {
            if (busy > 0.15) {
              if (s === 0) kick.triggerAttackRelease("C1", 0.4, t, 0.9);
              if (s === 8) fire(snare, "A2", t, 0.8);
            }
            if (busy > 0.3) {
              if (s === 10 && bar % 2 === 1) kick.triggerAttackRelease("C1", 0.4, t, 0.6);
              if (bar % 4 === 3 && s >= 12 && s % 2 === 0) fire(toms, s < 14 ? "G3" : "C3", t, 0.6 + (s - 12) * 0.08);
            }
          }
          // Melodia (autor, 5.12.2026, wersja 1 na próbę: „wiatr daje szkielet, gitarzysta resztę”). Nuty prosto z wiatru brzmiały
          // jak odczyt danych, nie jak gitarzysta. Teraz cała fraza (4 takty) planuje się na jej początku: gra 2 takty, ostatnia nuta
          // trzyma się przez 2 takty ciszy z wibratem. Z wiatru: nuta startowa (pierwsza nuta), szczyt (najwyższa), ich miejsca do
          // podświetlenia i bend na szczycie (gdy wiatr zmienił się tam mocno). Reszta to frazowanie: podejście, bend na szczyt,
          // zejście po pentatonice. Pytanie i odpowiedź: fraza z pierwszej połowy wiatru kończy się na kwincie akordu (otwarcie),
          // z drugiej na podstawie (zamknięcie), w tym samym rytmie. Druga para fraz to kulminacja: szczyt wyżej, każdy z bendem.
          if (s === 0 && bar % 4 === 0) {
            const ph = Math.floor(bar / 4) % 4, answer = ph % 2 === 1, peakUp = ph === 3 ? 2 : 0;
            const mel = windMelody(), base = mel || Array.from({ length: 16 }, (_, k) => motif.at(k));
            // Każda fraza bierze swój kawałek wiatru (4 kroki z 16, jak akordy), a gdy w nim nie ma nut, połowę (autor: przez 10 minut
            // gitara grała te same nuty, bo szczyt był zawsze najwyższą nutą całej połowy).
            let idx = []; for (let k = ph * 4; k < ph * 4 + 4; k++) if (base[k] != null) idx.push(k);
            if (!idx.length) for (let k = answer ? 8 : 0; k < (answer ? 16 : 8); k++) if (base[k] != null) idx.push(k);
            if (idx.length) {
              // Drabina pentatoniki: kolejne stopnie skali, które należą do pentatoniki molowej.
              const ladder = []; for (let x = -3; x <= 12; x++) if (PENTA.includes(((x % 7) + 7) % 7)) ladder.push(x);
              const at = (deg) => { let k = 0; while (k < ladder.length - 1 && ladder[k + 1] <= deg) k++; return k; };
              const startI = idx[0], peakI = idx.reduce((m, k) => (base[k] > base[m] ? k : m), idx[0]);
              const start = at(4 + base[startI]);
              const peak = Math.min(Math.max(at(4 + base[peakI]) + peakUp, start + 2), ladder.length - 1);
              const landSet = answer ? [chordDeg] : [chordDeg + 4];
              // Rytm frazy z gęstości wiatru (w ćwierćnutach: początek, rola, długość); odpowiedź ma rytm pytania.
              // Kształt z przebiegu kawałka wiatru: szczyt na początku = opadający, koniec wyżej niż start = wznoszący, inaczej łuk.
              if (!answer) shape = E.busy() < 0.08 ? 0 : peakI === startI && idx.length > 1 ? 3 : base[idx[idx.length - 1]] >= base[startI] ? (ph === 0 ? 1 : 4) : 2;
              const SHAPES = [
                [[0, "P", 3], [3, "d", 1], [4, "L", 12]],
                [[0, "S", 1.5], [1.5, "u", 0.5], [2, "P", 2], [4, "d", 0.5], [4.5, "d", 0.5], [5, "d", 1], [6, "L", 10]],
                [[0, "S", 1], [1, "u", 1], [2, "P", 1.5], [3.5, "d", 0.5], [4, "P", 2], [6, "L", 10]],
                [[0, "P", 1], [1, "d", 0.5], [1.5, "d", 0.5], [2, "d", 1], [3, "P", 2], [5, "d", 1], [6, "L", 10]],
                [[0, "S", 2], [2, "u", 2], [4, "P", 2], [6, "L", 10]],
              ];
              const ch = base.map((x, k) => (x == null ? null : windChange(k))).filter((x) => x != null).sort((x, y) => x - y);
              const bendFrom = ph === 3 ? -1 : ch.length ? ch[Math.floor(ch.length / 2)] : Infinity;
              let pos = peak;
              vib.depth.cancelScheduledValues(t); vib.depth.setValueAtTime(0, t);
              for (const [off, role, len] of SHAPES[shape]) {
                let deg, from = null;
                if (role === "S") { pos = start; deg = ladder[pos]; from = startI; }
                else if (role === "u") { pos = Math.round((start + peak) / 2); if (pos === start) pos = start + 1; deg = ladder[Math.min(pos, peak - 1)]; }
                else if (role === "P") { pos = peak; deg = ladder[pos]; from = peakI; }
                else if (role === "d") { pos = Math.max(pos - 1, 0); deg = ladder[pos]; }
                else deg = snapTo(ladder[Math.max(pos - 1, 0)], landSet);
                const tn = t + off * q, dur = Math.min(len * q, 8), n = E.n(deg, -1), longN = len >= 2; // rejestr jak w „Shine On”: szczyty około G4–D5
                const v = 0.5 + Math.min(windChange(from ?? peakI) / 12, 1) * 0.3 + (role === "P" ? 0.08 : 0);
                if (gtr.loaded) {
                  gtr.triggerAttack(n, tn, v);
                  if (role === "P" && windChange(peakI) >= bendFrom) bend(n, tn);
                  gtr.triggerRelease(n, tn + dur);
                }
                vib.depth.setValueAtTime(0, tn);
                if (longN) { vib.depth.setValueAtTime(0, tn + Math.min(0.6, dur * 0.4)); vib.depth.linearRampToValueAtTime(0.1, tn + Math.min(2, dur * 0.8)); }
                // Gitara to solo nad danymi: nut w panelu nie zapala, robi to Melodia (syntezator) poniżej.
              }
            }
          }
          // Melodia z wiatru dokładnie jak w panelu (autor: gitara „dograna” nie idzie po nutach, będzie niezrozumiała): miękki
          // syntezator jak u Ricka Wrighta, cicho, ćwierćnutami, nuta trwa do następnej, z poślizgiem między nutami.
          if (s % 4 === 0) {
            const i = (bar % 4) * 4 + (s >> 2), mel = windMelody(), seq = mel || Array.from({ length: 16 }, (_, k) => motif.at(k)), d = seq[i];
            if (d != null) {
              let gap = 1; while (gap < 16 && seq[(i + gap) % 16] == null) gap++;
              const n = E.n(4 + d, 0);
              lead.triggerAttackRelease(Tone.Frequency(n).transpose(-12), Math.min(gap * q * 0.95, 3), t, 0.6 + Math.min(windChange(i) / 12, 1) * 0.2);
              click.triggerAttackRelease(0.01, t, 0.6);
              E.note(n, t); if (mel) E.mel(i, t, n);
            }
          }
          if (s === 0 && bar % 4 === 3) motif.mutate(0.4);
        },
        // Każdy błysk pulsara to ćwierćnuta: cichy talerz, mocniej na raz.
        pulse(t) { fire(ride, beat++ % 4 === 0 ? "D3" : "C3", t, 0.45 + Math.random() * 0.15); },
      };
    },
  },

  // Nieużywany od 5.12.2026 (autor: speedcore „nie nadaje się jako utwór”, Geminga zdjęta z mapy). Geminga (od 4.12.2026): 253 błyski na minutę, każdy błysk to ćwierćnuta (tempoFloor 160, bez dzielenia).
  // Czwarta wersja (5.12.2026): speedcore, wzór autora Liza 'N' Eliaz „Voyager” (bez kopiowania). Z pomiaru nagrania autora:
  // stopa na każdej ćwierćnucie jest zarazem basem (klik, zjazd wysokości ze 150 do 50–60 Hz, prawie nie cichnie do następnej),
  // a klimat robią dwie przesterowane niskie syntezy (autor: „rum rum… rum rum…” co dwie ćwierćnuty i wyżej
  // „trrrrrryrrrry…”, drgające ok. 17 razy na sekundę). Pomysł autora: na „trrrr” wolna melodia, ale w rytmie, a ściany z naszych nut.
  // Stąd: stopa na każdym błysku, strojona do podstawy akordu; Bas „rum rum” co dwa błyski; Melodia to „trrrr”: nuta z wiatru
  // co dwa błyski, pocięta na szesnastki (16,9 na sekundę); Tło: przesterowany akord z wiatru, przysiada pod stopą.
  // Co 16 taktów dwa bez stopy (melodia i akordy zostają), w drugim werbel szesnastkami coraz głośniej, na jednej wysokości.
  breakcore: {
    label: "Speedcore", level: -7, melShift: 0, pulseRole: "Stopa", thin: true, tempoFloor: 160, scales: ["phrygian", "phrygian"],
    make(B) {
      // Stopa jak przesterowana 909: membrana ze zjazdem wysokości, mocny przester, bez puszczania (sam atak, jak w Ambiencie).
      const kF = new Tone.Filter({ frequency: 14000, type: "lowpass" }).connect(B.lim);
      const kDist = new Tone.Distortion({ distortion: 0.95, oversample: "2x" }).connect(kF);
      const kick = vol(new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 3, envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.01 } }), -12).connect(kDist);
      // Klik na początku stopy z prawdziwej próbki (stopa z Liquidu przez filtr górny): twardy atak (autor, 5.12.2026: „bit za miękki”).
      const clickHP = new Tone.Filter({ frequency: 900, type: "highpass" }).connect(B.lim);
      const click = vol(sampler({ C2: "dnb-stopa" }, 0.05), -6).connect(clickHP);
      // Przysiadanie pod stopą dla basu, melodii i tła.
      const pump = new Tone.Gain(1).connect(B.lim);
      const duck = (t) => { pump.gain.cancelScheduledValues(t); pump.gain.setValueAtTime(0.35, t); pump.gain.linearRampToValueAtTime(1, t + 0.15); };
      // Bas „rum rum”: gruba piła przez filtr i przester, nisko.
      const bOut = new Tone.Filter({ frequency: 2500, type: "lowpass", rolloff: -12 }).connect(pump);
      const bDist = new Tone.Distortion(0.8).connect(bOut);
      const bass = vol(new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 3, spread: 30 }, filter: { type: "lowpass", Q: 2, rolloff: -24 },
        envelope: { attack: 0.004, decay: 0.08, sustain: 0.6, release: 0.03 }, filterEnvelope: { attack: 0.002, decay: 0.08, sustain: 0.3, release: 0.05, baseFrequency: 180, octaves: 2.5 } }), -20).connect(bDist);
      // Melodia „trrrr”: wyżej, piła i prostokąt przez przester, każda szesnastka to nowe uderzenie tej samej nuty.
      const mOut = new Tone.Filter({ frequency: 9000, type: "lowpass", rolloff: -12 });
      const mVol = new Tone.Volume(5).connect(B.side(pump)); // głośność za przesterem: przed nim zmienia tylko brud
      mOut.connect(mVol); mOut.connect(new Tone.Gain(0.2).connect(B.rev));
      const mDist = new Tone.Distortion(0.65).connect(mOut);
      const lead = vol(new Tone.MonoSynth({ oscillator: { type: "fatsawtooth", count: 2, spread: 14 }, filter: { type: "lowpass", Q: 1, rolloff: -12 },
        envelope: { attack: 0.002, decay: 0.045, sustain: 0.25, release: 0.02 }, filterEnvelope: { attack: 0.001, decay: 0.05, sustain: 0.3, release: 0.03, baseFrequency: 600, octaves: 3.2 } }), -8).connect(mDist);
      // Akordy „wrrry wry wrrrr wry wry” (autor, 5.12.2026; wcześniej ciągła ściana „laaa la la”, za bardzo z przodu): krótkie
      // uderzenia akordu nisko, przez mocny przester, każde drga szybko (tremolo 17 Hz, „rrr”), a filtr otwiera się i zamyka („y”).
      const wOut = new Tone.Filter({ frequency: 2400, type: "lowpass", rolloff: -12 });
      const wVol = new Tone.Volume(-2).connect(pump);
      wOut.connect(wVol); wOut.connect(new Tone.Gain(0.25).connect(B.rev));
      const wDist = new Tone.Distortion(0.9).connect(wOut);
      const trem = new Tone.Tremolo({ frequency: 16.9, depth: 0.75, spread: 0 }).connect(wDist).start();
      const wall = vol(new Tone.PolySynth(Tone.MonoSynth, { oscillator: { type: "fatsawtooth", count: 2, spread: 20 }, filter: { type: "lowpass", Q: 4, rolloff: -24 },
        envelope: { attack: 0.005, decay: 0.2, sustain: 0.7, release: 0.06 }, filterEnvelope: { attack: 0.03, decay: 0.18, sustain: 0.35, release: 0.08, baseFrequency: 160, octaves: 3.5 } }), -29).connect(trem);
      // Wzór na 2 takty (32 szesnastki): wrrry (długie) wry (krótkie) wrrrr (długie) wry wry; pozycja i długość w szesnastkach.
      const WRY = [[0, 6], [7, 2], [12, 7], [22, 2], [26, 3]];
      // Perkusja nad stopą z próbek: hi-hat na „i”, werbel w narastaniu.
      const hat = vol(sampler({ C3: "dnb-hat-1", D3: "dnb-hat-2" }, 0.03), -20).connect(B.lim);
      const ohat = vol(sampler({ C3: "dnb-ohat" }, 0.06), -21).connect(B.lim);
      const snare = vol(sampler({ C3: "dnb-werbel-1" }, 0.05), -20).connect(B.lim);
      const motif = new Motif(16, [0, 7], 0.4);
      // „Rum rum”: dwie szesnastki po „i” pierwszego błysku, potem cisza do następnej pary (wzór na dwa błyski).
      const RUM = [2, 3];
      const prog = [0, 5, 3, 4];
      const sx = () => Tone.Time("16n").toSeconds();
      let chordDeg = prog[0], kickOn = true, held = null, curI = -1;
      const fire = (node, note, t, v) => { if (node.loaded) node.triggerAttack(note, t, v); };
      const kickNote = () => { let f = Tone.Frequency(E.n(chordDeg, -2)).toFrequency(); while (f > 70) f /= 2; while (f < 40) f *= 2; return f; };
      return {
        mix: { Melodia: lead, Akordy: wall, Bas: bass, Stopa: kick, Werbel: snare, "Hi-hat": hat, "Otwarty hi-hat": ohat },
        nodes: [kF, kDist, kick, clickHP, click, trem, mVol, wVol, pump, bOut, bDist, bass, mOut, mDist, lead, wOut, wDist, wall, hat, ohat, snare], tun: [lead, bass, wall],
        step(t, s, bar) {
          const phrase = bar % 16, x = sx();
          kickOn = phrase < 14;
          if (s === 0 && bar % 2 === 0) {
            const part = (bar / 2) % 4;
            chordDeg = windChord(part) ?? prog[part];
            E.chord(chordDegs(chordDeg, 3).map((d) => E.n(d, -2)), t);
            wOut.frequency.rampTo(map(E.bright(), 0, 1, 1600, 3600), 2, t);
          }
          if (s === 0 && kickOn) Tone.Draw.schedule(() => vis.beat(), t);
          const w = WRY.find(([at]) => at === (bar % 2) * 16 + s);
          if (w) wall.triggerAttackRelease(chordDegs(chordDeg, 3).map((d) => E.n(d, -2)), w[1] * x * 0.95, t, w[1] > 3 ? 0.9 : 0.7);
          // Bas „rum rum” co dwa błyski; w taktach bez stopy też, żeby rytm został.
          if (RUM.includes(s % 8)) bass.triggerAttackRelease(E.n(chordDeg + (s % 8 === 3 && E.busy() > 0.4 ? 4 : 0), -2), x * 0.9, t, 0.9);
          // Melodia: nuta z wiatru co dwa błyski, pocięta na szesnastki. Pauza w melodii: ta sama nuta dalej, ciszej.
          const i = (bar % 8) * 2 + (s >> 3), mel = windMelody(), d = mel ? mel[i] : motif.at(i);
          if (i !== curI) {
            curI = i;
            if (d != null) { held = E.n(d, -1); if (s % 8 === 0) { E.note(held, t); if (mel) E.mel(i, t, held); } }
          }
          if (held) lead.triggerAttackRelease(held, x * 0.7, t, (d != null ? 0.75 : 0.45) * (s % 4 === 0 ? 1 : 0.8));
          // Hi-hat na „i” każdego błysku, przy gęstym wietrze też szesnastki.
          if (kickOn && s % 4 === 2) fire(ohat, "C3", t, 0.55);
          if (kickOn && s % 2 === 1 && E.busy() > 0.4) fire(hat, s % 4 === 1 ? "C3" : "D3", t, 0.35);
          // Narastanie przed nową frazą: werbel szesnastkami, coraz głośniej, na jednej wysokości.
          if (phrase === 15) fire(snare, "C3", t, 0.25 + s * 0.045);
          else if (phrase === 14 && s >= 8 && s % 2 === 0) fire(snare, "C3", t, 0.2 + (s - 8) * 0.02);
          if (s === 0 && bar % 8 === 7) motif.mutate(0.5);
        },
        // Każdy błysk Gemingi to stopa (1:1), strojona do podstawy akordu; poza dwoma taktami bez stopy.
        pulse(t) { if (kickOn) { kick.triggerAttack(kickNote(), t, 1); if (click.loaded) click.triggerAttack("C2", t, 0.9); duck(t); } },
      };
    },
  },

  // Szybki pulsar czeka na muzykę eksperymentalną (autor, 17.11.2026): wybrany z mapy nie gra nic.
  soon: {
    label: "Coming soon", silent: true, scales: ["lydian", "aeolian"],
    make() { return { mix: {}, nodes: [], tun: [], step() {} }; },
  },

  // Terzan 5: 716 obrotów na sekundę. Kierunek autora (18.11.2026): Aphex Twin, #3, bez kopiowania utworu. Bardzo wolno: nowy akord co 4096 obrotów (około 5,7 s),
  // każdy narasta przez kilka sekund i rozpływa się w następny, dolny głos idzie dalej, gdy melodia stoi. Iskra zostaje, bo to wyznacznik pulsara.
  // Terzan 5 w nowej jakości (7.12.2026, najpierw pod ?dev): te same role i proporcje, a do tego: nona w akordzie (czwarty głos),
  // tło akordów bez dołu, bas przez nasycenie, melodia przez wolny chorus i w echu ping-pong z nierówną siłą,
  // cichy szum wokół akordu (jak w przykładzie Aphex Twin #3: szum wokół dźwięków), narasta i gaśnie razem z akordem.
  terzan3: { label: "Experimental", level: 2, how: (psr) => GENRES.terzan.how(psr), pulseBurst: true, flashes: true, scales: ["lydian", "aeolian"],
    tuning: (psr) => `pure intervals from ${fmt(1 / psr.P, 1)} Hz`, make(B) { return GENRES.terzan2.make(B, true); } },
  terzan2: {
    label: "Experimental", level: 2, /* z pomiaru 8.12.2026 */ how: (psr) => GENRES.terzan.how(psr), pulseBurst: true, flashes: true, scales: ["lydian", "aeolian"],
    tuning: (psr) => `pure intervals from ${fmt(1 / psr.P, 1)} Hz`,
    make(B, light) { // light: lżejsza dla przeglądarki (terzan3, 10.12.2026, pod ?dev; autor słyszał trzaski, nagranie offline czyste)
      const F = 1 / psr.P; // 716,4 Hz
      // Iskra: filtr stoi zawsze na całkowitej wielokrotności obrotu, wiatr wybiera którą.
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: F * 16, type: "bandpass", Q: 1.5 }).connect(zPan);
      // W lżejszej te same 4 bity przez WaveShaper (schodki jak w BitCrusherze Tone 14), bez osobnego wątku AudioWorklet.
      const crush = light ? new Tone.WaveShaper((x) => 0.125 * Math.floor(x / 0.125 + 0.5), 4096).connect(zf) : new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), -3).connect(crush);
      // Tło: czysty ton pulsara, który pojawia się tylko wewnątrz akordu, razem z jego narastaniem.
      const axisOut = new Tone.Volume(-36).connect(B.rev);
      const axisEnv = new Tone.AmplitudeEnvelope({ attack: 3.2, decay: 1, sustain: 0.7, release: 4 }).connect(axisOut);
      const axis = new Tone.Oscillator(F, "sine").connect(axisEnv).start();
      // Głos pływa jak taśma: wolna fala i losowe drżenie opóźnienia, razem około 5–10 centów, każdy głos inaczej.
      const wander = (out, rate) => {
        const d = new Tone.Delay(0.018, 0.05).connect(out);
        const lfo = new Tone.LFO({ frequency: rate, min: -0.005, max: 0.005 }).connect(d.delayTime).start();
        const n = new Tone.Noise("white").start(), lp = new Tone.Filter({ frequency: 2.5, type: "lowpass", rolloff: -24 }), g = new Tone.Gain(0.06);
        n.connect(lp); lp.connect(g); g.connect(d.delayTime);
        return { in: d, parts: [d, lfo, n, lp, g] };
      };
      // Akordy: barwa żyje, bo filtr otwiera się razem z narastaniem i zamyka przy wybrzmiewaniu. Trójkąt zamiast zestawu alikwotów, żeby nie szło w organy.
      const padBus = new Tone.Volume(0);
      // W lżejszej każdy głos ma jeden trójkąt zamiast dwóch rozstrojonych, a szerokość daje jeden wspólny wolny chorus.
      const padCh = light ? new Tone.Chorus(0.5, 2.5, 0.4).start() : null;
      const padOut = padCh || padBus; if (padCh) padBus.connect(padCh);
      padOut.connect(B.side(B.rev));
      const padDry = new Tone.Gain(0.4).connect(B.side(B.lim));
      const padHp = new Tone.Filter(150, "highpass"); padOut.connect(padHp); padHp.connect(padDry); // bez dołu na suchej części
      const padOpts = (attack, release, base, oct) => ({ maxPolyphony: 4, voice: Tone.MonoSynth, options: { oscillator: light ? { type: "triangle" } : { type: "fattriangle", count: 2, spread: 11 }, envelope: { attack, decay: 3, sustain: 0.75, release },
        filter: { type: "lowpass", Q: 0.8, rolloff: -12 }, filterEnvelope: { attack: attack * 1.15, decay: 3, sustain: 0.45, release, baseFrequency: base, octaves: oct, exponent: 2 } } });
      // Lżejsza: jeden trójkąt jest głośniejszy niż dwa rozstrojone, więc ciszej o tyle, ile wyszło z pomiaru warstw (10.12.2026: akordy +2,8, bas +4,6 dB).
      const padDb = light ? -21.8 : -19, lowDb = light ? -17.6 : -13;
      const voices = [0.073, 0.097, 0.131].map((rate) => { const w = wander(padBus, rate); return { syn: vol(new Tone.PolySynth(padOpts(3.2, 6, 260, 2.4)), padDb).connect(w.in), parts: w.parts, w }; });
      // Nona (czwarty głos) przez pływanie pierwszego głosu, bez własnego toru szumu i LFO: mniej pracy dla przeglądarki (autor słyszał trzaski).
      voices.push({ syn: vol(new Tone.PolySynth(padOpts(3.2, 6, 260, 2.4)), padDb).connect(voices[0].w.in), parts: [] });
      // Bas: dolny głos akordu, szybciej wchodzi, bo przechodzi po dźwiękach także w połowie akordu.
      const lowSat = new Tone.Chebyshev({ order: 2, wet: 0.45 }).connect(B.lim);
      const lowW = wander(lowSat, 0.053);
      const low = vol(new Tone.PolySynth(padOpts(1.3, 4.5, 180, 1.4)), lowDb).connect(lowW.in);
      // Melodia: miękki, szklisty dźwięk wysoko, blisko tonu pulsara, niesiony przez długie echo.
      const echo = new Tone.PingPongDelay({ delayTime: "2n.", feedback: 0.4, wet: 0.35 }).connect(B.rev);
      const leadCh = new Tone.Chorus(0.6, 3, 0.35).start().connect(B.side(echo));
      // Szum wokół akordu: wąskie pasmo przy tonie pulsara, cicho, krąży w stereo.
      const hissOut = new Tone.Volume(-26).connect(B.rev); // z pomiaru: przy −34 był ok. −40 dB względem basu, prawie niesłyszalny
      const hissPan = new Tone.AutoPanner(0.04).start().connect(hissOut);
      const hissEnv = new Tone.AmplitudeEnvelope({ attack: 3.5, decay: 1, sustain: 0.6, release: 5 }).connect(hissPan);
      const hissF = new Tone.Filter({ frequency: F, type: "bandpass", Q: 1.2 }).connect(hissEnv);
      const hiss = new Tone.Noise("pink").connect(hissF).start();
      const lead = vol(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 2, modulationIndex: 1.1, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.35, decay: 3, sustain: 0.2, release: 5 }, modulationEnvelope: { attack: 0.3, decay: 2, sustain: 0.1, release: 3 } }), -8).connect(leadCh);
      const SC = { bright: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], dark: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5] };
      const hz = (d) => F * 2 ** Math.floor(d / 7) * SC[E.dark() ? "dark" : "bright"][((d % 7) + 7) % 7];
      const into = (f, lo) => { while (f >= lo * 2) f /= 2; while (f < lo) f *= 2; return f; };
      let spark = 0, root = 0, fallback = 0, vi = 0;
      return {
        melHz: (d) => into(hz(d), F / 2),
        mix: { Melodia: lead, Akordy: { output: padBus }, "Tło": { output: axisOut }, Szum: { output: hissOut }, Impuls: zap, Bas: low },
        nodes: [zPan, zf, crush, zap, axisOut, axisEnv, axis, padBus, ...(padCh ? [padCh] : []), padDry, padHp, ...voices.flatMap((v) => [v.syn, ...v.parts]), low, lowSat, ...lowW.parts, echo, leadCh, hissOut, hissPan, hissEnv, hissF, hiss, lead], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(F * Math.round(lerp(13, 18, E.bright())), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.7 * Math.sin(k * Math.PI / 32), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 8 ? 0.45 : 0.95) + Math.random() * 0.05);
          const len = Tone.Time("1m").toSeconds();
          // Nowy akord co dwa takty. Idzie w stronę, w którą zmienił się wiatr; przy gęstym wietrze dalej.
          if (s === 0 && bar % 2 === 0) {
            const raw = windDegrees(0, 7), way = raw ? Math.sign(raw[15] - raw[0]) || 1 : 1;
            root = (root + way * (E.busy() > 0.4 ? 3 : 2) + 14) % 7;
            const ch = [root + 2, root + 4, root + 6, root + 8].map((d) => into(hz(d), 180)); // nona jako czwarty głos
            ch.forEach((f, i) => voices[(vi + i) % 4].syn.triggerAttackRelease(f, len * 1.9, t, i === 3 ? 0.45 : 0.6)); vi++;
            low.triggerAttackRelease(into(hz(root), 87), len * 0.95, t, 0.8);
            axisEnv.triggerAttackRelease(len * 1.6, t); hissF.frequency.setValueAtTime(F * (E.bright() > 0.5 ? 2 : 1), t); hissEnv.triggerAttackRelease(len * 1.5, t);
            E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
            Tone.Draw.schedule(() => vis.beat(), t);
          }
          // W połowie akordu dolny głos schodzi lub wchodzi na inny dźwięk, także gdy melodia stoi.
          if (s === 0 && bar % 2 === 1) low.triggerAttackRelease(into(hz(root + (bar % 4 === 1 ? 4 : 2)), 87), len * 0.95, t, 0.7);
          // Jedna nuta frazy z wiatru na takt.
          if (s !== 0) return;
          const mel = windMelody();
          let d = mel ? mel[bar % 16] : null;
          if (!mel && chance(0.5)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) return;
          const n = into(hz(d), F / 2);
          lead.triggerAttackRelease(n, len * 0.9, t, 0.5 + Math.random() * 0.18);
          E.note(Tone.Frequency(n).toNote(), t); if (mel) E.mel(bar % 16, t, n);
        },
      };
    },
  },
  terzan: {
    label: "Experimental", level: 1, pulseBurst: true, flashes: true, scales: ["lydian", "aeolian"],
    tuning: (psr) => `pure intervals from ${fmt(1 / psr.P, 1)} Hz`,
    how: (psr) => {
      const rate = bpmFor(psr) * 4 / 60, turns = Math.round(1 / rate / psr.P);
      return `No drums and almost no hurry. Every ${turns * 32} turns of the pulsar, about ${fmt(turns * 32 * psr.P, 1)} seconds, a new chord swells up and melts into the next, with the low voice still moving underneath. The solar wind writes the slow melody on top. Once every ${turns} turns there is a high electric spark, ${fmt(rate, 1)} a second, and inside each chord you can faintly hear the pulsar itself, a ${fmt(1 / psr.P, 0)} Hz tone. Every pitch is a pure interval from that tone.`;
    },
    make(B) {
      const F = 1 / psr.P; // 716,4 Hz
      // Iskra: filtr stoi zawsze na całkowitej wielokrotności obrotu, wiatr wybiera którą.
      const zPan = new Tone.Panner(0).connect(B.lim);
      const zf = new Tone.Filter({ frequency: F * 16, type: "bandpass", Q: 1.5 }).connect(zPan);
      const crush = new Tone.BitCrusher(4).connect(zf);
      const zap = vol(new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.0003, decay: 0.004, sustain: 0 } }), -3).connect(crush);
      // Tło: czysty ton pulsara, który pojawia się tylko wewnątrz akordu, razem z jego narastaniem.
      const axisOut = new Tone.Volume(-36).connect(B.rev);
      const axisEnv = new Tone.AmplitudeEnvelope({ attack: 3.2, decay: 1, sustain: 0.7, release: 4 }).connect(axisOut);
      const axis = new Tone.Oscillator(F, "sine").connect(axisEnv).start();
      // Głos pływa jak taśma: wolna fala i losowe drżenie opóźnienia, razem około 5–10 centów, każdy głos inaczej.
      const wander = (out, rate) => {
        const d = new Tone.Delay(0.018, 0.05).connect(out);
        const lfo = new Tone.LFO({ frequency: rate, min: -0.005, max: 0.005 }).connect(d.delayTime).start();
        const n = new Tone.Noise("white").start(), lp = new Tone.Filter({ frequency: 2.5, type: "lowpass", rolloff: -24 }), g = new Tone.Gain(0.06);
        n.connect(lp); lp.connect(g); g.connect(d.delayTime);
        return { in: d, parts: [d, lfo, n, lp, g] };
      };
      // Akordy: barwa żyje, bo filtr otwiera się razem z narastaniem i zamyka przy wybrzmiewaniu. Trójkąt zamiast zestawu alikwotów, żeby nie szło w organy.
      const padBus = new Tone.Volume(0);
      padBus.connect(B.side(B.rev));
      const padDry = new Tone.Gain(0.4).connect(B.side(B.lim)); padBus.connect(padDry);
      const padOpts = (attack, release, base, oct) => ({ maxPolyphony: 4, voice: Tone.MonoSynth, options: { oscillator: { type: "fattriangle", count: 2, spread: 11 }, envelope: { attack, decay: 3, sustain: 0.75, release },
        filter: { type: "lowpass", Q: 0.8, rolloff: -12 }, filterEnvelope: { attack: attack * 1.15, decay: 3, sustain: 0.45, release, baseFrequency: base, octaves: oct, exponent: 2 } } });
      const voices = [0.073, 0.097, 0.131].map((rate) => { const w = wander(padBus, rate); return { syn: vol(new Tone.PolySynth(padOpts(3.2, 6, 260, 2.4)), -19).connect(w.in), parts: w.parts }; });
      // Bas: dolny głos akordu, szybciej wchodzi, bo przechodzi po dźwiękach także w połowie akordu.
      const lowW = wander(B.lim, 0.053);
      const low = vol(new Tone.PolySynth(padOpts(1.3, 4.5, 180, 1.4)), -13).connect(lowW.in);
      // Melodia: miękki, szklisty dźwięk wysoko, blisko tonu pulsara, niesiony przez długie echo.
      const echo = new Tone.FeedbackDelay({ delayTime: "2n.", feedback: 0.4, wet: 0.35 }).connect(B.rev);
      const lead = vol(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 2, modulationIndex: 1.1, oscillator: { type: "sine" }, modulation: { type: "sine" }, envelope: { attack: 0.35, decay: 3, sustain: 0.2, release: 5 }, modulationEnvelope: { attack: 0.3, decay: 2, sustain: 0.1, release: 3 } }), -8).connect(B.side(echo));
      const SC = { bright: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], dark: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5] };
      const hz = (d) => F * 2 ** Math.floor(d / 7) * SC[E.dark() ? "dark" : "bright"][((d % 7) + 7) % 7];
      const into = (f, lo) => { while (f >= lo * 2) f /= 2; while (f < lo) f *= 2; return f; };
      let spark = 0, root = 0, fallback = 0, vi = 0;
      return {
        melHz: (d) => into(hz(d), F / 2),
        mix: { Melodia: lead, Akordy: { output: padBus }, "Tło": { output: axisOut }, Impuls: zap, Bas: low },
        nodes: [zPan, zf, crush, zap, axisOut, axisEnv, axis, padBus, padDry, ...voices.flatMap((v) => [v.syn, ...v.parts]), low, ...lowW.parts, echo, lead], tun: [],
        step(t, s, bar) {
          const k = spark++;
          zf.frequency.setValueAtTime(F * Math.round(lerp(13, 18, E.bright())), t);
          zPan.pan.setValueAtTime(clamp(byPan() + 0.7 * Math.sin(k * Math.PI / 32), -1, 1), t);
          zap.triggerAttackRelease(0.004, t, (k % 8 ? 0.45 : 0.95) + Math.random() * 0.05);
          const len = Tone.Time("1m").toSeconds();
          // Nowy akord co dwa takty. Idzie w stronę, w którą zmienił się wiatr; przy gęstym wietrze dalej.
          if (s === 0 && bar % 2 === 0) {
            const raw = windDegrees(0, 7), way = raw ? Math.sign(raw[15] - raw[0]) || 1 : 1;
            root = (root + way * (E.busy() > 0.4 ? 3 : 2) + 14) % 7;
            const ch = [root + 2, root + 4, root + 6].map((d) => into(hz(d), 180));
            ch.forEach((f) => voices[vi++ % 3].syn.triggerAttackRelease(f, len * 1.9, t, 0.6));
            low.triggerAttackRelease(into(hz(root), 87), len * 0.95, t, 0.8);
            axisEnv.triggerAttackRelease(len * 1.6, t);
            E.chord(ch.map((f) => Tone.Frequency(f).toNote()), t);
            Tone.Draw.schedule(() => vis.beat(), t);
          }
          // W połowie akordu dolny głos schodzi lub wchodzi na inny dźwięk, także gdy melodia stoi.
          if (s === 0 && bar % 2 === 1) low.triggerAttackRelease(into(hz(root + (bar % 4 === 1 ? 4 : 2)), 87), len * 0.95, t, 0.7);
          // Jedna nuta frazy z wiatru na takt.
          if (s !== 0) return;
          const mel = windMelody();
          let d = mel ? mel[bar % 16] : null;
          if (!mel && chance(0.5)) d = [2, 4, 3, 5, 1, 4][fallback++ % 6];
          if (d == null) return;
          const n = into(hz(d), F / 2);
          lead.triggerAttackRelease(n, len * 0.9, t, 0.6);
          E.note(Tone.Frequency(n).toNote(), t); if (mel) E.mel(bar % 16, t, n);
        },
      };
    },
  },
};

// Minimal SoundFont 2 reader. Flattens each preset into a list of playable
// regions (key range + sample + tuning + loop points). Envelopes, filters and
// modulators are ignored; the demo supplies its own envelope.

function parseSF2(buf) {
  const dv = new DataView(buf);
  const str = (o, n) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const c = dv.getUint8(o + i);
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return s;
  };
  if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'sfbk') throw new Error('Not an SF2 file');

  // Collect leaf chunks, descending into LISTs.
  const chunks = {};
  (function walk(o, end) {
    while (o + 8 <= end) {
      const id = str(o, 4), size = dv.getUint32(o + 4, true);
      if (id === 'LIST') walk(o + 12, o + 8 + size);
      else chunks[id] = { offset: o + 8, size };
      o += 8 + size + (size & 1);
    }
  })(12, Math.min(buf.byteLength, 8 + dv.getUint32(4, true)));
  for (const id of ['smpl', 'phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr'])
    if (!chunks[id]) throw new Error(`SF2 is missing its ${id} chunk`);

  const records = (id, size, fn) => {
    const { offset, size: total } = chunks[id], out = [];
    for (let o = offset; o + size <= offset + total; o += size) out.push(fn(o));
    return out;
  };
  const header = o => ({ name: str(o, 20), bag: dv.getUint16(o + 20, true) });
  const bag = o => dv.getUint16(o, true);
  const gen = o => ({ op: dv.getUint16(o, true), s: dv.getInt16(o + 2, true), lo: dv.getUint8(o + 2), hi: dv.getUint8(o + 3) });

  const phdr = records('phdr', 38, o => ({ ...header(o), program: dv.getUint16(o + 20, true), bank: dv.getUint16(o + 22, true), bag: dv.getUint16(o + 24, true) }));
  const pbag = records('pbag', 4, bag), pgen = records('pgen', 4, gen);
  const inst = records('inst', 22, header);
  const ibag = records('ibag', 4, bag), igen = records('igen', 4, gen);
  const shdr = records('shdr', 46, o => ({
    name: str(o, 20),
    start: dv.getUint32(o + 20, true), end: dv.getUint32(o + 24, true),
    loopStart: dv.getUint32(o + 28, true), loopEnd: dv.getUint32(o + 32, true),
    rate: dv.getUint32(o + 36, true), root: dv.getUint8(o + 40), corr: dv.getInt8(o + 41),
    type: dv.getUint16(o + 44, true),
  }));

  // Generator ops used here.
  const G = {
    startOff: 0, endOff: 1, loopStartOff: 2, loopEndOff: 3, startCoarse: 4, endCoarse: 12,
    pan: 17, instrument: 41, keyRange: 43, velRange: 44, loopStartCoarse: 45, atten: 48,
    loopEndCoarse: 50, coarseTune: 51, fineTune: 52, sampleID: 53, sampleModes: 54, rootKey: 58,
  };

  // Zones of one preset/instrument. A leading zone without the terminal
  // generator (instrument / sampleID) is the global zone.
  function zones(from, to, bags, gens, terminal) {
    const zs = [];
    for (let b = from; b < to; b++) {
      const z = {};
      for (let k = bags[b]; k < bags[b + 1]; k++) z[gens[k].op] = gens[k];
      zs.push(z);
    }
    const global = zs.length && !(terminal in zs[0]) ? zs.shift() : {};
    return zs.filter(z => terminal in z).map(z => ({ ...global, ...z }));
  }

  const presets = [];
  for (let p = 0; p < phdr.length - 1; p++) {
    const regions = [];
    for (const pz of zones(phdr[p].bag, phdr[p + 1].bag, pbag, pgen, G.instrument)) {
      const ii = pz[G.instrument].s & 0xffff;
      if (ii >= inst.length - 1) continue;
      for (const iz of zones(inst[ii].bag, inst[ii + 1].bag, ibag, igen, G.sampleID)) {
        const s = shdr[iz[G.sampleID].s & 0xffff];
        if (!s || s.type & 0x8000) continue; // ROM samples
        const iv = op => (iz[op] ? iz[op].s : 0);
        const pv = op => (pz[op] ? pz[op].s : 0);
        const range = (z, op) => (z[op] ? [z[op].lo, z[op].hi] : [0, 127]);
        const [ikl, ikh] = range(iz, G.keyRange), [pkl, pkh] = range(pz, G.keyRange);
        const [ivl, ivh] = range(iz, G.velRange), [pvl, pvh] = range(pz, G.velRange);
        const keyLo = Math.max(ikl, pkl), keyHi = Math.min(ikh, pkh);
        const velLo = Math.max(ivl, pvl), velHi = Math.min(ivh, pvh);
        if (keyLo > keyHi || velLo > velHi) continue;
        const root = iz[G.rootKey] && iz[G.rootKey].s >= 0 ? iz[G.rootKey].s : (s.root <= 127 ? s.root : 60);
        regions.push({
          keyLo, keyHi, velLo, velHi, root,
          start: s.start + iv(G.startOff) + 32768 * iv(G.startCoarse),
          end: s.end + iv(G.endOff) + 32768 * iv(G.endCoarse),
          loopStart: s.loopStart + iv(G.loopStartOff) + 32768 * iv(G.loopStartCoarse),
          loopEnd: s.loopEnd + iv(G.loopEndOff) + 32768 * iv(G.loopEndCoarse),
          rate: s.rate,
          // Preset-level tuning/attenuation/pan add to the instrument's.
          tune: 100 * (iv(G.coarseTune) + pv(G.coarseTune)) + iv(G.fineTune) + pv(G.fineTune) + s.corr,
          atten: Math.max(0, iv(G.atten) + pv(G.atten)),
          pan: Math.max(-1, Math.min(1, (iv(G.pan) + pv(G.pan)) / 500)),
          loop: (iv(G.sampleModes) & 1) === 1,
        });
      }
    }
    presets.push({ name: phdr[p].name.trim(), program: phdr[p].program, bank: phdr[p].bank, regions });
  }

  const { offset, size } = chunks.smpl;
  const data = new Int16Array(buf.slice(offset, offset + (size & ~1)));
  return { presets, data };
}

// Regions to play for a (possibly fractional) MIDI pitch. Outside the
// instrument's range, use the nearest regions and stretch them.
function sf2RegionsFor(preset, midi, vel = 100) {
  const k = Math.round(midi);
  const byVel = preset.regions.filter(r => r.velLo <= vel && vel <= r.velHi);
  const pool = byVel.length ? byVel : preset.regions;
  const dist = r => Math.max(r.keyLo - k, k - r.keyHi, 0);
  const d = Math.min(...pool.map(dist));
  return pool.filter(r => dist(r) === d);
}

// Playback rate that makes a region sound at the given MIDI pitch.
const sf2Rate = (r, midi) => Math.pow(2, (midi - r.root) / 12 + r.tune / 1200);

if (typeof module !== 'undefined') module.exports = { parseSF2, sf2RegionsFor, sf2Rate };

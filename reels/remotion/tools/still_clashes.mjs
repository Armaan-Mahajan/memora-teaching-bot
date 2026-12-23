// still_clashes.mjs — would a planned still (script.json carousel / image / thumbnail) land on the wrong moment?
// stills.mjs asks before it renders anything. No browser here, so test_stills.py can run it.
export const lineOf = (vo, id) => { const l = vo.lines.find(l => l.id === id); if (!l) throw new Error(`script has no line "${id}"`); return l; };
export const timeOf = (vo, s) => lineOf(vo, s.line).at + (s.at ?? 0.95) * lineOf(vo, s.line).dur + (s.plus ?? 0);

const NAME = { title: 'the title changing to the answer', end: 'the fade into the end card', moment: 'the 3D moment (camera off flat, labels hidden)',
  cold: "the cold open's rewind to the story" };

// windows: the shell's transitions (kit shellWindows). end: the last second there is a frame for.
export const clashes = (script, vo, windows, end) => {
  const deck = script.carousel ?? [], swap = windows.find(w => w.kind === 'title');
  const planned = [
    ...deck.map((s, i) => ({ what: `carousel slide ${i + 1} (line "${s.line}")`, s, last: i === deck.length - 1 })),
    ...['image', 'thumbnail', 'thumbnail_alt'].filter(k => script[k]).map(k => ({ what: `${k} (line "${script[k].line}")`, s: script[k] })),
  ];
  const frame = s => Math.min(end, Math.max(0, Math.round(timeOf(vo, s) * 30) / 30));
  const inside = t => windows.find(w => t >= w.from && t <= w.to);
  // The carousel's last slide is the one people save: the finished picture under the answer (FORMAT.md). A 3D moment often
  // sits on that line too, so say where its clean stretches are.
  const clean = line => {
    const ok = s => { const t = frame({ line, ...s }); return !inside(t) && t > swap.to && !windows.some(w => w.kind === 'end' && t > w.from); };
    const runs = steps => steps.reduce((r, s) => { if (!ok(s)) r.push([]); else r.at(-1).push(s); return r; }, [[]]).filter(r => r.length);
    const n = (k, from) => Array.from({ length: k }, (_, i) => (i + from) / 100);
    const at = runs(n(101, 0).map(at => ({ at }))), plus = runs(n(300, 1).map(plus => ({ at: 1, plus })));
    if (at.at(-1)?.at(-1).at === 1 && plus[0]?.[0].plus === 0.01) plus.shift();       // the same stretch, running past the line
    return [...at.map(r => `"at": ${r[0].at} to ${r.at(-1).at}`), ...plus.map(r => `"at": 1, "plus": ${r[0].plus} to ${r.at(-1).plus}`)];
  };
  return planned.flatMap(p => {
    const t = frame(p.s), w = inside(t), early = p.last && swap && t < swap.from;
    if (!w && !early) return [];
    const where = `${p.what} at ${t.toFixed(2)} s ` + (w ? `lands in ${NAME[w.kind]} (${w.from.toFixed(2)}–${w.to.toFixed(2)} s)`
      : "comes before the title has changed to the answer, and it's the slide people save");
    if (!p.last || !swap) return [`${where}: move its "at"/"plus" out of that window`];
    const free = clean(p.s.line);
    return [`${where}: ` + (free.length ? `use ${free.join(', or ')}`
      : 'no clean frame is left under the answer, so start the 3D moment later or make it shorter (MOMENT in Reel.tsx)')];
  });
};

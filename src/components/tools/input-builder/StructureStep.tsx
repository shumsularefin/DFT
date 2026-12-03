import { useRef } from 'react';
import { latticeParameters, cellVolume, guessCellType } from '../../../lib/crystal/lattice';
import { reducedFormula, speciesCounts } from '../../../lib/crystal/structure';
import { takeHandoff } from '../../../lib/handoff';
import { loadCurrent, saveCurrent } from '../../../lib/currentStructure';
import { expandRepeats } from '../../../lib/vasp/incar';
import { compressRepeats, toWrittenOrder } from '../../../lib/vasp/builder';
import { parseKpoints } from '../../../lib/vasp/kpoints';
import StructureView from '../../structure/StructureView';
import { MAX_POSCAR_BYTES, PRESETS, useBuilder } from './store';
import { useEffect } from 'react';

export default function StructureStep() {
  const { poscarText, structure, parseError, parseWarnings, loadPoscar, setStructure } = useBuilder();
  const fileRef = useRef<HTMLInputElement>(null);
  const magmom = useBuilder((st) => st.entries.find((e) => e.name === 'MAGMOM')?.value);

  useEffect(() => {
    const sent = takeHandoff(['structure']);
    let h = sent && sent.kind === 'structure' ? sent : null;
    // Opened directly, with no share link: start from the site's current structure and its spins (D-127).
    if (!h && !useBuilder.getState().structure && !/(?:^|[#&])s=/.test(location.hash)) {
      const c = loadCurrent();
      if (c)
        h = {
          v: 1,
          kind: 'structure',
          from: c.from,
          structure: c.structure,
          label: c.label,
          ...(c.magmom ? { magmom: c.magmom } : {}),
        };
    }
    if (h) {
      setStructure(h.structure, h.label);
      const st = useBuilder.getState();
      // What the previous tool already knows comes with the structure (D-108): ENMAX and the POTCAR variants from
      // the Material Builder, the band path from the k-path tool, and the task to open with.
      if (h.enmax) st.set('enmax', String(h.enmax));
      if (h.potcar) st.set('potcarLabels', h.potcar.split(/\s+/).filter(Boolean));
      if (h.task && PRESETS.some((p) => p.id === h.task)) st.choosePreset(h.task);
      else if (h.enmax) st.resetToPreset();
      if (h.kpoints) {
        // A line path (k-path tool) or a mesh (the Material Builder's k-point convergence test).
        let k: ReturnType<typeof parseKpoints> | null;
        try {
          k = parseKpoints(h.kpoints);
        } catch {
          k = null;
        }
        if (k?.kind === 'mesh') {
          st.setKpMode(k.centering);
          st.set('meshOverride', k.mesh);
        } else st.set('lineKpoints', h.kpoints);
      }
      if (h.system) st.set('systemType', h.system);
      if (h.magmom) {
        // MAGMOM refers to this POSCAR's atom order. A non-collinear preset (SOC) needs three numbers per atom, so
        // collinear moments are written along z, as the Material Builder did before D-108.
        const now = useBuilder.getState();
        const on = (n: string) => /^\.?t/i.test(now.entries.find((e) => e.name === n)?.value.trim() ?? '');
        // The handoff MAGMOM follows h.structure's order; the builder keeps its sites in written POSCAR order (D-136).
        const n = h.structure.species.length;
        const m = toWrittenOrder(h.structure, expandRepeats(h.magmom));
        const text = compressRepeats(m.map(String));
        if (on('LSORBIT') || on('LNONCOLLINEAR')) {
          now.setEntry('MAGMOM', m.length === n ? m.map((x) => `0 0 ${x}`).join('  ') : text);
        } else if (m.length === 3 * n) {
          // Three numbers per atom: non-collinear moments from the Builder (S-065, LNONCOLLINEAR).
          now.setEntry('LNONCOLLINEAR', '.TRUE.');
          now.setEntry('MAGMOM', text);
        } else {
          now.setEntry('ISPIN', '2');
          now.setEntry('MAGMOM', text);
        }
      }
    }
  }, [setStructure]);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_POSCAR_BYTES) {
      useBuilder.setState({
        parseError: 'This file is larger than 25 MB, which is more than the builder accepts.',
        structure: null,
      });
      return;
    }
    loadPoscar(await f.text());
    const loaded = useBuilder.getState().structure;
    if (loaded) saveCurrent(loaded, { label: f.name, from: 'input-builder' });
  };

  const lp = structure ? latticeParameters(structure.lattice) : null;
  const f = (x: number, d = 4) => x.toFixed(d);
  return (
    <section aria-labelledby="ib-s1">
      <h2 id="ib-s1">1. Structure</h2>
      <p>
        Paste a POSCAR or CONTCAR, or choose a file. It is read in this page and never uploaded. Files up to
        25 MB are accepted.
      </p>
      <div
        className="ib-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void onFile(e.dataTransfer.files[0]);
        }}
      >
        <label htmlFor="ib-poscar">POSCAR text</label>
        <textarea
          id="ib-poscar"
          rows={10}
          spellCheck={false}
          value={poscarText}
          onChange={(e) => loadPoscar(e.target.value)}
          aria-describedby={parseError ? 'ib-poscar-err' : undefined}
          aria-invalid={parseError ? true : undefined}
        />
        <label htmlFor="ib-file">Or choose a POSCAR / CONTCAR file</label>
        <input id="ib-file" ref={fileRef} type="file" onChange={(e) => void onFile(e.target.files?.[0])} />
      </div>
      {parseError && poscarText.trim() !== '' && (
        <p id="ib-poscar-err" role="alert" className="ib-error">
          {parseError}
        </p>
      )}
      {parseWarnings.map((w) => (
        <p key={w} className="ib-note">
          {w}
        </p>
      ))}
      {structure && lp && (
        <div aria-live="polite">
          <h3>What was read</h3>
          <dl className="ib-facts">
            <dt>Formula</dt>
            <dd>{reducedFormula(structure)}</dd>
            <dt>Atoms</dt>
            <dd>{structure.species.length}</dd>
            <dt>Volume</dt>
            <dd>{f(cellVolume(structure.lattice), 3)} &Aring;&sup3;</dd>
            <dt>Lattice</dt>
            <dd>
              a = {f(lp.a)}, b = {f(lp.b)}, c = {f(lp.c)} &Aring;; &alpha; = {f(lp.alpha, 2)}&deg;, &beta; ={' '}
              {f(lp.beta, 2)}&deg;, &gamma; = {f(lp.gamma, 2)}&deg;
            </dd>
            <dt>Cell shape</dt>
            <dd>
              {guessCellType(structure.lattice)} (the shape of this cell as written, not the full crystal
              symmetry)
            </dd>
          </dl>
          <p className="ib-warn" role="note">
            <strong>POSCAR order is the order for MAGMOM and LDAU values.</strong> Species in order:{' '}
            {speciesCounts(structure)
              .map((s) => `${s.symbol} (${s.count})`)
              .join(', ')}
            .
          </p>
        </div>
      )}
      {structure && (
        <div className="ib-view">
          <h3>See it</h3>
          <StructureView
            structure={structure}
            label="your POSCAR"
            magmom={magmom}
            id="ib-sv"
            from="input-builder"
          />
        </div>
      )}
    </section>
  );
}

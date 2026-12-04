/* DFT Studio <-> DFT Handbook integration (D-100). Loaded last, after the Studio scripts.
 * Uses window.SiteBridge (src/components/studio/bridge.ts): the site's verified readers, structure checks,
 * clean-up operations, INCAR rules and tool hand-offs. Nothing here computes science of its own.
 */
(() => {
  'use strict';
  const B = window.SiteBridge;
  const V = window.VESTA;
  const T = window.StudioKit;
  if (!B || !V || !T) return;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const name = () => (V.getStructure() && V.getStructure().name) || 'structure';

  // ---------------------------------------------------------------- handbook templates in the structure menu
  const og = $('site-templates');
  if (og) og.innerHTML = B.templates.map((t) => `<option value="site:${esc(t.id)}">${esc(t.label)}</option>`).join('');

  // ---------------------------------------------------------------- incoming hand-off from a site tool
  const isCrystal = () => {
    const r = document.getElementById('studio-root');
    return !r || r.dataset.mode !== 'molecule';
  };
  const expand = (magmom) => {
    const vals = [];
    magmom.trim().split(/\s+/).forEach((tok) => {
      const m = /^(\d+)\*(.+)$/.exec(tok);
      if (m) for (let i = 0; i < Number(m[1]); i++) vals.push(Number(m[2]));
      else vals.push(Number(tok));
    });
    return vals;
  };
  // MAGMOM in POSCAR order: N values (collinear) or 3N (non-collinear, applied as vectors).
  function applyMagmom(magmom) {
    if (!magmom) return false;
    const vals = expand(magmom);
    if (V.setMomentsByIndex(vals)) return true;
    return !!(V.setVectorsByIndex && V.setVectorsByIndex(vals));
  }
  const inc = B.takeIncoming();
  if (inc) {
    V.loadText(inc.poscar, 'POSCAR', inc.label);
    if (applyMagmom(inc.magmom)) V.log('MAGMOM from the hand-off applied to the atoms', 'accent');
    V.log(`Opened "${inc.label}" from the site (${inc.from})`, 'accent');
  }

  // ---------------------------------------------------------------- the site's current structure (D-127)
  // The crystal open here is kept in this browser (localStorage), so leaving for another tool and coming back
  // finds it again, and the other tools start from it. Molecule mode keeps its own molecule.
  const ago = (t) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
  };
  /** Load the current structure into the viewer; false when there is none. */
  function restoreCurrent() {
    const c = B.loadCurrent && B.loadCurrent();
    if (!c) return false;
    try {
      V.loadFresh(c.poscar, 'POSCAR', c.label);
    } catch (e) {
      return false;
    }
    applyMagmom(c.magmom);
    V.log(`Restored "${c.label}" (your current structure, saved ${ago(c.savedAt)})`, 'accent');
    return true;
  }
  window.StudioRestoreCurrent = restoreCurrent;
  const restored = !inc && isCrystal() && restoreCurrent();
  // The untouched start-up sample is not the reader's structure: it is not saved over a real one.
  const sig = () => `${V.getPOSCAR()}\n${V.getMAGMOM()}`;
  const bootSig = !inc && !restored ? sig() : null;
  const magmomNow = () => (V.hasMagnetism() ? V.getMAGMOM().replace(/^\s*MAGMOM\s*=\s*/i, '') : undefined);
  let saveTimer = null;
  let dirty = false;
  function saveNow() {
    clearTimeout(saveTimer);
    if (!dirty || !isCrystal() || !B.saveCurrent) return;
    dirty = false;
    if (bootSig !== null && sig() === bootSig) return;
    B.saveCurrent(V.getPOSCAR(), name(), magmomNow());
  }
  V.onChange(() => {
    if (!isCrystal()) return;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  });
  // Leaving the page (a link, another tool) must not lose the last edit still waiting for the timer.
  window.addEventListener('pagehide', () => { dirty = true; saveNow(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { dirty = true; saveNow(); } });

  // ---------------------------------------------------------------- magnetic orderings in the Magnetic tab (D-127)
  // FM, A, C, G and rock-salt II are built with the site's ordering code (SiteBridge.ordering), so the cell,
  // the signs and MAGMOM are the ones the Magnetic tool and its golden tests give. The cell an ordering was
  // built from is kept as its parent: the next ordering starts from the parent, not from the supercell.
  const ordEls = $('mag-order-els');
  const ordStatus = $('mag-order-status');
  const ordParentBtn = $('mag-order-parent');
  let parent = null; // { poscar, name, vals } the cell the last ordering was built from
  let lastOrdered = null; // getPOSCAR() of the ordered cell, to know it is still on screen
  const typed = {}; // element -> typed magnitude text
  const off = new Set(); // elements unticked by the reader
  const on = new Set(); // non-default elements ticked by the reader
  let elKey = '';
  const baseCell = () => {
    const p = V.getPOSCAR();
    if (parent && p === lastOrdered) return parent;
    return null;
  };
  const basePoscar = () => (baseCell() || { poscar: V.getPOSCAR() }).poscar;
  function existingMag(el) {
    const s = V.getStructure();
    let m = 0;
    s.atoms.forEach((a) => { if (a.el === el) m = Math.max(m, Math.hypot(a.mag[0], a.mag[1], a.mag[2])); });
    return m > 1e-3 ? String(Number(m.toFixed(3))) : '';
  }
  // Rare earths and actinides: ordered only when ticked by the reader if the cell also has a d-block element, since
  // most RMO3 studies start from the B-site ordering; tick them to give them their own ordering (D-128).
  const F_BLOCK = new Set('La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'.split(' '));
  const kinds = {}; // element -> ordering kind chosen in its row
  const KIND_LABEL = { FM: 'FM', A: 'A', C: 'C', G: 'G', RS2: 'RS-II' };
  function defaultTicked(el, cand) {
    if (!cand.includes(el)) return false;
    const hasD = cand.some((x) => !F_BLOCK.has(x));
    return !(hasD && F_BLOCK.has(el));
  }
  function renderOrderEls(force) {
    if (!ordEls) return;
    const p = basePoscar();
    const species = [...new Set(V.getStructure().atoms.map((a) => a.el))];
    const cand = B.magneticCandidates(p);
    const key = species.join(' ') + '|' + cand.join(' ');
    if (!force && key === elKey) return;
    elKey = key;
    ordEls.innerHTML = species.map((el) => {
      const ticked = (defaultTicked(el, cand) && !off.has(el)) || on.has(el);
      const v = typed[el] !== undefined ? typed[el] : existingMag(el);
      const k = kinds[el] || 'FM';
      const opts = Object.keys(KIND_LABEL).map((x) => `<option value="${x}" ${x === k ? 'selected' : ''}>${KIND_LABEL[x]}</option>`).join('');
      return `<div class="grid grid-cols-[1fr_4.5rem_4rem] gap-1 items-center text-[10.5px]">
        <label class="flex items-center gap-1 text-sub"><input type="checkbox" data-mag-el="${esc(el)}" ${ticked ? 'checked' : ''} /> ${esc(el)}</label>
        <select class="v-input text-[10.5px] py-0" data-mag-kind="${esc(el)}" aria-label="Ordering of the ${esc(el)} sublattice" ${ticked ? '' : 'disabled'}>${opts}</select>
        <input type="number" step="0.1" class="v-input text-center font-mono-code" data-mag-val="${esc(el)}" value="${esc(v)}" placeholder="μB" aria-label="Starting moment of ${esc(el)} in Bohr magnetons" ${ticked ? '' : 'disabled'} />
      </div>`;
    }).join('');
    ordEls.querySelectorAll('[data-mag-el]').forEach((c) => {
      c.onchange = () => {
        const el = c.dataset.magEl;
        const isDef = defaultTicked(el, B.magneticCandidates(basePoscar()));
        if (c.checked) { off.delete(el); if (!isDef) on.add(el); } else { on.delete(el); if (isDef) off.add(el); }
        ordEls.querySelectorAll(`[data-mag-val="${CSS.escape(el)}"], [data-mag-kind="${CSS.escape(el)}"]`).forEach((x) => { x.disabled = !c.checked; });
      };
    });
    ordEls.querySelectorAll('[data-mag-val]').forEach((i) => {
      i.oninput = () => { typed[i.dataset.magVal] = i.value; };
    });
    ordEls.querySelectorAll('[data-mag-kind]').forEach((sel) => {
      sel.onchange = () => { kinds[sel.dataset.magKind] = sel.value; };
    });
  }
  function orderElements() {
    return [...ordEls.querySelectorAll('[data-mag-el]')].filter((c) => c.checked).map((c) => c.dataset.magEl);
  }
  function setOrdNotes(notes) {
    const d = $('mag-order-notes');
    if (!d) return;
    const ul = d.querySelector('ul');
    ul.innerHTML = '';
    (notes || []).forEach((n) => { const li = document.createElement('li'); li.textContent = n; ul.appendChild(li); });
    d.hidden = !(notes && notes.length);
  }
  function setOrdStatus(text, isError) {
    if (isError || !text) setOrdNotes([]);
    if (!ordStatus) return;
    ordStatus.textContent = text;
    ordStatus.classList.toggle('text-red-500', !!isError);
  }
  function syncParentBtn() {
    if (!ordParentBtn) return;
    const b = baseCell();
    ordParentBtn.hidden = !b;
    ordParentBtn.style.display = b ? '' : 'none'; // .v-btn sets display, which beats [hidden]
    if (b) ordParentBtn.textContent = `Back to the parent cell (${b.natoms} atoms)`;
  }
  function buildOrder(kind) {
    const base = baseCell() || (() => {
      const s = V.getStructure();
      const order = V.poscarToAtomIndex(s.atoms.map((_, i) => i));
      return { poscar: V.getPOSCAR(), name: name(), natoms: s.atoms.length, mode: V.getMagMode(), mags: order.map((i) => s.atoms[i].mag.slice()) };
    })();
    const els = orderElements();
    if (!els.length) { setOrdStatus('Tick at least one magnetic element.', true); return; }
    if (kind) els.forEach((el) => {
      kinds[el] = kind;
      const sel = ordEls.querySelector(`[data-mag-kind="${CSS.escape(el)}"]`);
      if (sel) sel.value = kind;
    });
    const axisSel = $('mag-order-axis').value;
    const axis = axisSel === 'auto' ? 'auto' : Number(axisSel);
    const subs = [];
    for (const el of els) {
      const inp = ordEls.querySelector(`[data-mag-val="${CSS.escape(el)}"]`);
      const v = inp ? Number(inp.value) : NaN;
      if (!inp || inp.value.trim() === '' || !Number.isFinite(v) || v === 0) {
        setOrdStatus(`Enter a starting magnitude for ${el} (in Bohr magnetons), or untick it. "Fill Materials Project starting moments" gives a labelled default.`, true);
        if (inp) inp.focus();
        return;
      }
      subs.push({ element: el, kind: kinds[el] || 'FM', axis, moment: v });
    }
    const r = B.orderingPerElement(base.poscar, { sublattices: subs, cell: $('mag-order-cell').value });
    if (!r.ok) { setOrdStatus(r.error, true); return; }
    V.applyPOSCAR(r.poscar, `${r.label}: built from the ${base.natoms}-atom parent cell`);
    V.setMomentsByIndex(r.values);
    const tagOf = (k) => ({ FM: 'FM', A: 'AFM-A', C: 'AFM-C', G: 'AFM-G', RS2: 'AFM-II' })[k] || k;
    if (V.setMagTag) V.setMagTag(subs.every((x) => x.kind === subs[0].kind) ? tagOf(subs[0].kind) : subs.map((x) => `${x.element}-${tagOf(x.kind)}`).join('_'));
    if (V.showArrows) V.showArrows(true);
    if (V.fit) V.fit();
    parent = base;
    lastOrdered = V.getPOSCAR();
    const cells = r.det === 1 ? 'the same cell' : `${r.det} copies of the parent cell`;
    setOrdStatus(`${r.label}: ${r.values.length} atoms (${cells}), ${r.up} up and ${r.down} down. MAGMOM below is in POSCAR order.`);
    setOrdNotes(r.notes);
    const same = subs.every((x) => x.kind === subs[0].kind) ? subs[0].kind : null;
    document.querySelectorAll('[data-order]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === same)));
    syncParentBtn();
    V.toast(`${r.label} built`);
  }
  if (ordEls) {
    document.querySelectorAll('[data-order]').forEach((b) => {
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => buildOrder(b.dataset.order);
    });
    const buildBtn = $('mag-order-build');
    if (buildBtn) buildBtn.onclick = () => buildOrder(null);
    const mp = $('mag-order-mp');
    if (mp) mp.onclick = () => {
      const els = orderElements();
      if (!els.length) { setOrdStatus('Tick a magnetic element first.', true); return; }
      const vals = B.mpMagmom(els);
      els.forEach((el) => { typed[el] = String(vals[el]); });
      renderOrderEls(true);
      setOrdStatus('Materials Project starting moments filled (S-034). They only seed the run: check the final moments in OUTCAR, and change them if your system needs another spin state.');
    };
    if (ordParentBtn) ordParentBtn.onclick = () => {
      const b = baseCell();
      if (!b) return;
      V.applyPOSCAR(b.poscar, 'Back to the parent cell');
      if (V.fit) V.fit();
      if (b.mode === 'noncollinear') V.setVectorsByIndex(b.mags.flat()); else V.setMomentsByIndex(b.mags.map((m) => m[2]));
      parent = null; lastOrdered = null;
      document.querySelectorAll('[data-order]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setOrdStatus('');
      syncParentBtn();
    };
    renderOrderEls(true);
    syncParentBtn();
    V.onChange(() => { renderOrderEls(false); syncParentBtn(); });
  }

  // ---------------------------------------------------------------- drop files or a folder on the 3D viewer (D-127)
  // As in VESTA: drop a POSCAR, CONTCAR, CIF or XYZ (or a folder of them) on the viewer to open it. A folder
  // with several structures shows a list to pick from; POTCAR files go to the POTCAR library (step 2).
  // Files are read in this browser and never uploaded.
  const vp = $('viewport-wrap');
  const STRUCT_RE = /(^(POSCAR|CONTCAR)([._-].*)?$)|(\.(vasp|poscar|contcar|cif|xyz|vesta)$)/i;
  const POT_RE = /^POTCAR([._-].*)?$/i;
  const MAX_DROP = 2000; // files read from one folder drop
  function readEntry(entry, path, out) {
    return new Promise((resolve) => {
      if (out.length >= MAX_DROP) { resolve(); return; }
      if (entry.isFile) {
        entry.file((f) => { out.push({ file: f, path: path + f.name }); resolve(); }, () => resolve());
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const all = [];
        const more = () => reader.readEntries(async (batch) => {
          if (!batch.length) {
            for (const e of all) await readEntry(e, `${path}${entry.name}/`, out);
            resolve();
          } else { all.push(...batch); more(); }
        }, () => resolve());
        more();
      } else resolve();
    });
  }
  async function droppedFiles(dt) {
    const out = [];
    const items = dt.items ? [...dt.items] : [];
    const entries = items.map((it) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (entries.length) {
      for (const e of entries) await readEntry(e, '', out);
      return out;
    }
    return [...(dt.files || [])].map((f) => ({ file: f, path: f.name }));
  }
  // Prefer the relaxed CONTCAR, then POSCAR, then the rest, shallow paths first.
  const rank = (p) => {
    const base = p.split('/').pop();
    return (/^CONTCAR/i.test(base) ? 0 : /^POSCAR/i.test(base) ? 1 : 2) * 100 + p.split('/').length;
  };
  async function openDropped(item) {
    try {
      const text = await item.file.text();
      const label = item.path.replace(/\.(cif|vasp|xyz|poscar|contcar|vesta)$/i, '');
      V.loadText(text, item.file.name, label);
      if (window.StudioKit && window.StudioKit.S && window.StudioKit.S.stage !== 'structure' && window.StudioKit.go) window.StudioKit.go('structure');
    } catch (e) {
      V.toast(`Could not read ${item.path}: ${e.message}`);
    }
  }
  let picker = null;
  function closePicker() { if (picker) { picker.remove(); picker = null; } }
  function showPicker(list) {
    closePicker();
    picker = document.createElement('div');
    picker.className = 'drop-picker';
    picker.setAttribute('role', 'dialog');
    picker.setAttribute('aria-label', 'Choose a structure to open');
    picker.innerHTML = `<div class="drop-picker-head"><b>${list.length} structures found</b><button type="button" class="v-btn py-0.5 px-2 text-[10.5px]" data-close>Close</button></div>
      <div class="drop-picker-list">${list.map((it, i) => `<button type="button" class="drop-picker-row font-mono-code" data-i="${i}">${esc(it.path)}</button>`).join('')}</div>`;
    vp.appendChild(picker);
    picker.querySelector('[data-close]').onclick = closePicker;
    picker.querySelectorAll('[data-i]').forEach((b) => {
      b.onclick = () => {
        picker.querySelectorAll('[data-i]').forEach((x) => x.removeAttribute('aria-current'));
        b.setAttribute('aria-current', 'true');
        openDropped(list[Number(b.dataset.i)]);
      };
    });
    picker.onkeydown = (e) => { if (e.key === 'Escape') { closePicker(); vp.focus(); } };
    const first = picker.querySelector('[data-i]');
    if (first) first.focus();
  }
  async function handleDrop(dt) {
    const files = await droppedFiles(dt);
    if (!files.length) return;
    // A CHGCAR, ELFCAR, LOCPOT and the like opens in the Volume tab (volume.ts, D-144).
    const SV = window.SiteVolume;
    if (files.length === 1 && SV && SV.claims(files[0].path.split('/').pop())) { SV.open(files[0].file); return; }
    const structs = files.filter((f) => STRUCT_RE.test(f.path.split('/').pop())).sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path));
    const pots = files.filter((f) => POT_RE.test(f.path.split('/').pop()));
    const notes = [];
    if (pots.length && T.importPotcarFiles) {
      const fs = pots.map((p) => { try { Object.defineProperty(p.file, 'webkitRelativePath', { value: p.path }); } catch (e) { /* read-only in some browsers */ } return p.file; });
      T.importPotcarFiles(fs).catch((e) => V.toast(`Could not read the POTCAR files: ${e.message}`));
      notes.push(`${pots.length} POTCAR file${pots.length === 1 ? '' : 's'} sent to the POTCAR library`);
    }
    if (structs.length === 1 || (structs.length && files.length === 1)) await openDropped(structs[0]);
    else if (structs.length > 1) { await openDropped(structs[0]); showPicker(structs); }
    else if (files.length === 1 && !pots.length) {
      // A file with another name (for example a renamed POSCAR): try it as a structure.
      await openDropped(files[0]);
    }
    const others = files.length - structs.length - pots.length;
    if (structs.length > 1) notes.push(`opened ${structs[0].path}; pick another from the list`);
    if (others > 0 && files.length > 1) notes.push(`${others} other file${others === 1 ? '' : 's'} ignored (outputs open in step 5, Analyze, or in Calculation review)`);
    if (!structs.length && !pots.length && files.length > 1) V.toast('No POSCAR, CONTCAR, CIF, XYZ or POTCAR file in what was dropped.');
    if (notes.length) V.log(`Dropped ${files.length} file${files.length === 1 ? '' : 's'}: ${notes.join('; ')}.`, 'accent');
  }
  // A file dropped elsewhere in the workspace would make the browser open it and leave the page.
  const root = document.getElementById('studio-root');
  if (root) {
    root.addEventListener('dragover', (e) => { if (vp && vp.contains(e.target)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; });
    root.addEventListener('drop', (e) => { if (vp && vp.contains(e.target)) return; e.preventDefault(); });
  }
  if (vp) {
    let depth = 0;
    const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
    vp.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; vp.classList.add('drop-active'); });
    vp.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    vp.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) vp.classList.remove('drop-active'); });
    vp.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      vp.classList.remove('drop-active');
      handleDrop(e.dataTransfer).catch((err) => V.toast(`Could not open what was dropped: ${err.message}`));
    });
  }

  // ---------------------------------------------------------------- structure checks B001 to B012
  let issues = [];
  let lastPoscar = '';
  function runChecks() {
    const p = V.getPOSCAR();
    if (p === lastPoscar) return;
    lastPoscar = p;
    try { issues = B.check(p); } catch (e) { issues = []; }
    const err = issues.filter((i) => i.severity === 'error').length;
    const warn = issues.filter((i) => i.severity === 'warning').length;
    const c = $('site-checks-count');
    if (c) {
      c.textContent = String(err + warn);
      const btn = $('btn-site-checks');
      btn.classList.toggle('checks-err', err > 0);
      btn.classList.toggle('checks-warn', err === 0 && warn > 0);
      btn.setAttribute('aria-label', `Structure checks: ${err} error${err === 1 ? '' : 's'}, ${warn} warning${warn === 1 ? '' : 's'}`);
    }
    const sum = $('checks-summary');
    if (sum) sum.textContent = issues.length ? `${err} error, ${warn} warning, ${issues.length - err - warn} info` : 'all clear';
    const list = $('checks-list');
    if (!list) return;
    if (!issues.length) { list.innerHTML = '<li class="check-ok">No problems found by B001 to B012.</li>'; return; }
    list.innerHTML = issues.map((i, k) => `
      <li class="check-item sev-${i.severity}">
        <div class="check-head"><b class="font-mono-code">${esc(i.code)}</b> <span>${esc(i.title)}</span>
          ${i.heuristic ? '<span class="heur-badge">Heuristic</span>' : ''}</div>
        <p>${esc(i.why)}</p>
        <div class="check-actions">
          ${i.atoms.length ? `<button type="button" class="v-btn py-0.5 px-2 text-[10.5px]" data-show="${k}">Show atoms</button>` : ''}
          ${i.fixes.map((f, j) => `<button type="button" class="v-btn py-0.5 px-2 text-[10.5px]" data-fix="${k}:${j}">${esc(f)}</button>`).join('')}
          <span class="check-src">Source ${esc(i.sources.join(', '))}</span>
        </div>
      </li>`).join('');
    list.querySelectorAll('[data-fix]').forEach((b) => {
      b.onclick = () => {
        const [k, j] = b.dataset.fix.split(':').map(Number);
        const out = B.applyFix(V.getPOSCAR(), k, j);
        if (out) { V.applyPOSCAR(out, `Applied fix: ${b.textContent}`); V.toast(b.textContent); }
      };
    });
    list.querySelectorAll('[data-show]').forEach((b) => {
      b.onclick = () => V.selectAtoms(V.poscarToAtomIndex(issues[Number(b.dataset.show)].atoms));
    });
  }
  V.onChange(runChecks);
  setTimeout(runChecks, 50);
  const chk = $('btn-site-checks');
  if (chk) chk.onclick = () => {
    const rw = $('right-workbench');
    if (rw && rw.classList.contains('hidden')) $('btn-toggle-right').click();
    V.openRightTab('checks');
  };

  // ---------------------------------------------------------------- clean-up operations (site ops.ts)
  const opStatus = $('ops-status');
  [['op-wrap', 'wrap'], ['op-merge', 'merge'], ['op-relax', 'relax']].forEach(([id, op]) => {
    const b = $(id);
    if (!b) return;
    b.onclick = () => {
      try {
        const r = B.op(op, V.getPOSCAR());
        if (r.changed) V.applyPOSCAR(r.poscar, r.description);
        if (opStatus) opStatus.textContent = [r.description, ...r.notes].join(' ');
        V.toast(r.changed ? r.description : 'Nothing to change');
      } catch (e) { if (opStatus) opStatus.textContent = `Could not run: ${e.message}`; }
    };
  });

  // ---------------------------------------------------------------- periodic table picker
  const grid = $('pt-grid');
  if (grid) {
    grid.innerHTML = B.elements.map((e) => `<button type="button" class="pt-cell" style="grid-row:${e.row};grid-column:${e.col}" data-el="${e.symbol}" title="${esc(e.name)} (Z = ${e.Z})" aria-label="${e.symbol}, ${esc(e.name)}">${e.symbol}</button>`).join('');
    grid.onclick = (ev) => {
      const b = ev.target.closest('[data-el]');
      if (!b) return;
      const el = b.dataset.el;
      grid.querySelectorAll('.pt-cell').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      $('pt-picked').textContent = el;
      ['add-el', 'edit-el-input'].forEach((id) => { const i = $(id); if (i) i.value = el; });
      V.toast(`${el} picked: use Atoms > Add or Edit`);
    };
  }

  // ---------------------------------------------------------------- export gate (errors need a reason)
  window.StudioExportGate = (poscar, download) => {
    const g = B.gate(poscar);
    if (g.allowed) { download(poscar); return; }
    const dlg = $('gate-modal');
    $('gate-list').innerHTML = g.blocking.map((b) => `<li>${esc(b)}</li>`).join('');
    $('gate-reason').value = '';
    dlg.classList.remove('hidden'); dlg.classList.add('flex');
    $('gate-reason').focus();
    $('gate-ok').onclick = () => {
      const r = B.gate(poscar, $('gate-reason').value);
      if (!r.allowed) { $('gate-reason').focus(); return; }
      dlg.classList.add('hidden'); dlg.classList.remove('flex');
      download(r.poscar);
    };
  };
  const gateClose = () => { const d = $('gate-modal'); d.classList.add('hidden'); d.classList.remove('flex'); };
  document.querySelectorAll('[data-close="gate-modal"]').forEach((b) => { b.onclick = gateClose; });

  // ---------------------------------------------------------------- send to a site tool
  const menu = $('send-site-menu');
  const sendBtn = $('btn-send-site');
  function closeMenu() { menu.classList.add('hidden'); sendBtn.setAttribute('aria-expanded', 'false'); }
  if (menu && sendBtn) {
    const items = B.tools.map((t) => `<button type="button" role="menuitem" class="send-item" data-tool="${t.id}"><b>${esc(t.label)}</b><span>${esc(t.why)}</span></button>`);
    menu.innerHTML = items.join('');
    sendBtn.onclick = (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      sendBtn.setAttribute('aria-expanded', String(open));
      if (open) { const f = menu.querySelector('[role="menuitem"]'); if (f) f.focus(); }
    };
    menu.onclick = (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      T.sendSite(b.dataset.tool);
    };
    menu.onkeydown = (e) => {
      const its = [...menu.querySelectorAll('[role="menuitem"]')];
      const i = its.indexOf(document.activeElement);
      if (e.key === 'Escape') { closeMenu(); sendBtn.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
    };
    document.addEventListener('click', (e) => { if (!menu.contains(e.target) && e.target !== sendBtn) closeMenu(); });
  }
  // ---------------------------------------------------------------- workflow steps link to the verified site tools
  const card = (title, html) => `<div class="sp-card site-card"><div class="sp-card-title">${esc(title)}</div>${html}</div>`;
  const link = (url, label, why) => `<a class="site-link" href="${url}"><b>${esc(label)}</b><span>${esc(why)}</span></a>`;
  const toolBtn = (id, label, why) => `<button type="button" class="site-link" data-send="${id}"><b>${esc(label)}</b><span>${esc(why)}</span></button>`;
  function bindSend(root) {
    root.querySelectorAll('[data-send]').forEach((b) => {
      b.onclick = () => T.sendSite(b.dataset.send);
    });
  }
  // The Magnetic tab hands the structure to the site's Magnetic tool, which owns FM / AFM orderings (D-108).
  // The Symmetry tab hands the structure to the k-path tool, which owns band paths (D-108).
  [['btn-mag-to-tool', 'magnetic'], ['btn-send-kpath', 'kpath']].forEach(([id, tool]) => {
    const b = $(id);
    if (!b) return;
    b.onclick = () => T.sendSite(tool);
  });
  function wrap(stage, extra) {
    const orig = T.stageRenderers[stage];
    if (!orig) return;
    T.stageRenderers[stage] = (body) => {
      orig(body);
      const div = document.createElement('div');
      div.innerHTML = extra();
      body.appendChild(div);
      bindSend(div);
      if (stage === 'kconv') bindKconv(div);
    };
  }
  const tool = (id) => B.tools.find((t) => t.id === id);

  wrap('inputs', () => card('Other next steps', `<p class="sp-note">The Input Builder is where the input files are made. These tools take the same structure, with its spins and POTCAR choices, for the jobs they own.</p><div class="site-links">${toolBtn('kpath', 'Band path for a band structure', tool('kpath').why)}${toolBtn('magnetic', 'FM and AFM orderings', tool('magnetic').why)}${toolBtn('planner', 'Plan the study and its cost', tool('planner').why)}</div><p class="sp-note">After the run: read the outputs here in step 5, or with the checked site tools: ${B.analyzers.map((x) => `<a href="${x.url}">${esc(x.label)}</a>`).join(', ')}, and the <a href="/errors/">Error finder</a> for a failed run.</p>`));
  wrap('kconv', () => card('Plot the series on the site', `<p class="sp-note">After the run, load kpoint_convergence.csv above, then send the rows to the convergence plotter for the energy and pressure plots with a threshold you choose.</p><div class="site-links"><button type="button" class="site-link" id="kc-send-plot"><b>Send results to the convergence plotter</b><span>Needs the CSV loaded above.</span></button>${link('/tools/convergence/', 'Open the convergence plotter', 'Drop OSZICAR or OUTCAR files from any series.')}</div><p id="kc-send-st" class="sp-note" role="status"></p>`));
  function bindKconv(root) {
    const b = root.querySelector('#kc-send-plot');
    if (!b) return;
    b.onclick = () => {
      const st = root.querySelector('#kc-send-st');
      const f = T.kconvCsv && T.kconvCsv();
      if (!f) { st.textContent = 'Load kpoint_convergence.csv first (Results card above).'; return; }
      let rows;
      try { rows = T.kconvParse(f.text); } catch (e) { st.textContent = e.message; return; }
      const nat = V.getStructure().atoms.length;
      const csv = ['label,energy,natoms,pressure', ...rows.filter((r) => Number.isFinite(r.E_per_atom_eV)).map((r) => {
        const m = String(r.mesh).replace(/[^0-9x]/gi, 'x').replace(/x+/g, 'x');
        return `kpt_${m},${(r.E_per_atom_eV * nat).toFixed(8)},${nat},${Number.isFinite(r.pressure_kB) ? r.pressure_kB : ''}`;
      })].join('\n');
      if (!B.sendSeries(csv, `k-point series of ${name()}`)) st.textContent = 'Browser storage is unavailable.';
    };
  }
  wrap('analyze', () => card('Verified analysis on the site', `<p class="sp-note">These analyzers are quick looks, not yet checked against golden references (marked Heuristic). The tools below read the same files with parsers tested against pymatgen or numpy.</p><div class="site-links">${B.analyzers.map((a) => link(a.url, a.label, a.why)).join('')}</div>`));

  // Label Studio's own analyzers honestly.
  const origAnalyze = T.stageRenderers.analyze;
  if (origAnalyze) {
    T.stageRenderers.analyze = (body) => {
      origAnalyze(body);
      const head = body.querySelector('.sp-card-title');
      if (head && !head.querySelector('.heur-badge')) head.insertAdjacentHTML('beforeend', ' <span class="heur-badge">Heuristic</span>');
    };
  }
  window.dispatchEvent(new Event('studio-site-linked'));

  // ---------------------------------------------------------------- the step pane is a labelled region
  // The page (BaseLayout) has the one main landmark; the step pane and the 3D viewer are regions inside it.
  const pane = $('stage-pane');
  if (pane) {
    pane.setAttribute('role', 'region');
    pane.setAttribute('aria-label', 'Workflow step');
  }

  // ---------------------------------------------------------------- accessible names for form controls
  // Many Studio controls sit under a visible caption that is not a <label>. Give each unnamed control the
  // caption a sighted user reads (its title, placeholder, or the caption text just before it in its group).
  const captionFor = (el) => {
    const t = el.getAttribute('title') || el.getAttribute('placeholder');
    if (t) return t;
    for (let node = el, depth = 0; node && depth < 3; node = node.parentElement, depth++) {
      for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.matches('input,select,textarea,button')) continue;
        const txt = (prev.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt && txt.length <= 60 && !prev.querySelector('input,select,textarea')) return txt;
      }
    }
    return '';
  };
  const nameControls = (root) => {
    root.querySelectorAll('input:not([type=hidden]),select,textarea').forEach((el) => {
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.labels && el.labels.length)) return;
      const c = captionFor(el);
      if (c) el.setAttribute('aria-label', c);
    });
  };
  // ---------------------------------------------------------------- features by reading level (D-141)
  // A tab hidden at the chosen level is never left open: the first visible tab of its strip opens instead.
  const keepVisibleTabs = () => {
    ['[data-left-tab]', '[data-right-tab]'].forEach((sel) => {
      const tabs = [...document.querySelectorAll(sel)];
      const active = tabs.find((b) => b.classList.contains('active'));
      // only tabs hidden by the reading level; tabs hidden by crystal or molecule mode are handled by the mode code
      if (active && active.hasAttribute('data-level-min') && active.offsetParent === null) {
        const first = tabs.find((b) => b.offsetParent !== null);
        if (first) first.click();
      }
    });
  };
  new MutationObserver(keepVisibleTabs).observe(document.documentElement, { attributes: true, attributeFilter: ['data-level'] });
  keepVisibleTabs();

  // ---------------------------------------------------------------- resizable side panels (D-139)
  // Drag a divider, or focus it and use the arrow keys (Shift for larger steps, Home for the default width). The
  // widths are kept in localStorage (dft:builder-panels, envelope { v: 1, data }).
  (() => {
    const LIM = { left: [180, 520, 248], right: [280, 620, 328] };
    const KEY = 'dft:builder-panels';
    const panelOf = (side) => $(side === 'left' ? 'left-sidebar' : 'right-workbench');
    let saved = {};
    try {
      const e = JSON.parse(localStorage.getItem(KEY));
      if (e && e.v === 1 && e.data && typeof e.data === 'object') saved = e.data;
    } catch { /* storage unavailable */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, data: saved })); } catch { /* ignore */ } };
    const setW = (side, w, persist) => {
      const [lo, hi] = LIM[side];
      const v = Math.round(Math.min(hi, Math.max(lo, w)));
      const p = panelOf(side);
      if (!p) return;
      p.style.width = `${v}px`;
      const r = document.querySelector(`.panel-resizer[data-resize="${side}"]`);
      if (r) { r.setAttribute('aria-valuenow', String(v)); r.setAttribute('aria-valuemin', String(lo)); r.setAttribute('aria-valuemax', String(hi)); }
      if (persist) { saved[side] = v; save(); }
    };
    document.querySelectorAll('.panel-resizer[data-resize]').forEach((r) => {
      const side = r.dataset.resize;
      const p = panelOf(side);
      if (!p) return;
      setW(side, Number(saved[side]) || p.getBoundingClientRect().width || LIM[side][2], false);
      r.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        ev.preventDefault();
        r.setPointerCapture(ev.pointerId);
        const x0 = ev.clientX;
        const w0 = p.getBoundingClientRect().width;
        const root = $('studio-root');
        r.classList.add('is-dragging');
        if (root) root.classList.add('is-resizing');
        const move = (e) => setW(side, w0 + (side === 'left' ? 1 : -1) * (e.clientX - x0), false);
        const up = (e) => {
          r.releasePointerCapture(e.pointerId);
          r.removeEventListener('pointermove', move);
          r.removeEventListener('pointerup', up);
          r.removeEventListener('pointercancel', up);
          r.classList.remove('is-dragging');
          if (root) root.classList.remove('is-resizing');
          setW(side, p.getBoundingClientRect().width, true);
        };
        r.addEventListener('pointermove', move);
        r.addEventListener('pointerup', up);
        r.addEventListener('pointercancel', up);
      });
      r.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 48 : 16;
        const w = p.getBoundingClientRect().width;
        const grow = side === 'left' ? 1 : -1;
        if (e.key === 'ArrowRight') setW(side, w + grow * step, true);
        else if (e.key === 'ArrowLeft') setW(side, w - grow * step, true);
        else if (e.key === 'Home') setW(side, LIM[side][2], true);
        else return;
        e.preventDefault();
      });
      r.addEventListener('dblclick', () => setW(side, LIM[side][2], true));
    });
  })();

  nameControls(document);
  let namePending = false;
  new MutationObserver(() => {
    if (namePending) return;
    namePending = true;
    queueMicrotask(() => { namePending = false; nameControls(document); });
  }).observe(document.body, { childList: true, subtree: true });
})();

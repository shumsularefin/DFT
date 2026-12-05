#!/usr/bin/env python
"""Golden data for the Material Builder's cell edits and structure readers (D-180).

Independent code path (never a copy of the TypeScript logic):
  * New cells from integer matrices: pymatgen's `Structure.make_supercell` (S-034), rows of the matrix are the new
    lattice vectors as combinations of the old ones (the POSCAR row convention, S-019).
  * Fractional <-> Cartesian: pymatgen's `Lattice.get_cartesian_coords` on hexagonal, monoclinic and triclinic cells.
  * Vacuum: the cell height normal to the other two vectors from numpy (volume / |a x b|), the input's Cartesian
    positions and pymatgen's distance matrix, which a vacuum edit must leave unchanged for pairs closer than 6 A.
  * Slabs: pymatgen's supercell for each Builder facet matrix (two layers), then, in numpy, the third vector replaced by
    the surface normal of length thickness + 15 A with the slab bottom 1.5 A above the origin. The straddling slab is
    pymatgen's own SlabGenerator (W. Sun, G. Ceder, Surf. Sci. 617, 53 (2013), S-064) output moved by half a cell.
  * Space groups: spglib (S-032) on a Pnma test cell, its 2x2x1 supercell, the same cell with 1e-4 A noise at two
    tolerances, and its Builder slab.
  * POSCAR reading: pymatgen's `Poscar.from_str` on POSCAR texts typed below (Cartesian with a scale, a negative
    scale read as a volume, selective dynamics with labels after the flags, a triclinic Direct cell).

Fixtures are the illustrative test cells of tests/reference/kpaths.json, not claims about real materials.

Output: tests/reference/builder_cell_reference.json
Run:    python scripts/reference/gen_builder_cell_reference.py
"""
import importlib.metadata
import json
import pathlib

import numpy as np
import spglib
from pymatgen.core import Lattice, Structure
from pymatgen.core.surface import SlabGenerator
from pymatgen.io.vasp import Poscar

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "reference" / "builder_cell_reference.json"
KPATHS = ROOT / "tests" / "reference" / "kpaths.json"

MATRICES = {
    "diag_2x2x1": [[2, 0, 0], [0, 2, 0], [0, 0, 1]],
    "sqrt2": [[1, 1, 0], [-1, 1, 0], [0, 0, 1]],
    "hex2ortho": [[1, 0, 0], [1, 2, 0], [0, 0, 1]],
    "skew_det2": [[1, 1, 0], [0, 1, 1], [1, 0, 1]],
    "shear_det2": [[2, 1, 0], [0, 1, 0], [0, 0, 1]],
}
TRANSFORM_FIXTURES = ["pnma_perovskite_like", "monoclinic_P21c_ZrO2_like", "triclinic_P1bar", "hcp_Mg", "v_hP1_P-3"]
# The Builder's facet matrices (public/dft-studio/js/vesta.js FACET_MATRICES), third row times 2 layers.
FACETS = {
    "001": [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    "010": [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    "100": [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    "110": [[0, 0, 1], [1, -1, 0], [1, 1, 0]],
    "111": [[1, -1, 0], [0, 1, -1], [1, 1, 1]],
}
SLAB_FIXTURES = ["pnma_perovskite_like", "monoclinic_P21c_ZrO2_like", "triclinic_P1bar", "hcp_Mg"]
LAYERS = 2
SLAB_VACUUM = 15.0
SLAB_BOTTOM = 1.5


def kpaths():
    return json.loads(KPATHS.read_text())["structures"]


def load(name):
    d = kpaths()[name]["input"]
    return Structure(Lattice(d["lattice_rows"]), d["atomic_numbers"], d["frac_coords"])


def dump(s):
    return {
        "lattice": s.lattice.matrix.tolist(),
        "species": [sp.symbol for sp in s.species],
        "cart": s.cart_coords.tolist(),
        "frac": s.frac_coords.tolist(),
    }


def height(m, axis):
    m = np.asarray(m)
    return float(abs(np.linalg.det(m)) / np.linalg.norm(np.cross(m[(axis + 1) % 3], m[(axis + 2) % 3])))


def transforms():
    out = []
    for name in TRANSFORM_FIXTURES:
        for key, M in MATRICES.items():
            s = load(name)
            sc = s.copy()
            sc.make_supercell(M)
            out.append({"fixture": name, "matrix_name": key, "matrix": M, "input": dump(s), "expected": dump(sc)})
    return out


def coordinates():
    rng = np.random.default_rng(20261205)
    out = []
    for name in ["hcp_Mg", "monoclinic_P21c_ZrO2_like", "triclinic_P1bar", "v_hP1_P-3"]:
        lat = load(name).lattice
        frac = rng.uniform(-1.5, 2.5, size=(12, 3))
        out.append({"fixture": name, "lattice": lat.matrix.tolist(), "frac": frac.tolist(),
                    "cart": lat.get_cartesian_coords(frac).tolist()})
    return out


def straddling_slab():
    s = load("fcc_Cu")
    gen = SlabGenerator(s, (1, 1, 1), min_slab_size=6.0, min_vacuum_size=10.0, center_slab=True)
    slab = gen.get_slabs()[0]
    st = Structure(slab.lattice, slab.species, slab.frac_coords)
    st.translate_sites(list(range(len(st))), [0, 0, 0.5], frac_coords=True, to_unit_cell=True)
    return st


def vacuum_cases():
    cases = []
    for name, s, axis, vac in [
        ("straddling_fcc111_slab", straddling_slab(), 2, 7.0),
        ("monoclinic_P21c_ZrO2_like", load("monoclinic_P21c_ZrO2_like"), 2, 10.0),
        ("triclinic_P1bar_axis_a", load("triclinic_P1bar"), 0, 8.0),
    ]:
        dm = s.distance_matrix
        cases.append({
            "name": name, "axis": axis, "vacuum": vac, "input": dump(s),
            "height_before": height(s.lattice.matrix, axis),
            "height_after": height(s.lattice.matrix, axis) + vac,
            "distance_matrix": dm.tolist(),
        })
    return cases


def builder_slab(name, facet):
    s = load(name)
    M = [list(r) for r in FACETS[facet]]
    M[2] = [x * LAYERS for x in M[2]]
    s.make_supercell(M)
    L = s.lattice.matrix
    n = np.cross(L[0], L[1])
    n /= np.linalg.norm(n)
    cart = s.cart_coords
    h = cart @ n
    t = float(h.max() - h.min())
    newL = np.array([L[0], L[1], n * (t + SLAB_VACUUM)])
    cart2 = cart + n * (SLAB_BOTTOM - h.min())
    lat = Lattice(newL)
    frac = lat.get_fractional_coords(cart2)
    frac[:, :2] -= np.floor(frac[:, :2])
    frac[:, :2][np.abs(frac[:, :2] - 1) < 1e-10] = 0
    out = Structure(lat, s.species, frac)
    return s, out, t


def slabs():
    res = []
    for name in SLAB_FIXTURES:
        for facet, M in FACETS.items():
            sup, slab, t = builder_slab(name, facet)
            res.append({"fixture": name, "facet": facet, "det": int(round(np.linalg.det(M))),
                        "input": dump(load(name)), "expected": dump(slab), "thickness": t,
                        "vacuum_normal": height(slab.lattice.matrix, 2) - t})
    return res


def spg(s, symprec):
    cell = (s.lattice.matrix, s.frac_coords, [sp.Z for sp in s.species])
    d = spglib.get_symmetry_dataset(cell, symprec=symprec)
    return int(d.number) if d is not None else None


def symmetry():
    base = load("pnma_perovskite_like")
    sup = base.copy()
    sup.make_supercell([[2, 0, 0], [0, 2, 0], [0, 0, 1]])
    rng = np.random.default_rng(7)
    noisy = Structure(base.lattice, base.species,
                      base.lattice.get_fractional_coords(base.cart_coords + rng.normal(0, 1e-4, size=(len(base), 3))))
    _, slab, _ = builder_slab("pnma_perovskite_like", "001")
    cases = []
    for name, s, prec in [("pnma", base, 1e-3), ("pnma_2x2x1", sup, 1e-3), ("pnma_noisy_loose", noisy, 1e-2),
                          ("pnma_noisy_tight", noisy, 1e-6), ("pnma_slab_001", slab, 1e-3)]:
        cases.append({"name": name, "symprec": prec, "structure": dump(s), "spglib_number": spg(s, prec)})
    return cases


POSCARS = {
    "cartesian_scaled": """scaled Cartesian hexagonal cell
1.5
 2.0 0.0 0.0
 -1.0 1.7320508075688772 0.0
 0.0 0.0 3.2
Mg
2
Cartesian
 0.0 1.1547005383792515 0.8
 1.0 0.5773502691896257 2.4
""",
    "negative_scale_volume": """negative scale is the cell volume
-120.0
 4.0 0.0 0.0
 0.5 3.8 0.0
 0.7 0.4 5.1
Zr O
1 2
Cartesian
 0.1 0.2 0.3
 1.9 1.2 2.0
 2.5 3.0 4.2
""",
    "selective_labels": """selective dynamics with labels
1.0
 5.33507122 0.0 0.0
 0.0 6.34205783 0.0
 0.0 0.0 7.17680555
Nd Cu O
1 1 2
Selective dynamics
direct
 0.9742063499999991 0.8991915500000001 0.75 F F T Nd3+
 0.5 0.0 0.5 T T T Cu3+
 0.10086249 0.5281695 0.75 F T F O2-
 0.21750911 0.84044461 0.04457261 T F T O2-
""",
    "triclinic_direct": """triclinic Direct
1.0
 4.1 0.0 0.0
 0.9 3.7 0.0
 -0.6 1.1 5.3
Si O
1 2
Direct
 0.0 0.0 0.0
 0.25 0.6 0.9
 0.999999999999 0.0000000001 0.5
""",
}


def poscars():
    out = []
    for key, text in POSCARS.items():
        p = Poscar.from_str(text)
        s = p.structure
        out.append({"name": key, "text": text, "lattice": s.lattice.matrix.tolist(), "frac": s.frac_coords.tolist(),
                    "species": [sp.symbol for sp in s.species],
                    "selective": p.selective_dynamics if p.selective_dynamics is None
                    else [[bool(x) for x in r] for r in p.selective_dynamics]})
    return out


def main():
    data = {
        "meta": {
            "generator": "scripts/reference/gen_builder_cell_reference.py",
            "versions": {k: importlib.metadata.version(k) for k in ["pymatgen", "spglib", "numpy"]},
            "slab": {"layers": LAYERS, "vacuum": SLAB_VACUUM, "bottom": SLAB_BOTTOM},
        },
        "transforms": transforms(),
        "coordinates": coordinates(),
        "vacuum": vacuum_cases(),
        "slabs": slabs(),
        "symmetry": symmetry(),
        "poscars": poscars(),
    }
    OUT.write_text(json.dumps(data, indent=1) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()

#!/usr/bin/env python
"""Powder X-ray diffraction data and golden patterns (D-140).

Independent code path (never a copy of the TypeScript logic): pymatgen's XRDCalculator (S-034, formalism of
De Graef and McHenry, Structure of Materials, ch. 11-12, S-180):
  f(s) = Z - 41.78214 s^2 sum_i a_i exp(-b_i s^2),  s = sin(theta)/lambda,
  F_hkl = sum_j f_j exp(2 pi i g.r_j),  I = |F|^2 (1 + cos^2 2theta) / (sin^2 theta cos theta),
peaks within 1e-5 degrees merged, intensities scaled to 100 at the strongest peak, peaks <= 1e-3 % dropped.

Outputs:
  src/data/xrd-scattering.json      the a_i, b_i table and the X-ray wavelengths, copied from pymatgen
  tests/reference/xrd_reference.json  patterns (two_theta, intensity, d) for test structures and radiations
Run: python scripts/reference/gen_xrd_reference.py
"""
import importlib.metadata
import json
import pathlib

from pymatgen.analysis.diffraction import xrd as X
from pymatgen.core import Lattice, Structure

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / "src" / "data" / "xrd-scattering.json"
OUT = ROOT / "tests" / "reference" / "xrd_reference.json"
KPATHS = json.loads((ROOT / "tests" / "reference" / "kpaths.json").read_text())["structures"]
VERSION = importlib.metadata.version("pymatgen")

DATA.write_text(
    json.dumps(
        {
            "source": f"pymatgen {VERSION}, pymatgen/analysis/diffraction/atomic_scattering_params.json and xrd.py WAVELENGTHS (S-034)",
            "params": X.ATOMIC_SCATTERING_PARAMS,
            "wavelengths": X.WAVELENGTHS,
        },
        indent=None,
        sort_keys=True,
    )
    + "\n"
)


def fixture(name):
    d = KPATHS[name]["input"]
    return Structure(Lattice(d["lattice_rows"]), d["atomic_numbers"], d["frac_coords"])


CASES = {
    "Si_diamond": Structure(Lattice.cubic(5.431), ["Si"] * 8, [
        [0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5],
        [0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75]]),
    "NaCl_rocksalt": Structure(Lattice.cubic(5.64), ["Na"] * 4 + ["Cl"] * 4, [
        [0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5],
        [0.5, 0, 0], [0, 0.5, 0], [0, 0, 0.5], [0.5, 0.5, 0.5]]),
    "Fe_bcc": Structure(Lattice.cubic(2.8665), ["Fe", "Fe"], [[0, 0, 0], [0.5, 0.5, 0.5]]),
    "SrTiO3_cubic": fixture("cubic_perovskite_SrTiO3"),
    "pnma_perovskite": fixture("pnma_perovskite_like"),
    "wurtzite_ZnO": Structure(Lattice.hexagonal(3.2495, 5.2069), ["Zn", "Zn", "O", "O"], [
        [1 / 3, 2 / 3, 0], [2 / 3, 1 / 3, 0.5], [1 / 3, 2 / 3, 0.3819], [2 / 3, 1 / 3, 0.8819]]),
    "triclinic_fixture": fixture(next(k for k in KPATHS if "tri" in k.lower() or "aP" in k)),
}

out = {"generator": "scripts/reference/gen_xrd_reference.py", "pymatgen": VERSION, "cases": {}}
for name, s in CASES.items():
    for rad in ["CuKa", "MoKa", "CuKa1"]:
        p = X.XRDCalculator(wavelength=rad).get_pattern(s, two_theta_range=(0, 90))
        out["cases"][f"{name}|{rad}"] = {
            "lattice": s.lattice.matrix.tolist(),
            "species": [site.specie.symbol for site in s],
            "frac": s.frac_coords.tolist(),
            "wavelength": X.WAVELENGTHS[rad],
            "two_theta": [float(x) for x in p.x],
            "intensity": [float(y) for y in p.y],
            "d": [float(d) for d in p.d_hkls],
            "hkls": [[list(h["hkl"]) for h in fam] for fam in p.hkls],
        }
OUT.write_text(json.dumps(out, indent=1) + "\n")
print("wrote", DATA, OUT, len(out["cases"]))

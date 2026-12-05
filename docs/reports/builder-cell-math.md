# Builder cell math audit (D-180)

Date: 2026-12-05. Branch: `claude/project-thread-jfbwwj`.

## The reported difference

The owner's 2x2x1 supercell of a Pnma cell (20 atoms) from VESTA and from the Builder are the same structure:

| Check | Result |
|---|---|
| Atom order and counts | identical (VESTA order: each atom, then its images) |
| Builder vs exact 2x2x1 (pymatgen) | 9e-15 Angstrom, lattice exact |
| VESTA vs exact 2x2x1 | 6.7e-6 Angstrom (6 decimals), lattice 5.3e-7 Angstrom |
| Space group (moyo, 1e-5 to 0.1 Angstrom; pymatgen 1e-3) | Pnma (62) for the cell and both supercells |

Differences in the text only: the Builder wrote the file name ("POSCAR") as the title instead of the file's comment
line (fixed), wrote -0.000000000 for 1e-16 values (fixed), and drops the oxidation labels after the coordinates
(kept: VASP ignores them). The owner's file is not committed; the repository is public.

## Audit results

| Check | Before | After |
|---|---|---|
| Supercell, integer matrices (25 cases, 5 cells incl. triclinic, monoclinic, hexagonal) | correct | exact vs pymatgen (< 1e-9 Angstrom) |
| Matrix with fractions (fcc to primitive) | correct count, no check | count checked against N x det(P), warning otherwise |
| Negative det(P) | accepted, left-handed cell | refused with a message |
| Facet matrices (010), (110) | det -1 and -2 (left-handed) | right-handed |
| Add vacuum, slab across the cell face | torn apart (2.4 Angstrom pair to 12.4) | vacuum in the slab's own gap, all distances < 6 Angstrom unchanged (< 1e-9) |
| Add vacuum, tilted axis | 9.55 Angstrom normal for 10 asked | exactly the asked thickness normal to the plane |
| Center along c, slab across the face | not moved | centred as one piece |
| Slab vacuum (20 cells x facets) | 13.1 to 16.9 Angstrom for 15 | 15 Angstrom, positions match pymatgen supercell + numpy (< 1e-8) |
| Heterostructure | heights along c, vacuum = asked + 1.5 | heights normal to each layer, gap and vacuum exact |
| Atom-atom distance (measure, symmetry grouping) | up to 1.59 Angstrom wrong in a tilted cell | 27-image minimum |
| Fractional and Cartesian, 4 tilted cells | correct | < 1e-12 vs pymatgen |
| POSCAR reader: Cartesian + scale, negative scale, selective dynamics + labels, triclinic | correct | < 1e-12 vs pymatgen |
| POSCAR writer round trip (Direct and Cartesian) | correct | < 1e-13 |
| Space group vs spglib (cell, supercell, noisy at 1e-2 and 1e-6, slab) | correct | equal in all 5 |

## Not done

- Three scaling factors on line 2 stay rejected with a clear message (pymatgen 2026.10.24 does not read them either,
  so there is no reference to test against).
- The e2e test (`tests/e2e/builder.spec.ts`, D-180) could not run in this session: the Playwright browser download is
  blocked here, so it runs in CI.

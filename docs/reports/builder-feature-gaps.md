# Material Builder: what other structure tools have that the site lacks (2026-12-04)

Asked for by the owner with the atom label redesign (D-154). Read on 2026-12-04 from the tools' own pages: the VESTA
features page, manual chapters 1, 8, 11 and 12 and change log (jp-minerals.org/vesta), the CrystalMaker product
page (crystalmaker.com/crystalmaker), the OVITO modifier list (ovito.org/manual/reference/pipelines/modifiers), the
Mercury 2022.3 user guide (ccdc.cam.ac.uk) and the XCrySDen atomic labels script page (web.mit.edu). Features the
site already has (structure factors, Fourier and Patterson maps, peak search, Madelung energy, bond search, best
plane, vectors on atoms, per-atom style, standardizing the cell, transformation matrix, isosurfaces and slices of
CHGCAR and LOCPOT, phases) are left out.

Ranked by use to someone building VASP inputs and reading VASP outputs, most useful first.

1. **Charge density difference** (VESTA, CrystalMaker): subtract one CHGCAR from another, for bonding charge and
   spin density. Already noted as not built in the Volume tab.
2. **Displacements between two structures** (OVITO Displacement vectors): arrows from POSCAR to CONTCAR, to see what
   a relaxation moved.
3. **XDATCAR as an animation in the 3D view** (CrystalMaker, OVITO): the site reads XDATCAR in a lab viewer, not in
   the Builder.
4. **Bader or Voronoi charge integration** (VESTA Voronoi integration, OVITO Bader): charges per atom from CHGCAR or
   AECCAR.
5. **Isosurface coloured by a second file** (VESTA): a charge density surface coloured by LOCPOT.
6. **Writing volumetric files** (VASP CHGCAR and Gaussian cube export, VESTA 3.5.1): to keep a difference map or a
   cut-down grid.
7. **Polyhedron distortion indices** (VESTA): quadratic elongation and bond-angle variance next to the bond valence
   sums the site already gives.
8. **Bond length and bond angle distributions, radial distribution function** (OVITO, CrystalMaker): for
   amorphous, MD and large supercells.
9. **Local structure identification** (OVITO common neighbour analysis, polyhedral template matching): fcc, hcp,
   bcc or other around each atom.
10. **Vacancy and interstitial finding against a reference** (OVITO Wigner-Seitz analysis): for defect supercells.
11. **3D printing and model export** (STL from VESTA 3.4.1 and 3.5.4, CrystalMaker; VRML, COLLADA).
12. **Mark enantiomorphic copies in labels** (VESTA 3.1.2): a mark on atoms made by inversion or mirror operations.
13. **Moving labels by hand** (Mercury Move Labels) and a label property such as charge (Mercury).
14. **Crystal shape from face indices** (VESTA, CrystalMaker morphology).
15. **Thermal ellipsoids** (VESTA): need displacement parameters, which VASP does not write, so mainly for CIFs.

Not checked: whether OVITO reads POSCAR or XDATCAR (its modifier page does not say).

## Built (2026-12-04)

All fifteen are built, in this order: 1 D-155, 2 D-156, 3 D-157, 4 D-158, 5 D-159, 6 D-160, 7 D-161, 8 D-162,
9 D-163 (common neighbour analysis only; polyhedral template matching is not built), 10 D-164, 11 D-165 (STL only;
VRML and COLLADA are not built), 12 D-166 (the symbol is the site's own, Q-086), 13 D-167, 14 D-168, 15 D-169.

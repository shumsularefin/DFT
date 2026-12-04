(() => {
  'use strict';

  // =========================================================================
  // 1. PERIODIC TABLE & CRYSTALLOGRAPHY REFERENCE DATA (Standard CPK / Jmol)
  // =========================================================================
  const ELEMENTS = {
    H:  { z:1,  mass:1.008,  r:0.37, color:'#f0f0f0' },
    He: { z:2,  mass:4.003,  r:0.32, color:'#d9ffff' },
    Li: { z:3,  mass:6.941,  r:1.34, color:'#cc80ff' },
    Be: { z:4,  mass:9.012,  r:0.90, color:'#c2ff00' },
    B:  { z:5,  mass:10.81,  r:0.82, color:'#ffb5b5' },
    C:  { z:6,  mass:12.011, r:0.77, color:'#505050' },
    N:  { z:7,  mass:14.007, r:0.75, color:'#3050f8' },
    O:  { z:8,  mass:15.999, r:0.73, color:'#e62222' },
    F:  { z:9,  mass:18.998, r:0.71, color:'#90e050' },
    Ne: { z:10, mass:20.180, r:0.69, color:'#b3e3f5' },
    Na: { z:11, mass:22.990, r:1.54, color:'#ab5cf2' },
    Mg: { z:12, mass:24.305, r:1.30, color:'#8aff00' },
    Al: { z:13, mass:26.982, r:1.18, color:'#bfa6a6' },
    Si: { z:14, mass:28.086, r:1.11, color:'#4b7bec' },
    P:  { z:15, mass:30.974, r:1.06, color:'#ff8000' },
    S:  { z:16, mass:32.065, r:1.02, color:'#e8c828' },
    Cl: { z:17, mass:35.453, r:0.99, color:'#1ff01f' },
    K:  { z:19, mass:39.098, r:1.96, color:'#8f40d4' },
    Ca: { z:20, mass:40.078, r:1.74, color:'#3dff00' },
    Sc: { z:21, mass:44.956, r:1.44, color:'#c4c4c4' },
    Ti: { z:22, mass:47.867, r:1.36, color:'#77b5d9', is3d:true, defU:4.0 },
    V:  { z:23, mass:50.942, r:1.25, color:'#a6a6ab', is3d:true, defU:3.25 },
    Cr: { z:24, mass:51.996, r:1.27, color:'#8a99c7', is3d:true, defU:3.7 },
    Mn: { z:25, mass:54.938, r:1.39, color:'#9c7ac7', is3d:true, defU:3.9 },
    Fe: { z:26, mass:55.845, r:1.25, color:'#c87d2e', is3d:true, defU:5.3 },
    Co: { z:27, mass:58.933, r:1.26, color:'#3a6cd4', is3d:true, defU:3.3 },
    Ni: { z:28, mass:58.693, r:1.21, color:'#45b868', is3d:true, defU:6.2 },
    Cu: { z:29, mass:63.546, r:1.38, color:'#c88033', is3d:true, defU:4.0 },
    Zn: { z:30, mass:65.38,  r:1.31, color:'#7d80b0' },
    Ga: { z:31, mass:69.723, r:1.26, color:'#c28f8f' },
    Ge: { z:32, mass:72.64,  r:1.22, color:'#668f8f' },
    As: { z:33, mass:74.922, r:1.19, color:'#bd80e3' },
    Se: { z:34, mass:78.96,  r:1.16, color:'#ffa100' },
    Br: { z:35, mass:79.904, r:1.14, color:'#a62929' },
    Sr: { z:38, mass:87.62,  r:1.92, color:'#00cc00' },
    Y:  { z:39, mass:88.906, r:1.62, color:'#94ffff' },
    Zr: { z:40, mass:91.224, r:1.48, color:'#94e0e0' },
    Nb: { z:41, mass:92.906, r:1.37, color:'#73c2c9' },
    Mo: { z:42, mass:95.96,  r:1.45, color:'#54b5b5' },
    Ru: { z:44, mass:101.07, r:1.26, color:'#248f8f' },
    Pd: { z:46, mass:106.42, r:1.31, color:'#006985' },
    Ag: { z:47, mass:107.87, r:1.53, color:'#c0c0c0' },
    In: { z:49, mass:114.82, r:1.44, color:'#a67573' },
    Sn: { z:50, mass:118.71, r:1.41, color:'#668080' },
    Sb: { z:51, mass:121.76, r:1.38, color:'#9e63b5' },
    Te: { z:52, mass:127.60, r:1.35, color:'#d47a00' },
    I:  { z:53, mass:126.90, r:1.33, color:'#940094' },
    Cs: { z:55, mass:132.91, r:2.25, color:'#57178f' },
    Ba: { z:56, mass:137.33, r:1.98, color:'#22c55e' },
    La: { z:57, mass:138.91, r:1.69, color:'#70d4ff' },
    Ce: { z:58, mass:140.12, r:1.65, color:'#e9e39e', is4f:true, defU:5.0 },
    Pr: { z:59, mass:140.91, r:1.65, color:'#a7f3d0', is4f:true, defU:5.0 },
    Nd: { z:60, mass:144.24, r:1.64, color:'#6ee7b7', is4f:true, defU:6.0 },
    Pm: { z:61, mass:145.00, r:1.63, color:'#34d399', is4f:true, defU:6.0 },
    Sm: { z:62, mass:150.36, r:1.62, color:'#10b981', is4f:true, defU:6.0 },
    Eu: { z:63, mass:151.96, r:1.85, color:'#059669', is4f:true, defU:6.0 },
    Gd: { z:64, mass:157.25, r:1.61, color:'#45ffc7', is4f:true, defU:6.0 },
    Tb: { z:65, mass:158.93, r:1.59, color:'#30ffc7', is4f:true, defU:6.0 },
    Dy: { z:66, mass:162.50, r:1.59, color:'#1fffc7', is4f:true, defU:6.0 },
    Ho: { z:67, mass:164.93, r:1.58, color:'#00ff9c', is4f:true, defU:6.0 },
    Er: { z:68, mass:167.26, r:1.57, color:'#00e675', is4f:true, defU:6.0 },
    Tm: { z:69, mass:168.93, r:1.56, color:'#00d452', is4f:true, defU:6.0 },
    Yb: { z:70, mass:173.05, r:1.70, color:'#00bf38', is4f:true, defU:6.0 },
    Lu: { z:71, mass:174.97, r:1.56, color:'#00ab24' },
    Hf: { z:72, mass:178.49, r:1.50, color:'#4dc2ff' },
    Ta: { z:73, mass:180.95, r:1.38, color:'#4da6ff' },
    W:  { z:74, mass:183.84, r:1.46, color:'#2194d6' },
    Re: { z:75, mass:186.21, r:1.51, color:'#267dab' },
    Os: { z:76, mass:190.23, r:1.44, color:'#266696' },
    Ir: { z:77, mass:192.22, r:1.41, color:'#175487' },
    Pt: { z:78, mass:195.08, r:1.28, color:'#d0d0e0' },
    Au: { z:79, mass:196.97, r:1.44, color:'#ffd123' },
    Hg: { z:80, mass:200.59, r:1.49, color:'#b8b8d0' },
    Tl: { z:81, mass:204.38, r:1.48, color:'#a6544d' },
    Pb: { z:82, mass:207.2,  r:1.47, color:'#575961' },
    Bi: { z:83, mass:208.98, r:1.46, color:'#9e4fb5' },
    Th: { z:90, mass:232.04, r:1.80, color:'#00baff', is4f:true },
    U:  { z:92, mass:238.03, r:1.75, color:'#008fff', is4f:true, defU:4.5 }
  };


  // Published Brown & Altermatt (1985) / Brese & O'Keeffe (1991) Bond Valence Parameters R0 (Å), B = 0.37 Å
  const BVS_PARAMS = {
    'Li-O': [{ox:'+1', R0:1.466}], 'Na-O': [{ox:'+1', R0:1.803}], 'K-O': [{ox:'+1', R0:2.132}],
    'Mg-O': [{ox:'+2', R0:1.693}], 'Ca-O': [{ox:'+2', R0:1.967}], 'Sr-O': [{ox:'+2', R0:2.118}], 'Ba-O': [{ox:'+2', R0:2.285}],
    'Al-O': [{ox:'+3', R0:1.651}], 'Si-O': [{ox:'+4', R0:1.624}], 'Ga-O': [{ox:'+3', R0:1.730}], 'Ge-O': [{ox:'+4', R0:1.748}],
    'Sc-O': [{ox:'+3', R0:1.849}], 'Y-O':  [{ox:'+3', R0:2.014}], 'Zr-O': [{ox:'+4', R0:1.937}], 'Nb-O': [{ox:'+5', R0:1.911}],
    'Ti-O': [{ox:'+4', R0:1.815}, {ox:'+3', R0:1.791}],
    'V-O':  [{ox:'+5', R0:1.803}, {ox:'+4', R0:1.784}, {ox:'+3', R0:1.743}],
    'Cr-O': [{ox:'+3', R0:1.724}, {ox:'+4', R0:1.740}],
    'Mn-O': [{ox:'+3', R0:1.760}, {ox:'+2', R0:1.790}, {ox:'+4', R0:1.753}],
    'Fe-O': [{ox:'+3', R0:1.759}, {ox:'+2', R0:1.734}],
    'Co-O': [{ox:'+3', R0:1.700}, {ox:'+2', R0:1.692}],
    'Ni-O': [{ox:'+2', R0:1.654}, {ox:'+3', R0:1.686}],
    'Cu-O': [{ox:'+2', R0:1.679}, {ox:'+3', R0:1.730}],
    'Zn-O': [{ox:'+2', R0:1.704}], 'Sn-O': [{ox:'+4', R0:1.905}], 'Pb-O': [{ox:'+2', R0:2.112}], 'Bi-O': [{ox:'+3', R0:2.094}],
    'La-O': [{ox:'+3', R0:2.172}], 'Ce-O': [{ox:'+3', R0:2.151}, {ox:'+4', R0:2.028}],
    'Pr-O': [{ox:'+3', R0:2.135}], 'Nd-O': [{ox:'+3', R0:2.117}], 'Sm-O': [{ox:'+3', R0:2.088}],
    'Eu-O': [{ox:'+3', R0:2.076}], 'Gd-O': [{ox:'+3', R0:2.065}], 'Tb-O': [{ox:'+3', R0:2.049}],
    'Dy-O': [{ox:'+3', R0:2.036}], 'Ho-O': [{ox:'+3', R0:2.023}], 'Er-O': [{ox:'+3', R0:2.010}],
    'Yb-O': [{ox:'+3', R0:1.985}], 'Lu-O': [{ox:'+3', R0:1.971}],
    'Mo-S': [{ox:'+4', R0:2.160}], 'W-S':  [{ox:'+4', R0:2.170}], 'Fe-S': [{ox:'+2', R0:2.160}],
    'Cu-S': [{ox:'+1', R0:1.860}, {ox:'+2', R0:2.054}], 'Zn-S': [{ox:'+2', R0:2.090}],
    'Ca-F': [{ox:'+2', R0:1.842}], 'Li-F': [{ox:'+1', R0:1.360}], 'Na-F': [{ox:'+1', R0:1.677}], 'Si-F': [{ox:'+4', R0:1.534}]
  };

  function computeSiteBVS(el, neighbors) {
    // Compute Brown-Altermatt BVS = sum(exp((R0 - d)/0.37)) over ligand bonds within 3.2 Å
    const ligs = neighbors.filter(nb => nb.d <= 3.25);
    if (ligs.length === 0) return null;
    const isAnion = ANION_SET.has(el);
    if (!isAnion) {
      const domLig = ligs[0].el;
      const entries = BVS_PARAMS[`${el}-${domLig}`];
      if (!entries) return null;
      return entries.map(({ ox, R0 }) => {
        let sum = 0;
        for (const nb of ligs) {
          if (nb.el === domLig) sum += Math.exp((R0 - nb.d) / 0.37);
        }
        return { label: `${el}${ox}`, val: sum, R0 };
      });
    } else {
      // Anion BVS: sum contributions from each bonded cation species (using primary oxidation state)
      let sum = 0, used = false;
      for (const nb of ligs) {
        const entries = BVS_PARAMS[`${nb.el}-${el}`];
        if (entries && entries.length > 0) {
          sum += Math.exp((entries[0].R0 - nb.d) / 0.37);
          used = true;
        }
      }
      return used ? [{ label: `${el}⁻`, val: sum, R0: null }] : null;
    }
  }

  function getElInfo(el) {
    return ELEMENTS[el] || { z:0, mass:50.0, r:1.2, color:'#94a3b8' };
  }


  // =========================================================================
  // 2. BUILT-IN VASP SAMPLE STRUCTURES
  // =========================================================================
  const SAMPLES = {
    nio_afm: {
      name: 'NiO (AFM-II Rocksalt)',
      cifSG: 'Fm-3m (225)',
      lattice: [[4.177,0,0],[0,4.177,0],[0,0,4.177]],
      selectiveDynamics: false,
      polyCenters: ['Ni'],
      atoms: [
        { el:'Ni', frac:[0,0,0],       mag:[0,0, 2.0], sel:[true,true,true] },
        { el:'Ni', frac:[0,0.5,0.5],   mag:[0,0,-2.0], sel:[true,true,true] },
        { el:'Ni', frac:[0.5,0,0.5],   mag:[0,0,-2.0], sel:[true,true,true] },
        { el:'Ni', frac:[0.5,0.5,0],   mag:[0,0, 2.0], sel:[true,true,true] },
        { el:'O',  frac:[0.5,0.5,0.5], mag:[0,0,0],    sel:[true,true,true] },
        { el:'O',  frac:[0.5,0,0],     mag:[0,0,0],    sel:[true,true,true] },
        { el:'O',  frac:[0,0.5,0],     mag:[0,0,0],    sel:[true,true,true] },
        { el:'O',  frac:[0,0,0.5],     mag:[0,0,0],    sel:[true,true,true] }
      ]
    },
    batio3: {
      name: 'BaTiO3 (Tetragonal Perovskite)',
      cifSG: 'P4mm (99)',
      lattice: [[3.992,0,0],[0,3.992,0],[0,0,4.036]],
      selectiveDynamics: false,
      polyCenters: ['Ti'],
      atoms: [
        { el:'Ba', frac:[0,0,0],           mag:[0,0,0], sel:[true,true,true] },
        { el:'Ti', frac:[0.5,0.5,0.514],   mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.5,0.5,0.975],   mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.5,0.0,0.486],   mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.0,0.5,0.486],   mag:[0,0,0], sel:[true,true,true] }
      ]
    },
    fe_bcc: {
      name: 'Fe (BCC Ferromagnetic)',
      cifSG: 'Im-3m (229)',
      lattice: [[2.866,0,0],[0,2.866,0],[0,0,2.866]],
      selectiveDynamics: false,
      polyCenters: [],
      atoms: [
        { el:'Fe', frac:[0,0,0],       mag:[0,0,2.22], sel:[true,true,true] },
        { el:'Fe', frac:[0.5,0.5,0.5], mag:[0,0,2.22], sel:[true,true,true] }
      ]
    },
    mos2_2d: {
      name: 'MoS2 (2D Monolayer + Vacuum)',
      cifSG: 'P-6m2 (187)',
      lattice: [[3.160,0,0],[-1.580,2.73664,0],[0,0,16.0]],
      selectiveDynamics: true,
      polyCenters: ['Mo'],
      atoms: [
        { el:'Mo', frac:[0.33333,0.66667,0.50000], mag:[0,0,0], sel:[true,true,true] },
        { el:'S',  frac:[0.66667,0.33333,0.40219], mag:[0,0,0], sel:[false,false,false] },
        { el:'S',  frac:[0.66667,0.33333,0.59781], mag:[0,0,0], sel:[true,true,true] }
      ]
    },
    graphene_2d: {
      name: 'Graphene (2D Sheet + Vacuum)',
      cifSG: 'P6/mmm (191)',
      lattice: [[2.460,0,0],[-1.230,2.13042,0],[0,0,16.0]],
      selectiveDynamics: false,
      polyCenters: [],
      atoms: [
        { el:'C', frac:[0.33333,0.66667,0.5], mag:[0,0,0], sel:[true,true,true] },
        { el:'C', frac:[0.66667,0.33333,0.5], mag:[0,0,0], sel:[true,true,true] }
      ]
    },
    fe2o3: {
      name: 'Fe2O3 (Corundum AFM)',
      cifSG: 'R-3c (167)',
      lattice: [[5.035,0,0],[-2.5175,4.36044,0],[0,0,13.747]],
      selectiveDynamics: false,
      polyCenters: ['Fe'],
      atoms: [
        { el:'Fe', frac:[0,0,0.3553],           mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0,0,0.1447],           mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0,0,0.8553],           mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0,0,0.6447],           mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.6667,0.3333,0.6886], mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.6667,0.3333,0.4780], mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.6667,0.3333,0.1886], mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.6667,0.3333,0.9780], mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.3333,0.6667,0.0220], mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.3333,0.6667,0.8114], mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.3333,0.6667,0.5220], mag:[0,0,-4.2], sel:[true,true,true] },
        { el:'Fe', frac:[0.3333,0.6667,0.3114], mag:[0,0, 4.2], sel:[true,true,true] },
        { el:'O',  frac:[0.3059,0,0.25],        mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0,0.3059,0.25],        mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.6941,0.6941,0.25],   mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.6941,0,0.75],        mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0,0.6941,0.75],        mag:[0,0,0], sel:[true,true,true] },
        { el:'O',  frac:[0.3059,0.3059,0.75],   mag:[0,0,0], sel:[true,true,true] }
      ]
    },
    si_diamond: {
      name: 'Si (Diamond Cubic)',
      cifSG: 'Fd-3m (227)',
      lattice: [[5.431,0,0],[0,5.431,0],[0,0,5.431]],
      selectiveDynamics: false,
      polyCenters: [],
      atoms: [
        { el:'Si', frac:[0,0,0],          mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0,0.5,0.5],      mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.5,0,0.5],      mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.5,0.5,0],      mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.25,0.25,0.25], mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.25,0.75,0.75], mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.75,0.25,0.75], mag:[0,0,0], sel:[true,true,true] },
        { el:'Si', frac:[0.75,0.75,0.25], mag:[0,0,0], sel:[true,true,true] }
      ]
    }
  };

  // =========================================================================
  // 3. LINEAR ALGEBRA & CRYSTALLOGRAPHY MATH UTILITIES
  // =========================================================================
  const vAdd = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const vSub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const vScale = (a,s) => [a[0]*s, a[1]*s, a[2]*s];
  const vDot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const vCross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const vNorm = (a) => Math.sqrt(vDot(a,a));
  const vUnit = (a) => { const n = vNorm(a); return n > 1e-12 ? vScale(a, 1/n) : [0,0,1]; };
  const wrap01 = (x) => { let y = x - Math.floor(x); if (y >= 1 - 1e-9 || Math.abs(y) < 1e-9) y = 0; return y; };

  function matDet3(m) {
    return (
      m[0][0]*(m[1][1]*m[2][2] - m[1][2]*m[2][1]) -
      m[0][1]*(m[1][0]*m[2][2] - m[1][2]*m[2][0]) +
      m[0][2]*(m[1][0]*m[2][1] - m[1][1]*m[2][0])
    );
  }
  function matInv3(m) {
    const d = matDet3(m);
    if (Math.abs(d) < 1e-12) return null;
    const invD = 1 / d;
    return [
      [(m[1][1]*m[2][2]-m[1][2]*m[2][1])*invD, (m[0][2]*m[2][1]-m[0][1]*m[2][2])*invD, (m[0][1]*m[1][2]-m[0][2]*m[1][1])*invD],
      [(m[1][2]*m[2][0]-m[1][0]*m[2][2])*invD, (m[0][0]*m[2][2]-m[0][2]*m[2][0])*invD, (m[0][2]*m[1][0]-m[0][0]*m[1][2])*invD],
      [(m[1][0]*m[2][1]-m[1][1]*m[2][0])*invD, (m[0][1]*m[2][0]-m[0][0]*m[2][1])*invD, (m[0][0]*m[1][1]-m[0][1]*m[1][0])*invD]
    ];
  }
  function matMul3(A, B) {
    const C = [[0,0,0],[0,0,0],[0,0,0]];
    for (let i=0;i<3;i++) for (let j=0;j<3;j++) C[i][j] = A[i][0]*B[0][j] + A[i][1]*B[1][j] + A[i][2]*B[2][j];
    return C;
  }
  function matT3(A) {
    return [[A[0][0],A[1][0],A[2][0]],[A[0][1],A[1][1],A[2][1]],[A[0][2],A[1][2],A[2][2]]];
  }
  // Row-vector * Matrix: f * A
  function fracToCart(f, L) {
    return [
      f[0]*L[0][0] + f[1]*L[1][0] + f[2]*L[2][0],
      f[0]*L[0][1] + f[1]*L[1][1] + f[2]*L[2][1],
      f[0]*L[0][2] + f[1]*L[1][2] + f[2]*L[2][2]
    ];
  }
  function cartToFrac(c, L) {
    const inv = matInv3(L);
    if (!inv) return [0,0,0];
    return [
      c[0]*inv[0][0] + c[1]*inv[1][0] + c[2]*inv[2][0],
      c[0]*inv[0][1] + c[1]*inv[1][1] + c[2]*inv[2][1],
      c[0]*inv[0][2] + c[1]*inv[1][2] + c[2]*inv[2][2]
    ];
  }
  function getLatticeParams(L) {
    const a = vNorm(L[0]), b = vNorm(L[1]), c = vNorm(L[2]);
    const clamp = (x) => Math.max(-1, Math.min(1, x));
    const alpha = Math.acos(clamp(vDot(L[1],L[2])/(b*c || 1))) * 180 / Math.PI;
    const beta  = Math.acos(clamp(vDot(L[0],L[2])/(a*c || 1))) * 180 / Math.PI;
    const gamma = Math.acos(clamp(vDot(L[0],L[1])/(a*b || 1))) * 180 / Math.PI;
    const vol = Math.abs(vDot(L[0], vCross(L[1], L[2])));
    return { a, b, c, alpha, beta, gamma, vol };
  }
  function getReciprocalLattice(L) {
    const vol = vDot(L[0], vCross(L[1], L[2]));
    const f = (2 * Math.PI) / (Math.abs(vol) > 1e-12 ? vol : 1);
    return [
      vScale(vCross(L[1], L[2]), f),
      vScale(vCross(L[2], L[0]), f),
      vScale(vCross(L[0], L[1]), f)
    ];
  }
  function paramsToLattice(a, b, c, alphaDeg, betaDeg, gammaDeg) {
    const ar = alphaDeg*Math.PI/180, br = betaDeg*Math.PI/180, gr = gammaDeg*Math.PI/180;
    const ca = Math.cos(ar), cb = Math.cos(br), cg = Math.cos(gr), sg = Math.sin(gr);
    const ax = a, ay = 0, az = 0;
    const bx = b * cg, by = b * sg, bz = 0;
    const cx = c * cb;
    const cy = c * (ca - cb * cg) / (sg || 1);
    const cz = c * Math.sqrt(Math.max(0, 1 - cb*cb - Math.pow((ca - cb*cg)/(sg || 1), 2)));
    return [[ax,ay,az],[bx,by,bz],[cx,cy,cz]];
  }
  function pbcDist(f1, f2, L) {
    const df = [f1[0]-f2[0], f1[1]-f2[1], f1[2]-f2[2]];
    for (let k=0;k<3;k++) df[k] -= Math.round(df[k]);
    return vNorm(fracToCart(df, L));
  }

  // =========================================================================
  // 4. APPLICATION STATE
  // =========================================================================
  const state = {
    structure: null,
    history: [],
    tool: 'rotate',          // rotate, select, pan, zoom, distance, angle, dihedral
    styleMode: 'ballstick',  // ballstick, polyhedral, spacefill, stick, wireframe
    showUnitCell: true,
    cellMode: 'single',   // single | all (every cell inside the boundary), VESTA Properties > General (D-141)
    cellStyle: 'solid',   // solid | dashed | dotted
    cellWidth: 1,         // 1 = hairline; wider edges are drawn as tubes so they scale in a PNG
    bondRules: [],        // [{ a, b, min, max }] in Angstrom, VESTA Edit > Bonds (D-141); empty = radii rule
    showVectors: false, // spin arrows appear once an ordering or a moment is chosen (D-128)
    showLabels: false,
    // Atom labels (D-154): text 'site' (Nd1 to Nd16, Cu1 to Cu16, as VESTA), 'symmetry' (one label per symmetry
    // site), 'number' (Cu #17, the place in the file) or 'element'; which atoms ('all', 'selected' or an element);
    // every drawn copy or one per atom; size in px; and whether labels are moved apart (and crowded ones left out).
    labels: { text: 'site', which: 'all', copies: 'all', size: 11, spread: true, mirror: false, move: false, offsets: {}, values: null },
    showPolyEdges: true,
    isOrtho: true,
    fov: 38,               // perspective field of view, degrees (D-153)
    zoomStep: 10,          // percent per zoom step (D-153)
    dots: { on: false, factor: 1.6, perAtom: 120 }, // dot surfaces around atoms (D-153)
    atomScale: 0.42,
    bondRadius: 0.10,
    bondCutoff: 1.18,
    polyOpacity: 0.48,
    vecScale: 0.95,
    vecByMoment: false, // off: every arrow has the same length, whatever the element (D-129)
    showBonds: true,
    planes: [], // [{ hkl, polys: [{ n, corners }], color, opacity }] lattice planes to draw (D-129, colours D-151)
    fitPlane: null, // { corners (Cartesian), color }: best plane through selected atoms (D-151)
    vectors: [], // [{ atoms: [atom index], dir: Cartesian vector in A, color }] arrows drawn on atoms (D-151)
    vecTiltDeg: 45,
    magUpColor: '#e11d48',
    magDnColor: '#0284c7',
    magMode: 'collinear',    // collinear | noncollinear
    boundary: { xmin:-0.05, xmax:1.05, ymin:-0.05, ymax:1.05, zmin:-0.05, zmax:1.05 },
    bondSearch: 'boundary', // boundary | once | molecule: atoms drawn through bonds beyond the box (D-149)
    cutPlanes: [],          // [{ h, k, l, dist }]: atoms beyond dist (A) from the origin along (hkl) are hidden (D-149)
    speciesConfig: {},       // { El: { color, visible, polyCenter } }
    selectedAtomIndices: [], // indices into structure.atoms
    symLink: true,           // crystal mode: delete, element and move act on whole symmetry sites, as VESTA (D-143)
    measureQueue: [],        // displayed atom objects clicked during measurement
    measurements: [],        // { type, pts, label }
    symmetryResult: null,
    activeVaspFile: 'POSCAR',
    kptsMode: 'Gamma',
    kptsSpacing: 0.04,
    poscarCoord: 'Direct',
    incarPreset: 'scf',
    incarEncut: 520,
    incarLdau: false,
    dark: false
  };

  function cloneStructure(s) {
    return {
      name: s.name,
      cifSG: s.cifSG || null,
      lattice: s.lattice.map(r => [...r]),
      selectiveDynamics: !!s.selectiveDynamics,
      polyCenters: [...(s.polyCenters || [])],
      bondOrders: { ...(s.bondOrders || {}) },
      atoms: s.atoms.map(a => {
        const c = { el: a.el, frac: [...a.frac], mag: [...(a.mag || [0,0,0])], sel: [...(a.sel || [true,true,true])] };
        // site label and occupancy from a CIF or the structure parameters table (D-145)
        if (a.label) c.label = a.label;
        if (typeof a.occ === 'number' && a.occ < 1) c.occ = a.occ;
        if (a.style) c.style = { ...a.style }; // per-atom drawing style (D-150)
        if (a.adp) c.adp = { ...a.adp }; // displacement parameters from a CIF (D-169)
        return c;
      })
    };
  }

  // ---- Symmetry-linked editing (D-143). The cell is kept as every atom (P1, what VASP reads); Linked asks the site
  // code which atoms are equivalent by symmetry (atoms with different moments never are), and the structural edits
  // (delete, change element, move) act on each picked atom's whole site, as VESTA does. The selection itself stays
  // the atoms clicked, so distances, adsorption sites, moments and T/F flags still go by single atoms.
  const SB = () => window.SiteBridge || null;
  let orbitCache = { key: '', orbit: null, nOps: 1 };
  function isCrystalMode() {
    const r = document.getElementById('studio-root');
    return !r || r.dataset.mode !== 'molecule';
  }
  function linkedOn() { return !!state.symLink && isCrystalMode(); }
  function orbitLabels(s) {
    return s.atoms.map(a => {
      const m = a.mag || [0, 0, 0];
      const occ = typeof a.occ === 'number' && a.occ < 1 ? `@${a.occ}` : '';
      return Math.hypot(m[0], m[1], m[2]) > 1e-3 ? `${a.el}${occ}|${m.map(x => x.toFixed(2)).join(',')}` : a.el + occ;
    });
  }
  function currentOrbits() {
    const s = state.structure;
    const b = SB();
    if (!s || !s.atoms.length || !b || !b.orbits || s.atoms.length > 2000) return null;
    const key = JSON.stringify([s.lattice, s.atoms.map(a => [a.el, a.frac, a.mag])]);
    if (orbitCache.key !== key) {
      try {
        const r = b.orbits(s.lattice, s.atoms.map(a => a.frac), orbitLabels(s));
        orbitCache = { key, orbit: r.orbit, nOps: r.nOps };
      } catch (e) {
        console.error(e);
        orbitCache = { key, orbit: null, nOps: 1 };
      }
    }
    return orbitCache.orbit ? orbitCache : null;
  }
  /** The atoms an edit acts on: with Linked, every atom equivalent to a picked one. */
  function expandPick(idxs) {
    if (!linkedOn()) return idxs.slice();
    const o = currentOrbits();
    if (!o) return idxs.slice();
    const want = new Set(idxs.map(i => o.orbit[i]));
    const out = [];
    o.orbit.forEach((v, i) => { if (want.has(v)) out.push(i); });
    // the picked atom first, so single-atom readouts name the one that was clicked
    return [...idxs.filter(i => out.includes(i)), ...out.filter(i => !idxs.includes(i))];
  }
  /** Apply a pick to the selection: Shift adds (a click toggles), Ctrl or Cmd removes, nothing replaces. */
  function applyPick(e, idxs, click) {
    const picked = idxs.slice();
    const b = SB();
    if (b && b.combineSelection) {
      state.selectedAtomIndices = b.combineSelection(state.selectedAtomIndices, picked, b.pickMode(e || {}, click));
    } else if (e && e.shiftKey) {
      const cur = new Set(state.selectedAtomIndices);
      const allIn = picked.every(i => cur.has(i));
      state.selectedAtomIndices = allIn ? state.selectedAtomIndices.filter(i => !picked.includes(i)) : [...state.selectedAtomIndices, ...picked.filter(i => !cur.has(i))];
    } else {
      state.selectedAtomIndices = picked;
    }
  }
  /** Atoms a structural edit of the selection changes (the selection, grown to whole sites when Linked). */
  function editTargets() { return expandPick(state.selectedAtomIndices); }
  function setSymLink(on, announce) {
    state.symLink = !!on;
    try { localStorage.setItem('dft:builder-symlink', on ? '1' : '0'); } catch (e) { /* private window */ }
    const a = document.getElementById('btn-sym-linked');
    const p = document.getElementById('btn-sym-p1');
    if (a) a.setAttribute('aria-pressed', String(!!on));
    if (p) p.setAttribute('aria-pressed', String(!on));
    if (!state.structure) return;
    syncSelectionUI();
    rebuildScene();
    if (announce) {
      const o = on ? currentOrbits() : null;
      showToast(on
        ? `Linked by symmetry${o ? ` (${o.nOps} operations in this cell)` : ''}: delete, element and move act on whole sites`
        : 'Symmetry removed (P1): delete, element and move act on the picked atoms only');
    }
  }

  function pushHistory() {
    if (!state.structure) return;
    state.history.push(cloneStructure(state.structure));
    if (state.history.length > 100) state.history.shift();
    state.future = [];
    syncHistoryButtons();
  }
  // Undo and redo stacks (redo added when Studio replaced the site's Material Builder, D-100).
  function syncHistoryButtons() {
    document.getElementById('btn-undo').disabled = state.history.length === 0;
    const r = document.getElementById('btn-redo');
    if (r) r.disabled = !state.future || state.future.length === 0;
  }
  function undoStep() {
    if (state.history.length === 0) {
      showToast('Nothing to undo yet. Undo covers structure edits (atoms, cell, spins), not the view.');
      return false;
    }
    if (!state.future) state.future = [];
    state.future.push(cloneStructure(state.structure));
    state.structure = state.history.pop();
    syncHistoryButtons();
    state.selectedAtomIndices = [];
    refreshAllUI(true);
    showToast('Undid last change');
    return true;
  }
  function redoStep() {
    if (!state.future || state.future.length === 0) { showToast('Nothing to redo'); return false; }
    state.history.push(cloneStructure(state.structure));
    state.structure = state.future.pop();
    syncHistoryButtons();
    state.selectedAtomIndices = [];
    refreshAllUI(true);
    showToast('Redid change');
    return true;
  }

  // =========================================================================
  // 5. FILE PARSERS (POSCAR/CONTCAR, CIF, XYZ) & EXPORTERS
  // =========================================================================
  function parsePOSCAR(text, fallbackName) {
    const rawLines = text.replace(/\r/g,'').split('\n').map(l => l.trim());
    const lines = rawLines.filter((l, i) => i === 0 || l.length > 0);
    if (lines.length < 8) throw new Error('POSCAR too short');
    const name = lines[0] || fallbackName || 'Imported POSCAR';
    const scale = parseFloat(lines[1]);
    if (isNaN(scale)) throw new Error('Invalid POSCAR scale factor');
    let L = [2,3,4].map(i => lines[i].split(/\s+/).slice(0,3).map(Number));
    if (scale < 0) {
      const vol = Math.abs(matDet3(L));
      const f = Math.cbrt(Math.abs(scale) / (vol || 1));
      L = L.map(r => r.map(x => x * f));
    } else {
      L = L.map(r => r.map(x => x * scale));
    }
    let idx = 5;
    let species = [];
    let counts = [];
    const tokens5 = lines[idx].split(/\s+/);
    const cleanElToken = (tok) => {
      const base = String(tok || '').trim().split(/[\/_.-]/)[0];
      const m = base.match(/^([A-Za-z]{1,2})/);
      if (!m) return 'X';
      return m[1][0].toUpperCase() + (m[1][1] ? m[1][1].toLowerCase() : '');
    };
    if (isNaN(Number(tokens5[0]))) {
      species = tokens5.map(cleanElToken);
      idx++;
      counts = lines[idx].split(/\s+/).map(Number);
      idx++;
    } else {
      counts = tokens5.map(Number);
      species = counts.map((_, i) => ['Fe','O','Si','Ni','Ti','C'][i % 6]);
      idx++;
    }
    let selDyn = false;
    if (/^[sS]/.test(lines[idx])) { selDyn = true; idx++; }
    const isCart = /^[cCkK]/.test(lines[idx]);
    idx++;
    const atoms = [];
    let total = counts.reduce((a,b) => a+b, 0);
    let spIdx = 0, spCount = 0;
    for (let i=0; i<total && idx < lines.length; i++, idx++) {
      while (spCount >= counts[spIdx] && spIdx < counts.length - 1) { spIdx++; spCount = 0; }
      const parts = lines[idx].split(/\s+/);
      let coord = [parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2])];
      let frac = isCart ? cartToFrac(scale > 0 ? vScale(coord, scale) : coord, L) : coord;
      frac = frac.map(wrap01);
      let sel = [true, true, true];
      if (selDyn && parts.length >= 6) {
        sel = [parts[3].toUpperCase().startsWith('T'), parts[4].toUpperCase().startsWith('T'), parts[5].toUpperCase().startsWith('T')];
      }
      atoms.push({ el: species[spIdx], frac, mag:[0,0,0], sel });
      spCount++;
    }
    // A POSCAR written by this Builder keeps the moments in its comment line: "name | MAGMOM = ..." (D-132).
    // VASP ignores the comment line; MAGMOM itself belongs in INCAR.
    let fileName = name, magFromFile = null;
    const mm = /^(.*?)\s*\|\s*MAGMOM\s*=\s*(.+)$/i.exec(name);
    if (mm) {
      const vals = [];
      for (const tok of mm[2].trim().split(/\s+/)) {
        const r = /^(\d+)\*(.+)$/.exec(tok);
        if (r) for (let k = 0; k < +r[1]; k++) vals.push(Number(r[2]));
        else vals.push(Number(tok));
      }
      if (vals.every(Number.isFinite)) {
        if (vals.length === atoms.length) { atoms.forEach((a, i) => { a.mag = [0, 0, vals[i]]; }); magFromFile = 'collinear'; }
        else if (vals.length === 3 * atoms.length) { atoms.forEach((a, i) => { a.mag = vals.slice(3 * i, 3 * i + 3); }); magFromFile = 'noncollinear'; }
      }
      if (magFromFile) fileName = mm[1] || fallbackName || 'Imported POSCAR';
    }
    return { name: fileName, cifSG: null, lattice: L, selectiveDynamics: selDyn, polyCenters: [], atoms, magFromFile };
  }

  function parseXYZ(text, fallbackName) {
    const lines = text.replace(/\r/g,'').split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const n = parseInt(lines[0], 10);
    if (isNaN(n) || lines.length < n + 2) throw new Error('Invalid XYZ format');
    const comment = lines[1];
    let L = null;
    const latMatch = comment.match(/Lattice="([^"]+)"/i);
    if (latMatch) {
      const nums = latMatch[1].trim().split(/\s+/).map(Number);
      if (nums.length >= 9) L = [nums.slice(0,3), nums.slice(3,6), nums.slice(6,9)];
    }
    const rawAtoms = [];
    for (let i=0; i<n; i++) {
      const p = lines[i+2].split(/\s+/);
      rawAtoms.push({ el: p[0], cart: [parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])] });
    }
    if (!L) {
      let min=[1e9,1e9,1e9], max=[-1e9,-1e9,-1e9];
      rawAtoms.forEach(a => { for(let k=0;k<3;k++){ min[k]=Math.min(min[k],a.cart[k]); max[k]=Math.max(max[k],a.cart[k]); } });
      const pad = 8.0;
      L = [[Math.max(10, max[0]-min[0]+pad),0,0],[0,Math.max(10, max[1]-min[1]+pad),0],[0,0,Math.max(10, max[2]-min[2]+pad)]];
      const shift = [-(min[0]-pad/2), -(min[1]-pad/2), -(min[2]-pad/2)];
      rawAtoms.forEach(a => a.cart = vAdd(a.cart, shift));
    }
    const atoms = rawAtoms.map(a => ({ el: a.el, frac: cartToFrac(a.cart, L).map(wrap01), mag:[0,0,0], sel:[true,true,true] }));
    return { name: fallbackName || 'Imported XYZ', cifSG: null, lattice: L, selectiveDynamics: false, polyCenters: [], atoms };
  }

  function parseCIF(text, fallbackName) {
    const cleanNum = (s) => parseFloat(String(s).replace(/\([^)]*\)/g, ''));
    const getVal = (tag) => {
      const m = text.match(new RegExp(tag + '\\s+([^\\n#]+)', 'i'));
      return m ? m[1].trim().replace(/^['"]|['"]$/g, '') : null;
    };
    const a = cleanNum(getVal('_cell_length_a'));
    const b = cleanNum(getVal('_cell_length_b'));
    const c = cleanNum(getVal('_cell_length_c'));
    const al = cleanNum(getVal('_cell_angle_alpha')) || 90;
    const be = cleanNum(getVal('_cell_angle_beta')) || 90;
    const ga = cleanNum(getVal('_cell_angle_gamma')) || 90;
    if (isNaN(a) || isNaN(b) || isNaN(c)) throw new Error('Missing CIF cell parameters');
    const L = paramsToLattice(a, b, c, al, be, ga);
    const sgName = getVal('_space_group_name_H-M_alt') || getVal('_symmetry_space_group_name_H-M') || null;

    // Parse loops for symmetry ops and atom sites
    const lines = text.replace(/\r/g,'').split('\n');
    const symOps = [];
    const baseAtoms = [];
    // anisotropic displacement parameters by site label (D-169): U11 U22 U33 U12 U13 U23 in Å² (B divided by 8 pi^2)
    const aniso = new Map();
    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();
      if (line === 'loop_') {
        i++;
        const cols = [];
        while (i < lines.length && lines[i].trim().startsWith('_')) {
          cols.push(lines[i].trim().toLowerCase());
          i++;
        }
        const rows = [];
        while (i < lines.length) {
          const r = lines[i].trim();
          if (!r || r.startsWith('#')) { i++; continue; }
          if (r === 'loop_' || r.startsWith('_') || r.startsWith('data_')) break;
          rows.push(r);
          i++;
        }
        const symCol = cols.findIndex(c => c.includes('symop_operation_xyz') || c.includes('equiv_pos_as_xyz'));
        if (symCol >= 0) {
          rows.forEach(r => {
            const m = r.match(/['"]([^'"]+)['"]/);
            const expr = m ? m[1] : r.split(/\s+/)[symCol];
            if (expr && expr.includes(',')) symOps.push(expr);
          });
        }
        const aLbl = cols.indexOf('_atom_site_aniso_label');
        if (aLbl >= 0) {
          const kind = cols.includes('_atom_site_aniso_u_11') ? 'u' : (cols.includes('_atom_site_aniso_b_11') ? 'b' : null);
          const ix = kind ? ['11', '22', '33', '12', '13', '23'].map((k) => cols.indexOf(`_atom_site_aniso_${kind}_${k}`)) : [];
          if (kind && ix.every((k) => k >= 0)) rows.forEach((r) => {
            const toks = r.match(/(?:[^\s'"]+|'[^']*'|"[^"]*")+/g) || [];
            const v = ix.map((k) => cleanNum(toks[k]) / (kind === 'b' ? 8 * Math.PI * Math.PI : 1));
            if (toks[aLbl] && v.every((x) => Number.isFinite(x))) aniso.set(toks[aLbl].replace(/['"]/g, ''), v);
          });
        }
        const xCol = cols.indexOf('_atom_site_fract_x');
        const yCol = cols.indexOf('_atom_site_fract_y');
        const zCol = cols.indexOf('_atom_site_fract_z');
        if (xCol >= 0 && yCol >= 0 && zCol >= 0) {
          const symTypeCol = cols.indexOf('_atom_site_type_symbol');
          const lblCol = cols.indexOf('_atom_site_label');
          const occCol = cols.indexOf('_atom_site_occupancy');
          const uCol = cols.indexOf('_atom_site_u_iso_or_equiv');
          const bCol = cols.indexOf('_atom_site_b_iso_or_equiv');
          rows.forEach(r => {
            const toks = r.match(/(?:[^\s'"]+|'[^']*'|"[^"]*")+/g) || [];
            if (toks.length <= Math.max(xCol, yCol, zCol)) return;
            const rawEl = (symTypeCol >= 0 ? toks[symTypeCol] : (lblCol >= 0 ? toks[lblCol] : 'X')).replace(/['"]/g,'');
            const elMatch = rawEl.match(/^([A-Z][a-z]?)/);
            const el = elMatch ? elMatch[1] : 'X';
            const fx = cleanNum(toks[xCol]), fy = cleanNum(toks[yCol]), fz = cleanNum(toks[zCol]);
            const label = lblCol >= 0 ? toks[lblCol].replace(/['"]/g,'') : '';
            const occ = occCol >= 0 ? cleanNum(toks[occCol]) : 1;
            const uiso = uCol >= 0 ? cleanNum(toks[uCol]) : (bCol >= 0 ? cleanNum(toks[bCol]) / (8 * Math.PI * Math.PI) : NaN);
            if (!isNaN(fx) && !isNaN(fy) && !isNaN(fz)) baseAtoms.push({ el, label, occ: occ > 0 && occ < 1 - 1e-6 ? occ : 1, frac:[wrap01(fx), wrap01(fy), wrap01(fz)], uiso: uiso > 0 ? uiso : null });
          });
        }
      } else {
        i++;
      }
    }
    if (baseAtoms.length === 0) throw new Error('No _atom_site_fract_* found in CIF');
    baseAtoms.forEach((ba) => {
      if (ba.label && aniso.has(ba.label)) ba.adp = { u: aniso.get(ba.label) };
      else if (ba.uiso) ba.adp = { iso: ba.uiso };
    });

    // Expand symmetry operations safely
    function evalSymExpr(expr, x, y, z) {
      return expr.split(',').map(part => {
        const s = part.replace(/\s+/g,'').toLowerCase();
        let val = 0;
        const terms = s.match(/[+-]?[^+-]+/g) || [];
        for (const t of terms) {
          if (t.includes('x')) val += (t.startsWith('-') ? -1 : 1) * x;
          else if (t.includes('y')) val += (t.startsWith('-') ? -1 : 1) * y;
          else if (t.includes('z')) val += (t.startsWith('-') ? -1 : 1) * z;
          else if (t.includes('/')) { const [n,d] = t.split('/').map(Number); val += n/(d||1); }
          else val += parseFloat(t) || 0;
        }
        return wrap01(val);
      });
    }

    const atoms = [];
    const ops = symOps.length > 0 ? symOps : ['x,y,z'];
    for (const ba of baseAtoms) {
      for (const op of ops) {
        const f = evalSymExpr(op, ba.frac[0], ba.frac[1], ba.frac[2]);
        // A different element on the same spot is a mixed (partly occupied) site, kept as both atoms (D-145).
        const dup = atoms.some(a => a.el === ba.el && pbcDist(a.frac, f, L) < 0.08);
        if (dup) continue;
        const at = { el: ba.el, frac: f, mag:[0,0,0], sel:[true,true,true] };
        if (ba.label && ba.label !== ba.el) at.label = ba.label;
        if (ba.occ < 1) at.occ = ba.occ;
        // with the operation that made this atom and the cell they refer to, to turn the ellipsoid
        if (ba.adp) at.adp = { ...ba.adp, op, lattice: L.map((r) => [...r]) };
        atoms.push(at);
      }
    }
    const partial = atoms.filter(x => x.occ).length;
    if (partial) logConsole(`${partial} atoms of this CIF are on partly occupied sites (occupancy below 1). A POSCAR has no occupancy, so VASP would count each as a whole atom: build an ordered supercell before a calculation (Atoms tab, Structure parameters).`, 'warn');
    return { name: fallbackName || 'Imported CIF', cifSG: sgName, lattice: L, selectiveDynamics: false, polyCenters: [], atoms };
  }

  function autoParseStructure(text, fileName) {
    const lower = (fileName || '').toLowerCase();
    // VESTA's own file (D-132): the site's reader builds the full cell, then it is read as POSCAR
    if (lower.endsWith('.vesta') || /^\s*#VESTA_FORMAT_VERSION/m.test(text)) {
      if (!window.SiteBridge || !window.SiteBridge.vestaToPoscar) throw new Error('The VESTA reader is still loading. Try again in a moment.');
      const r = window.SiteBridge.vestaToPoscar(text);
      r.warnings.forEach((w) => logConsole(w, 'warn'));
      return parsePOSCAR(r.poscar, fileName);
    }
    if (lower.endsWith('.cif') || text.includes('_cell_length_a')) return parseCIF(text, fileName);
    if (lower.endsWith('.xyz')) return parseXYZ(text, fileName);
    // Check if first line is integer atom count (XYZ)
    const firstLine = text.trim().split('\n')[0].trim();
    if (/^\d+$/.test(firstLine) && text.trim().split('\n').length >= parseInt(firstLine,10) + 2) {
      const l2 = text.trim().split('\n')[2] || '';
      if (/^[A-Za-z]{1,2}\s+[-+]?\d/.test(l2.trim())) return parseXYZ(text, fileName);
    }
    return parsePOSCAR(text, fileName);
  }

  // POSCAR site i is atoms[poscarOrder(atoms)[i]] (POSCAR groups the sites by species).
  function poscarOrder(atoms) {
    return Array.from(getSpeciesOrder(atoms).values()).flat().map(a => a.origIdx);
  }

  // Group atoms by element preserving order
  function getSpeciesOrder(atoms) {
    const map = new Map();
    atoms.forEach((a, idx) => {
      if (!map.has(a.el)) map.set(a.el, []);
      map.get(a.el).push({ ...a, origIdx: idx });
    });
    return map;
  }

  function generatePOSCAR() {
    const s = state.structure;
    if (!s) return '';
    const spMap = getSpeciesOrder(s.atoms);
    const species = Array.from(spMap.keys());
    const counts = species.map(k => spMap.get(k).length);
    const fmt = (n) => (n >= 0 ? ' ' : '') + n.toFixed(9);
    const lines = [
      s.name || 'VESTA-Web VASP Structure',
      '1.000000000',
      ...s.lattice.map(r => '  ' + r.map(fmt).join('  ')),
      '  ' + species.join('  '),
      '  ' + counts.join('  ')
    ];
    if (s.selectiveDynamics) lines.push('Selective dynamics');
    lines.push(state.poscarCoord);
    for (const el of species) {
      for (const a of spMap.get(el)) {
        const c = state.poscarCoord === 'Cartesian' ? fracToCart(a.frac, s.lattice) : a.frac;
        let row = '  ' + c.map(fmt).join('  ');
        if (s.selectiveDynamics) {
          row += '  ' + a.sel.map(b => b ? 'T' : 'F').join(' ');
        }
        lines.push(row);
      }
    }
    return lines.join('\n') + '\n';
  }

  function generateCIF() {
    const s = state.structure;
    const p = getLatticeParams(s.lattice);
    const lines = [
      'data_vesta_web_vasp',
      `_cell_length_a   ${p.a.toFixed(6)}`,
      `_cell_length_b   ${p.b.toFixed(6)}`,
      `_cell_length_c   ${p.c.toFixed(6)}`,
      `_cell_angle_alpha ${p.alpha.toFixed(4)}`,
      `_cell_angle_beta  ${p.beta.toFixed(4)}`,
      `_cell_angle_gamma ${p.gamma.toFixed(4)}`,
      `_space_group_name_H-M_alt '${s.cifSG || 'P 1'}'`,
      'loop_',
      '_atom_site_label',
      '_atom_site_type_symbol',
      '_atom_site_fract_x',
      '_atom_site_fract_y',
      '_atom_site_fract_z',
      '_atom_site_occupancy'
    ];
    // Labels: the ones set in the structure parameters table or read from a CIF, else El + a number per element.
    const seen = new Map();
    const used = new Set(s.atoms.map(a => a.label).filter(Boolean));
    s.atoms.forEach((a) => {
      let label = a.label;
      if (!label) {
        let n = seen.get(a.el) || 0;
        do { n++; } while (used.has(`${a.el}${n}`));
        seen.set(a.el, n);
        label = `${a.el}${n}`;
      }
      const occ = typeof a.occ === 'number' && a.occ < 1 ? a.occ : 1;
      lines.push(`${label} ${a.el} ${a.frac[0].toFixed(6)} ${a.frac[1].toFixed(6)} ${a.frac[2].toFixed(6)} ${occ.toFixed(4)}`);
    });
    return lines.join('\n') + '\n';
  }

  function fmtMagNum(x) {
    if (Math.abs(x) < 1e-4) return '0.0';
    return Math.abs(x - Math.round(x)) < 1e-3 ? String(Math.round(x)) : x.toFixed(2);
  }

  function generateMAGMOMString() {
    const s = state.structure;
    if (!s || s.atoms.length === 0) return '';
    const spMap = getSpeciesOrder(s.atoms);
    const blocks = [];

    for (const list of spMap.values()) {
      if (state.magMode === 'noncollinear') {
        blocks.push(list.map(a => `${fmtMagNum(a.mag[0])} ${fmtMagNum(a.mag[1])} ${fmtMagNum(a.mag[2])}`).join('  '));
      } else {
        const vals = list.map(a => Number(a.mag[2].toFixed(3)));
        const allZero = vals.every(v => Math.abs(v) < 1e-4);
        if (allZero) {
          blocks.push(vals.length > 1 ? `${vals.length}*0.0` : '0.0');
        } else if (vals.length <= 8) {
          // Explicit per-atom order for small magnetic sublattices (matches VASP INCAR.scf style!)
          blocks.push(vals.map(fmtMagNum).join(' '));
        } else {
          // Run-length compressed for large supercells
          const runs = [];
          let cur = vals[0], cnt = 1;
          for (let i=1; i<vals.length; i++) {
            if (Math.abs(vals[i] - cur) < 1e-4) cnt++;
            else { runs.push(cnt > 1 ? `${cnt}*${fmtMagNum(cur)}` : fmtMagNum(cur)); cur = vals[i]; cnt = 1; }
          }
          runs.push(cnt > 1 ? `${cnt}*${fmtMagNum(cur)}` : fmtMagNum(cur));
          blocks.push(runs.join(' '));
        }
      }
    }
    return 'MAGMOM = ' + blocks.join('   ');
  }

  // =========================================================================
  // 6. CLIENT-SIDE SYMMETRY & SPACE GROUP ANALYZER
  // =========================================================================
  function analyzeSymmetry(tol = 0.02) {
    const s = state.structure;
    const L = s.lattice;
    const G = matMul3(L, matT3(L)); // metric tensor
    const latTol = Math.max(0.05, tol * 3);

    // 1. Find all integer unimodular matrices R with entries in {-1,0,1} preserving metric G
    const colCands = [[],[],[]];
    for (let k=0; k<3; k++) {
      const targetLen = G[k][k];
      for (let a=-1; a<=1; a++) for (let b=-1; b<=1; b++) for (let c=-1; c<=1; c++) {
        if (a===0 && b===0 && c===0) continue;
        const v = [a,b,c];
        // v * G * v^T
        let len2 = 0;
        for (let i=0;i<3;i++) for (let j=0;j<3;j++) len2 += v[i]*G[i][j]*v[j];
        if (Math.abs(len2 - targetLen) <= latTol * Math.sqrt(targetLen) + 0.02) {
          colCands[k].push(v);
        }
      }
    }
    const latOps = [];
    for (const r0 of colCands[0]) {
      for (const r1 of colCands[1]) {
        let g01 = 0;
        for (let i=0;i<3;i++) for (let j=0;j<3;j++) g01 += r0[i]*G[i][j]*r1[j];
        if (Math.abs(g01 - G[0][1]) > latTol * Math.sqrt(G[0][0]*G[1][1]) + 0.02) continue;
        for (const r2 of colCands[2]) {
          const R = [r0, r1, r2];
          const det = matDet3(R);
          if (Math.abs(det) !== 1) continue;
          let g02 = 0, g12 = 0;
          for (let i=0;i<3;i++) for (let j=0;j<3;j++) {
            g02 += r0[i]*G[i][j]*r2[j];
            g12 += r1[i]*G[i][j]*r2[j];
          }
          if (Math.abs(g02 - G[0][2]) > latTol * Math.sqrt(G[0][0]*G[2][2]) + 0.02) continue;
          if (Math.abs(g12 - G[1][2]) > latTol * Math.sqrt(G[1][1]*G[2][2]) + 0.02) continue;
          latOps.push(R);
        }
      }
    }

    // 2. Test translations for each lattice rotation R
    const spMap = getSpeciesOrder(s.atoms);
    let minSp = null, minList = null;
    for (const [el, list] of spMap.entries()) {
      if (!minList || list.length < minList.length) { minSp = el; minList = list; }
    }
    const refAtom = minList[0];
    const verifiedOps = [];
    const rotMulVec = (R, f) => [
      R[0][0]*f[0] + R[1][0]*f[1] + R[2][0]*f[2],
      R[0][1]*f[0] + R[1][1]*f[1] + R[2][1]*f[2],
      R[0][2]*f[0] + R[1][2]*f[1] + R[2][2]*f[2]
    ];

    for (const R of latOps) {
      const rf0 = rotMulVec(R, refAtom.frac);
      for (const cand of minList) {
        const t = [wrap01(cand.frac[0] - rf0[0]), wrap01(cand.frac[1] - rf0[1]), wrap01(cand.frac[2] - rf0[2])];
        let allMatch = true;
        for (let i=0; i<s.atoms.length; i++) {
          const ai = s.atoms[i];
          const rf = rotMulVec(R, ai.frac);
          const mapped = [wrap01(rf[0]+t[0]), wrap01(rf[1]+t[1]), wrap01(rf[2]+t[2])];
          let found = false;
          for (let j=0; j<s.atoms.length; j++) {
            if (s.atoms[j].el === ai.el && pbcDist(mapped, s.atoms[j].frac, L) <= tol) { found = true; break; }
          }
          if (!found) { allMatch = false; break; }
        }
        if (allMatch) {
          verifiedOps.push({ R, t });
        }
      }
    }

    // 3. Extract point group, inversion, centering, and crystal system
    const uniqueRKey = new Set();
    const pgOps = [];
    let hasInversion = false;
    let pureTranslations = [];
    for (const op of verifiedOps) {
      const key = op.R.flat().join(',');
      if (!uniqueRKey.has(key)) { uniqueRKey.add(key); pgOps.push(op.R); }
      if (key === '-1,0,0,0,-1,0,0,0,-1') hasInversion = true;
      if (key === '1,0,0,0,1,0,0,0,1') pureTranslations.push(op.t);
    }

    // Rotation order analysis on pgOps
    const orders = { 1:0, 2:0, 3:0, 4:0, 6:0, '-1':0, '-2':0, '-3':0, '-4':0, '-6':0 };
    for (const R of pgOps) {
      const det = matDet3(R);
      const tr = R[0][0] + R[1][1] + R[2][2];
      const properTr = det * tr;
      let ord = 1;
      if (properTr === 3) ord = 1;
      else if (properTr === -1) ord = 2;
      else if (properTr === 0) ord = 3;
      else if (properTr === 1) ord = 4;
      else if (properTr === 2) ord = 6;
      const k = det > 0 ? String(ord) : String(-ord);
      if (orders[k] !== undefined) orders[k]++;
    }

    let system = 'Triclinic', pg = hasInversion ? '-1' : '1';
    const n3 = orders['3'] + orders['-3'];
    const n4 = orders['4'] + orders['-4'];
    const n6 = orders['6'] + orders['-6'];
    const n2 = orders['2'] + orders['-2'];
    if (n3 >= 8) {
      system = 'Cubic';
      if (pgOps.length === 48) pg = 'm-3m';
      else if (pgOps.length === 24) pg = hasInversion ? 'm-3' : (n4 > 0 ? '432' : '-43m');
      else pg = '23';
    } else if (n6 > 0) {
      system = 'Hexagonal';
      if (pgOps.length === 24) pg = '6/mmm';
      else if (pgOps.length === 12) pg = hasInversion ? '6/m' : (orders['-6'] > 0 ? '-6m2' : (orders['-2'] > 0 ? '6mm' : '622'));
      else pg = orders['-6'] > 0 ? '-6' : '6';
    } else if (n4 > 0) {
      system = 'Tetragonal';
      if (pgOps.length === 16) pg = '4/mmm';
      else if (pgOps.length === 8) pg = hasInversion ? '4/m' : (orders['-4'] > 0 ? '-42m' : (orders['-2'] > 0 ? '4mm' : '422'));
      else pg = orders['-4'] > 0 ? '-4' : '4';
    } else if (n3 > 0) {
      system = 'Trigonal';
      if (pgOps.length === 12) pg = '-3m';
      else if (pgOps.length === 6) pg = hasInversion ? '-3' : (orders['-2'] > 0 ? '3m' : '32');
      else pg = '3';
    } else if (n2 >= 3) {
      system = 'Orthorhombic';
      if (pgOps.length === 8) pg = 'mmm';
      else pg = orders['-2'] > 0 ? 'mm2' : '222';
    } else if (n2 >= 1) {
      system = 'Monoclinic';
      if (pgOps.length === 4) pg = '2/m';
      else pg = orders['-2'] > 0 ? 'm' : '2';
    }

    // Bravais centering detection
    let centering = 'P';
    if (pureTranslations.length === 4) centering = 'F';
    else if (pureTranslations.length === 3) centering = 'R';
    else if (pureTranslations.length === 2) {
      const t = pureTranslations.find(v => vNorm(v) > 0.1) || [0,0,0];
      const nearHalf = (x) => Math.abs(x - 0.5) < 0.08;
      if (nearHalf(t[0]) && nearHalf(t[1]) && nearHalf(t[2])) centering = 'I';
      else if (nearHalf(t[0]) && nearHalf(t[1])) centering = 'C';
      else if (nearHalf(t[1]) && nearHalf(t[2])) centering = 'A';
      else centering = 'B';
    }

    // Equivalent atom orbits (Wyckoff-like grouping)
    const visited = new Array(s.atoms.length).fill(false);
    const orbits = [];
    for (let i=0; i<s.atoms.length; i++) {
      if (visited[i]) continue;
      const members = new Set([i]);
      const ai = s.atoms[i];
      for (const op of verifiedOps) {
        const rf = rotMulVec(op.R, ai.frac);
        const mapped = [wrap01(rf[0]+op.t[0]), wrap01(rf[1]+op.t[1]), wrap01(rf[2]+op.t[2])];
        for (let j=0; j<s.atoms.length; j++) {
          if (s.atoms[j].el === ai.el && pbcDist(mapped, s.atoms[j].frac, L) <= tol) {
            members.add(j);
          }
        }
      }
      members.forEach(idx => visited[idx] = true);
      orbits.push({ el: ai.el, mult: members.size, repIdx: i, repFrac: ai.frac, indices: Array.from(members) });
    }

    // k-path key
    let kpathKey = system;
    if (system === 'Cubic') kpathKey = centering === 'F' ? 'Cubic-F' : (centering === 'I' ? 'Cubic-I' : 'Cubic-P');
    else if (system === 'Trigonal') kpathKey = 'Hexagonal';

    // Detect nonsymmorphic screw/glide & map to International Tables Space Group (#1-230)
    const isFracShift = (v) => v.some(c => {
      const m = wrap01(c);
      return m > 0.05 && m < 0.95;
    });
    const hasQuarter = verifiedOps.some(op => op.t.some(c => Math.abs(wrap01(c) - 0.25) < 0.04 || Math.abs(wrap01(c) - 0.75) < 0.04));
    const hasHalfZ = verifiedOps.some(op => {
      const key = op.R.flat().join(',');
      return key !== '1,0,0,0,1,0,0,0,1' && Math.abs(wrap01(op.t[2]) - 0.5) < 0.04;
    });
    const hasNonSymm = verifiedOps.some(op => {
      const key = op.R.flat().join(',');
      if (key === '1,0,0,0,1,0,0,0,1') return false;
      // Check if t differs from every pure lattice translation
      return !pureTranslations.some(pt => Math.hypot(wrap01(op.t[0]-pt[0]), wrap01(op.t[1]-pt[1]), wrap01(op.t[2]-pt[2])) < 0.06);
    });

    const SG_TABLE = {
      'P|1': 'P1 (#1)', 'P|-1': 'P-1 (#2)',
      'P|2': 'P2 (#3)', 'C|2': 'C2 (#5)', 'P|m': 'Pm (#6)', 'C|m': 'Cm (#8)',
      'P|2/m': 'P2/m (#10)', 'C|2/m': 'C2/m (#12)',
      'P|222': 'P222 (#16)', 'C|222': 'C222 (#21)', 'F|222': 'F222 (#22)', 'I|222': 'I222 (#23)',
      'P|mm2': 'Pmm2 (#25)', 'C|mm2': 'Cmm2 (#35)', 'F|mm2': 'Fmm2 (#42)', 'I|mm2': 'Imm2 (#44)',
      'P|mmm': 'Pmmm (#47)', 'C|mmm': 'Cmmm (#65)', 'F|mmm': 'Fmmm (#69)', 'I|mmm': 'Immm (#71)',
      'P|4': 'P4 (#75)', 'I|4': 'I4 (#79)', 'P|-4': 'P-4 (#81)', 'I|-4': 'I-4 (#82)',
      'P|4/m': 'P4/m (#83)', 'I|4/m': 'I4/m (#87)', 'P|422': 'P422 (#89)', 'I|422': 'I422 (#97)',
      'P|4mm': 'P4mm (#99)', 'I|4mm': 'I4mm (#107)', 'P|-42m': 'P-42m (#111)', 'I|-42m': 'I-42m (#121)',
      'P|4/mmm': 'P4/mmm (#123)', 'I|4/mmm': 'I4/mmm (#139)',
      'P|3': 'P3 (#143)', 'R|3': 'R3 (#146)', 'P|-3': 'P-3 (#147)', 'R|-3': 'R-3 (#148)',
      'P|32': 'P321 (#150)', 'R|32': 'R32 (#155)', 'P|3m': 'P3m1 (#156)', 'R|3m': 'R3m (#160)',
      'P|-3m': 'P-3m1 (#164)', 'R|-3m': 'R-3m (#166)',
      'P|6': 'P6 (#168)', 'P|-6': 'P-6 (#174)', 'P|6/m': 'P6/m (#175)', 'P|622': 'P622 (#177)',
      'P|6mm': 'P6mm (#183)', 'P|-6m2': 'P-6m2 (#187)', 'P|6/mmm': 'P6/mmm (#191)',
      'P|23': 'P23 (#195)', 'F|23': 'F23 (#196)', 'I|23': 'I23 (#197)',
      'P|m-3': 'Pm-3 (#200)', 'F|m-3': 'Fm-3 (#202)', 'I|m-3': 'Im-3 (#204)',
      'P|432': 'P432 (#207)', 'F|432': 'F432 (#209)', 'I|432': 'I432 (#211)',
      'P|-43m': 'P-43m (#215)', 'F|-43m': 'F-43m (#216)', 'I|-43m': 'I-43m (#217)',
      'P|m-3m': 'Pm-3m (#221)', 'F|m-3m': 'Fm-3m (#225)', 'I|m-3m': 'Im-3m (#229)'
    };

    let autoSG = SG_TABLE[`${centering}|${pg}`] || `${centering}${pg}`;
    // Classify nonsymmorphic glide/screw signatures accurately (e.g. Pna2_1 #33 vs Pnma #62)
    const hasHalf = (x) => Math.abs(wrap01(x) - 0.5) < 0.05;
    if (hasNonSymm) {
      if (centering === 'F' && pg === 'm-3m' && hasQuarter) autoSG = 'Fd-3m (#227)';
      else if (centering === 'I' && pg === '4/mmm' && hasQuarter) autoSG = 'I4_1/amd (#141)';
      else if (centering === 'P' && pg === '6/mmm' && hasHalfZ) autoSG = 'P6_3/mmc (#194)';
      else if (centering === 'R' && pg === '-3m' && hasHalfZ) autoSG = 'R-3c (#167)';
      else if (centering === 'P' && pg === 'mm2') {
        // Inspect the 2-fold rotation axis and the two mirror/glide planes
        const rot2 = verifiedOps.find(op => matDet3(op.R) === 1 && (op.R[0][0]+op.R[1][1]+op.R[2][2]) === -1);
        const mirrors = verifiedOps.filter(op => matDet3(op.R) === -1 && (op.R[0][0]+op.R[1][1]+op.R[2][2]) === 1);
        const polarAxis = rot2 ? [0,1,2].find(k => rot2.R[k][k] === 1) : 2;
        const isScrew21 = rot2 && polarAxis !== undefined && hasHalf(rot2.t[polarAxis]);
        // Count how many axes have 0.5 glide shifts in the two mirror planes
        const glideTypes = mirrors.map(m => {
          const normAx = [0,1,2].find(k => m.R[k][k] === -1);
          const inPlaneAxes = [0,1,2].filter(k => k !== normAx);
          const shifted = inPlaneAxes.filter(k => hasHalf(m.t[k]));
          if (shifted.length === 2) return 'n';
          if (shifted.length === 1) return ['a','b','c'][shifted[0]];
          return 'm';
        });
        const hasN = glideTypes.includes('n');
        const hasAxialGlide = glideTypes.some(g => ['a','b','c'].includes(g));
        const hasPureM = glideTypes.includes('m');
        if (isScrew21 && hasN && hasAxialGlide) autoSG = 'Pna2₁ (#33)';
        else if (isScrew21 && hasN && hasPureM) autoSG = 'Pmn2₁ (#31)';
        else if (isScrew21 && glideTypes.filter(g => ['a','b','c'].includes(g)).length === 2) autoSG = 'Pca2₁ (#29)';
        else if (isScrew21 && hasPureM && hasAxialGlide) autoSG = 'Pmc2₁ (#26)';
        else if (!isScrew21 && hasAxialGlide) autoSG = 'Pba2 (#32)';
        else if (isScrew21) autoSG = 'Pna2₁ (#33)';
      } else if (centering === 'P' && pg === 'mmm') {
        const mirrors = verifiedOps.filter(op => matDet3(op.R) === -1 && (op.R[0][0]+op.R[1][1]+op.R[2][2]) === 1);
        const gTypes = mirrors.map(m => {
          const normAx = [0,1,2].find(k => m.R[k][k] === -1);
          const inPlane = [0,1,2].filter(k => k !== normAx);
          const shifted = inPlane.filter(k => hasHalf(m.t[k]));
          return shifted.length === 2 ? 'n' : (shifted.length === 1 ? 'g' : 'm');
        });
        if (gTypes.filter(g => g === 'g').length === 3) autoSG = 'Pbca (#61)';
        else if (gTypes.filter(g => g === 'n').length === 2) autoSG = 'Pnnm (#58)';
        else autoSG = 'Pnma (#62)';
      } else if (centering === 'P' && pg === '222') {
        autoSG = 'P2₁2₁2₁ (#19)';
      } else if (centering === 'C' && pg === 'mmm' && hasHalfZ) autoSG = 'Cmcm (#63)';
      else if (centering === 'P' && pg === '2/m') autoSG = 'P2₁/c (#14)';
      else if (centering === 'C' && pg === '2/m') autoSG = 'C2/c (#15)';
    }

    // Format symmetry operations in Jones faithful (x, y, z) notation
    const fmtFracNum = (v) => {
      const m = wrap01(v);
      const fracs = [[0,''],[1/6,'+1/6'],[1/4,'+1/4'],[1/3,'+1/3'],[1/2,'+1/2'],[2/3,'+2/3'],[3/4,'+3/4'],[5/6,'+5/6']];
      for (const [val, str] of fracs) if (Math.abs(m - val) < 0.03) return str;
      return '+' + m.toFixed(3);
    };
    const fmtOp = ({ R, t }) => {
      const vars = ['x','y','z'];
      return [0,1,2].map(col => {
        let expr = '';
        for (let row=0; row<3; row++) {
          const c = R[row][col];
          if (c === 1) expr += (expr ? '+' : '') + vars[row];
          else if (c === -1) expr += '-' + vars[row];
        }
        return (expr || '0') + fmtFracNum(t[col]);
      }).join(', ');
    };
    const jonesOps = verifiedOps.map(fmtOp);

    // Enrich orbits with site-symmetry order & Wyckoff letter
    orbits.forEach((o, idx) => {
      o.wyckoff = `${o.mult}× (${o.el}${idx + 1})`;
      o.siteSymOrder = Math.max(1, Math.round(verifiedOps.length / o.mult));
      o.repCart = fracToCart(o.repFrac, L);
    });

    const estSG = s.cifSG ? s.cifSG : autoSG;
    state.symmetryResult = {
      system, centering, pg, estSG, nOps: verifiedOps.length,
      nPg: pgOps.length, hasInversion, orbits, kpathKey, jonesOps
    };
    return state.symmetryResult;
  }

  // =========================================================================
  // 6B. RELAXED CONTCAR STRUCTURAL ANALYZER (Hoppe ECoN, Distortion, Bonds, XRD)
  // =========================================================================
  const ANION_SET = new Set(['O','S','Se','Te','F','Cl','Br','I','N','P','As','C','H']);

  function computeSiteECoN(atomIdx) {
    const s = state.structure;
    const L = s.lattice;
    const ai = s.atoms[atomIdx];
    const ri = getElInfo(ai.el).r;
    const isCenterAnion = ANION_SET.has(ai.el);
    const structHasAnions = s.atoms.some(a => ANION_SET.has(a.el));
    const structHasCations = s.atoms.some(a => !ANION_SET.has(a.el));

    const neighbors = [];
    for (let j=0; j<s.atoms.length; j++) {
      const aj = s.atoms[j];
      // In ionic/oxide/halide crystals, restrict cation ECoN/polyhedra to anion ligands (and vice versa), matching VESTA
      if (structHasAnions && structHasCations) {
        if (!isCenterAnion && !ANION_SET.has(aj.el)) continue;
        if (isCenterAnion && ANION_SET.has(aj.el)) continue;
      }
      const rSum = ri + getElInfo(aj.el).r;
      const maxCut = Math.max(3.6, rSum * 1.55);
      for (let ix=-1; ix<=1; ix++) for (let iy=-1; iy<=1; iy++) for (let iz=-1; iz<=1; iz++) {
        if (j === atomIdx && ix === 0 && iy === 0 && iz === 0) continue;
        const df = [aj.frac[0]-ai.frac[0]+ix, aj.frac[1]-ai.frac[1]+iy, aj.frac[2]-ai.frac[2]+iz];
        const dr = fracToCart(df, L);
        const d = vNorm(dr);
        if (d > 0.4 && d <= maxCut) {
          neighbors.push({ el: aj.el, d, dr, isBond: d <= rSum * Math.max(state.bondCutoff, 1.25) });
        }
      }
    }
    neighbors.sort((a,b) => a.d - b.d);
    if (neighbors.length === 0) return { econ: 0, cn: 0, lAvg: 0, lMin: 0, lMax: 0, distortion: 0, polyVol: 0, bonded: [] };

    // Hoppe (1979) iterative Effective Coordination Number (ECoN)
    let lAvg = neighbors[0].d;
    for (let iter=0; iter<30; iter++) {
      let num = 0, den = 0;
      for (const nb of neighbors) {
        const w = Math.exp(1 - Math.pow(nb.d / lAvg, 6));
        num += nb.d * w;
        den += w;
      }
      if (den > 1e-12) lAvg = num / den;
    }
    let econ = 0;
    const weightedBonded = [];
    for (const nb of neighbors) {
      const w = Math.exp(1 - Math.pow(nb.d / lAvg, 6));
      econ += w;
      if (w >= 0.05) weightedBonded.push(nb);
    }

    const bonded = weightedBonded.length > 0 ? weightedBonded : neighbors.filter(nb => nb.isBond);
    const refList = bonded.length > 0 ? bonded : neighbors.slice(0, Math.max(1, Math.round(econ)));
    const meanB = refList.reduce((acc, x) => acc + x.d, 0) / refList.length;
    const distortion = refList.reduce((acc, x) => acc + Math.abs(x.d - meanB), 0) / (refList.length * (meanB || 1));

    // Exact Polyhedral Volume via unique outward planes (avoids coplanar double-counting)
    let polyVol = 0;
    if (refList.length >= 4 && refList.length <= 16) {
      const pts = refList.map(b => b.dr);
      const faces = buildConvexHullFaces(pts);
      const planeMap = new Map();
      const center = pts.reduce((acc, p) => vAdd(acc, p), [0,0,0]).map(x => x / pts.length);
      faces.forEach(([a,b,c]) => {
        let nrm = vCross(vSub(pts[b], pts[a]), vSub(pts[c], pts[a]));
        const nl = vNorm(nrm);
        if (nl < 1e-6) return;
        nrm = vScale(nrm, 1 / nl);
        if (vDot(nrm, vSub(pts[a], center)) < 0) nrm = vScale(nrm, -1);
        const dist = vDot(nrm, pts[a]);
        const key = `${nrm[0].toFixed(2)},${nrm[1].toFixed(2)},${nrm[2].toFixed(2)},${dist.toFixed(2)}`;
        if (!planeMap.has(key)) planeMap.set(key, { nrm, dist, verts: new Set() });
        const entry = planeMap.get(key);
        entry.verts.add(a); entry.verts.add(b); entry.verts.add(c);
      });
      for (const { nrm, dist, verts } of planeMap.values()) {
        const vArr = Array.from(verts).map(idx => pts[idx]);
        if (vArr.length < 3) continue;
        // Project polygon vertices onto plane 2D basis and compute exact polygon area
        const fCenter = vArr.reduce((acc, p) => vAdd(acc, p), [0,0,0]).map(x => x / vArr.length);
        const uAxis = vUnit(vSub(vArr[0], fCenter));
        const vAxis = vCross(nrm, uAxis);
        vArr.sort((p1, p2) => {
          const a1 = Math.atan2(vDot(vSub(p1, fCenter), vAxis), vDot(vSub(p1, fCenter), uAxis));
          const a2 = Math.atan2(vDot(vSub(p2, fCenter), vAxis), vDot(vSub(p2, fCenter), uAxis));
          return a1 - a2;
        });
        let area = 0;
        for (let k=1; k<vArr.length-1; k++) {
          area += 0.5 * vNorm(vCross(vSub(vArr[k], vArr[0]), vSub(vArr[k+1], vArr[0])));
        }
        polyVol += Math.abs(dist) * area / 3.0;
      }
    }
    const bvs = computeSiteBVS(ai.el, neighbors);
    return {
      econ, cn: refList.length, lAvg: meanB, lMin: refList[0].d, lMax: refList[refList.length-1].d,
      distortion, polyVol, bonded: refList, bvs
    };
  }

  function computePairwiseNNBonds() {
    const s = state.structure;
    const L = s.lattice;
    const pairs = new Map();
    for (let i=0; i<s.atoms.length; i++) {
      const ai = s.atoms[i];
      for (let j=i; j<s.atoms.length; j++) {
        const aj = s.atoms[j];
        const key = [ai.el, aj.el].sort().join('–');
        let best = Infinity;
        for (let ix=-1; ix<=1; ix++) for (let iy=-1; iy<=1; iy++) for (let iz=-1; iz<=1; iz++) {
          if (i === j && ix === 0 && iy === 0 && iz === 0) continue;
          const df = [aj.frac[0]-ai.frac[0]+ix, aj.frac[1]-ai.frac[1]+iy, aj.frac[2]-ai.frac[2]+iz];
          const d = vNorm(fracToCart(df, L));
          if (d > 0.4 && d < best) best = d;
        }
        if (isFinite(best)) {
          if (!pairs.has(key) || best < pairs.get(key)) pairs.set(key, best);
        }
      }
    }
    return Array.from(pairs.entries()).map(([pair, d]) => ({ pair, d })).sort((a,b) => a.d - b.d);
  }

  // Powder XRD from the site's tested calculator (D-140: src/lib/crystal/xrd.ts, golden-tested against pymatgen,
  // S-034, S-180). Cu K-alpha1 (1.54056 A), no temperature factor, full occupancy. Peaks of 1.5 % or more are listed.
  const XRD_LAMBDA = 1.54056;
  function computeSimulatedXRD(maxTwoTheta = 80) {
    const s = state.structure;
    if (!window.SiteBridge || !window.SiteBridge.xrd) return [];
    const peaks = window.SiteBridge.xrd({ lattice: s.lattice, species: s.atoms.map((a) => a.el), frac: s.atoms.map((a) => a.frac) }, XRD_LAMBDA, maxTwoTheta);
    return peaks
      .filter((p) => p.twoTheta >= 5 && p.intensity >= 1.5)
      .map((p) => ({ twoTheta: p.twoTheta, d: p.d, relI: p.intensity, h: p.families[0].hkl[0], k: p.families[0].hkl[1], l: p.families[0].hkl[2], mult: p.families.reduce((a, f) => a + f.multiplicity, 0) }));
  }

  function buildFullContcarReportText(format = 'md') {
    const s = state.structure;
    const p = getLatticeParams(s.lattice);
    const sym = state.symmetryResult || analyzeSymmetry();
    const spMap = getSpeciesOrder(s.atoms);
    const formula = Array.from(spMap.entries()).map(([el, list]) => `${el}${list.length > 1 ? list.length : ''}`).join('');
    const totalMass = s.atoms.reduce((sum, a) => sum + getElInfo(a.el).mass, 0);
    const density = p.vol > 1e-6 ? (totalMass / (p.vol * 0.602214076)) : 0;
    const econRows = sym.orbits.map(o => ({ o, ec: computeSiteECoN(o.repIdx) }));

    if (format === 'latex') {
      const bs = '\\';
      const rows = econRows.map(({ o, ec }) =>
        `${o.el} & ${o.wyckoff} & ${o.repFrac[0].toFixed(4)} & ${o.repFrac[1].toFixed(4)} & ${o.repFrac[2].toFixed(4)} & ${ec.econ.toFixed(2)} & ${ec.lAvg.toFixed(3)} ${bs}${bs}`
      ).join('\n');
      return [
        `${bs}begin{table}[h]`,
        `${bs}centering`,
        `${bs}caption{Relaxed VASP structural parameters for ${formula} (${sym.estSG}, $a=${p.a.toFixed(3)}$~${bs}AA, $b=${p.b.toFixed(3)}$~${bs}AA, $c=${p.c.toFixed(3)}$~${bs}AA, $V=${p.vol.toFixed(2)}$~${bs}AA$^3$).}`,
        `${bs}begin{tabular}{lcccccc}`,
        `${bs}hline`,
        `Atom & Wyckoff & $x$ & $y$ & $z$ & ECoN & $${bs}bar{l}$ (${bs}AA) ${bs}${bs}`,
        `${bs}hline`,
        rows,
        `${bs}hline`,
        `${bs}end{tabular}`,
        `${bs}end{table}`
      ].join('\n');
    }

    const lines = [
      `=== VESTA-Web Relaxed CONTCAR Structural Report ===`,
      `Structure:       ${s.name}`,
      `Formula:         ${formula} (${s.atoms.length} atoms)`,
      `Space Group:     ${sym.estSG}  |  Point Group: ${sym.pg}  |  System: ${sym.system} (${sym.centering})`,
      `Symmetry Ops:    ${sym.nOps} (${sym.hasInversion ? 'Centrosymmetric' : 'Non-centrosymmetric'})`,
      `Lattice (Å, °):  a=${p.a.toFixed(4)}, b=${p.b.toFixed(4)}, c=${p.c.toFixed(4)}, α=${p.alpha.toFixed(2)}, β=${p.beta.toFixed(2)}, γ=${p.gamma.toFixed(2)}`,
      `Volume / Density: V=${p.vol.toFixed(3)} Å³ (${(p.vol/s.atoms.length).toFixed(3)} Å³/atom), ρ=${density.toFixed(3)} g/cm³, c/a=${(p.c/p.a).toFixed(4)}`,
      '',
      '--- Wyckoff Positions & Hoppe Effective Coordination Number (ECoN) ---',
      'Site   El   Frac (x, y, z)                 ECoN   CN   l_avg(Å)  Distort(D)  V_poly(Å³)'
    ];
    econRows.forEach(({ o, ec }) => {
      lines.push(
        `${o.wyckoff.padEnd(6)} ${o.el.padEnd(4)} (${o.repFrac.map(x=>x.toFixed(4)).join(', ')})  ` +
        `${ec.econ.toFixed(2).padStart(5)}  ${String(ec.cn).padStart(2)}   ${ec.lAvg.toFixed(4).padStart(7)}   ${ec.distortion.toFixed(5)}    ${ec.polyVol.toFixed(2)}`
      );
    });
    const nnPairs = computePairwiseNNBonds();
    lines.push('', '--- Shortest PBC Pair Distances ---');
    nnPairs.forEach(x => lines.push(`  ${x.pair.padEnd(8)} : ${x.d.toFixed(4)} Å`));
    let xrd = [];
    try { xrd = computeSimulatedXRD(); } catch (e) { lines.push('', `Powder XRD not computed: ${e.message}`); }
    lines.push('', '--- Simulated Powder XRD Peaks (Cu Kα1, λ = 1.54056 Å, no temperature factor) ---', '  2θ (°)    d_hkl (Å)   (h  k  l)   Rel. Int (%)');
    xrd.slice(0, 12).forEach(pk => {
      lines.push(`  ${pk.twoTheta.toFixed(2).padStart(6)}    ${pk.d.toFixed(4).padStart(8)}    (${pk.h},${pk.k},${pk.l})`.padEnd(36) + `${pk.relI.toFixed(1).padStart(6)}%`);
    });
    return lines.join('\n') + '\n';
  }

  // =========================================================================
  // 7. THREE.JS 3D CRYSTALLOGRAPHY RENDERING ENGINE
  // =========================================================================
  const container = document.getElementById('three-container');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const perspCam = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
  const orthoCam = new THREE.OrthographicCamera(-10, 10, 10, -10, -200, 500);
  let activeCam = orthoCam;

  // VESTA-style lighting: glossy Phong spheres with a crisp white highlight. A soft ambient fill keeps the
  // far side readable, a key light from the upper left of the view gives the shading and the highlight,
  // and a weak fill from the lower right lifts the shadowed side. The directional lights follow the
  // camera (placeLights), so the lit side stays the same as the structure turns, as in VESTA.
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dirLight1 = new THREE.DirectionalLight(0xffffff, 2.0);
  scene.add(dirLight1);
  const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.35);
  scene.add(dirLight2);
  const KEY_DIR = new THREE.Vector3(-0.5, 0.65, 0.8).normalize();
  const FILL_DIR = new THREE.Vector3(0.6, -0.45, 0.5).normalize();
  function placeLights() {
    dirLight1.position.copy(KEY_DIR).applyQuaternion(activeCam.quaternion);
    dirLight2.position.copy(FILL_DIR).applyQuaternion(activeCam.quaternion);
  }
  /** One glossy material, as VESTA draws atoms, bonds and arrows. */
  function glossy(color, extra) {
    return new THREE.MeshPhongMaterial(Object.assign({
      color: new THREE.Color(color),
      specular: 0x7a7a7a,
      shininess: 70
    }, extra || {}));
  }

  // Custom Smooth Trackball / Orbit Camera State
  const camState = {
    target: new THREE.Vector3(0,0,0),
    quat: new THREE.Quaternion(),
    dist: 18,
    orthoSize: 7.5
  };
  function updateCameraTransform() {
    invalidate();
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    renderer.setSize(w, h, false);

    const offset = new THREE.Vector3(0, 0, camState.dist).applyQuaternion(camState.quat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camState.quat);

    perspCam.aspect = aspect;
    perspCam.fov = state.fov;
    perspCam.position.copy(camState.target).add(offset);
    perspCam.up.copy(up);
    perspCam.lookAt(camState.target);
    perspCam.updateProjectionMatrix();

    orthoCam.left = -camState.orthoSize * aspect;
    orthoCam.right = camState.orthoSize * aspect;
    orthoCam.top = camState.orthoSize;
    orthoCam.bottom = -camState.orthoSize;
    orthoCam.position.copy(camState.target).add(offset);
    orthoCam.up.copy(up);
    orthoCam.lookAt(camState.target);
    orthoCam.updateProjectionMatrix();

    activeCam = state.isOrtho ? orthoCam : perspCam;
    drawAxesGizmo();
    updateProjectedLabels();
  }

  function setCameraViewDirection(dirVec, upHint) {
    const z = new THREE.Vector3(...dirVec).normalize();
    let up = new THREE.Vector3(...(upHint || [0,1,0])).normalize();
    if (Math.abs(z.dot(up)) > 0.96) up = new THREE.Vector3(1, 0, 0);
    const x = new THREE.Vector3().crossVectors(up, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z);
    camState.quat.setFromRotationMatrix(m);
    updateCameraTransform();
  }

  function fitCameraToStructure() {
    if (!state.structure) return;
    const L = state.structure.lattice;
    const center = fracToCart([0.5, 0.5, 0.5], L);
    camState.target.set(center[0], center[1], center[2]);
    const diag = Math.max(
      vNorm(vAdd(vAdd(L[0], L[1]), L[2])),
      vNorm(L[0]), vNorm(L[1]), vNorm(L[2])
    );
    const span = Math.max(4, diag * 0.85);
    // Portrait viewports (phones, narrow panels) are limited by width, so widen the fit by the aspect ratio.
    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const portrait = Math.min(1, aspect);
    camState.orthoSize = (span * 0.92) / portrait;
    camState.dist = (span * 2.8) / portrait;
    updateCameraTransform();
  }

  // Render Cache for Raycasting & Labels
  let displayedAtoms = []; // { origIdx, el, frac, cart, mag, mesh }
  const atomMeshes = [];
  const sphereGeo = new THREE.SphereGeometry(1, 40, 30);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
  const coneGeo = new THREE.ConeGeometry(1, 1, 24);

  function clearGroup(g) {
    while (g.children.length > 0) {
      const obj = g.children[0];
      g.remove(obj);
      if (obj.geometry && obj.geometry !== sphereGeo && obj.geometry !== cylGeo && obj.geometry !== coneGeo) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    }
  }

  // Simple 3D Convex Hull for small coordination polyhedra (4..12 vertices)
  function buildConvexHullFaces(pts) {
    const n = pts.length;
    if (n < 4) return [];
    const faces = [];
    const center = pts.reduce((acc, p) => vAdd(acc, p), [0,0,0]).map(x => x / n);
    for (let i=0; i<n; i++) {
      for (let j=i+1; j<n; j++) {
        for (let k=j+1; k<n; k++) {
          let normal = vCross(vSub(pts[j], pts[i]), vSub(pts[k], pts[i]));
          const nl = vNorm(normal);
          if (nl < 1e-6) continue;
          normal = vScale(normal, 1/nl);
          // Orient outward from center
          let a = i, b = j, c = k;
          if (vDot(normal, vSub(pts[i], center)) < 0) {
            normal = vScale(normal, -1);
            b = k; c = j;
          }
          let allInside = true;
          for (let m=0; m<n; m++) {
            if (m===i || m===j || m===k) continue;
            if (vDot(normal, vSub(pts[m], pts[a])) > 0.04) { allInside = false; break; }
          }
          if (allInside) faces.push([a, b, c]);
        }
      }
    }
    return faces;
  }

  // Bond rule for a pair of elements (D-141). A rule from the Bonds table (either order) wins; otherwise two atoms
  // bond when 0.35 A < d <= (r_A + r_B) x the bond cutoff factor, with the covalent radii of the element table.
  function bondRange(elA, elB) {
    const r = state.bondRules.find((x) => (x.a === elA && x.b === elB) || (x.a === elB && x.b === elA));
    if (r) return [r.min, r.max];
    return [0.35, (getElInfo(elA).r + getElInfo(elB).r) * state.bondCutoff];
  }
  const bonded = (elA, elB, d) => { const [lo, hi] = bondRange(elA, elB); return d > Math.max(lo, 1e-3) && d <= hi; };

  // Unit direction of the arrow drawn for a moment, in Cartesian components. Collinear moments (along z) are tilted
  // by vecTiltDeg (default 45 degrees) toward [-1,1,0] so they stay clear of the [100]/[010]/[001] bonds and are seen
  // broadside. The .mcif export uses the same direction, so VESTA draws what the Builder draws (D-137).
  function arrowDir(mag) {
    const n = Math.hypot(mag[0], mag[1], mag[2]) || 1;
    const d = [mag[0] / n, mag[1] / n, mag[2] / n];
    if (state.vecTiltDeg > 0 && state.magMode === 'collinear' && Math.abs(d[0]) < 1e-4 && Math.abs(d[1]) < 1e-4) {
      const sign = d[2] >= 0 ? 1 : -1;
      const rad = state.vecTiltDeg * Math.PI / 180;
      const s = Math.sin(rad) * Math.SQRT1_2;
      return [-sign * s, sign * s, sign * Math.cos(rad)];
    }
    return d;
  }
  // The ordering last built in the magnetic panel, kept with a fingerprint of the moments it set: it names the
  // .mcif only while the moments are still the ones it built.
  const momentSig = () => (state.structure ? state.structure.atoms.map((a) => a.mag.map((x) => x.toFixed(3)).join(',')).join(';') : '');
  let magTag = null;

  const sceneOverlays = [];
  // Atoms drawn as ellipsoids (D-169): a function of the atom index giving { axes, radii } or null for a ball.
  let atomShape = null;
  // Asymmetric unit view (symmetryTools.ts, D-146): draw only these atoms, one copy each in the cell. It holds while
  // the atom count is the one it was set for; any edit that changes the count drops it.
  let atomFilter = null;
  // Per-atom style (D-150, VESTA's style of one site): an atom may carry style { color, r, polyOp, hidden } that
  // overrides its element's colour, its ball radius (Angstrom), the opacity of the polyhedron around it, or hides it.
  // Kept on the structure (so undo covers it) but never written to a file: it changes only the drawing.
  function atomCfg(a) {
    const base = state.speciesConfig[a.el] || { color: getElInfo(a.el).color, visible: true, polyCenter: false };
    return a.style && a.style.color ? { ...base, color: a.style.color } : base;
  }
  const atomStyle = (i) => (state.structure && state.structure.atoms[i] && state.structure.atoms[i].style) || null;

  // Cutoff planes and the bond search beyond the boundary box (D-149, VESTA's Boundary dialog). The planes hide
  // atoms of the box beyond a distance along (hkl); the search then adds atoms bonded to those drawn, one step or
  // until each molecule is whole, from neighbouring cells. Skipped while only chosen atoms are drawn.
  function extendBoundary(s, L) {
    const B = window.SiteBridge && window.SiteBridge.boundary;
    const note = document.getElementById('bnd-search-note');
    if (note) note.textContent = '';
    if (!B || atomFilter) return;
    if (state.cutPlanes.length) displayedAtoms = displayedAtoms.filter((da) => B.insideCutoff(L, state.cutPlanes, da.frac));
    if (state.bondSearch === 'boundary' || state.styleMode === 'spacefill' || !displayedAtoms.length) return;
    const visible = (el) => { const c = state.speciesConfig[el]; return !c || c.visible !== false; };
    const shown = (i) => visible(s.atoms[i].el) && !(s.atoms[i].style && s.atoms[i].style.hidden);
    const els = [...new Set(s.atoms.map((a) => a.el))].filter(visible);
    let reach = 0;
    els.forEach((x) => els.forEach((y) => { reach = Math.max(reach, bondRange(x, y)[1]); }));
    const start = displayedAtoms.map((da) => ({ i: da.origIdx, n: [Math.round(da.frac[0] - s.atoms[da.origIdx].frac[0]), Math.round(da.frac[1] - s.atoms[da.origIdx].frac[1]), Math.round(da.frac[2] - s.atoms[da.origIdx].frac[2])] }));
    const r = B.bondSearch(L, s.atoms.map((a) => a.frac), start, (i, j, d) => shown(i) && shown(j) && bonded(s.atoms[i].el, s.atoms[j].el, d), reach, state.bondSearch, 3000);
    r.added.forEach(({ i, n }) => {
      const a = s.atoms[i];
      const frac = [a.frac[0] + n[0], a.frac[1] + n[1], a.frac[2] + n[2]];
      const cfg = atomCfg(a);
      displayedAtoms.push({ origIdx: i, el: a.el, frac, cart: fracToCart(frac, L), mag: a.mag, sel: a.sel, cfg, beyond: true });
    });
    if (note) note.textContent = r.capped
      ? 'The bonds form a network without an end (a framework or a chain), so the search stopped at 3000 atoms. Use one step instead.'
      : r.added.length ? `${r.added.length} atom${r.added.length === 1 ? '' : 's'} added through bonds beyond the boundary.` : '';
  }

  function rebuildScene() {
    invalidate();
    clearGroup(rootGroup);
    displayedAtoms = [];
    atomMeshes.length = 0;
    const s = state.structure;
    if (!s) return;
    const L = s.lattice;
    const bnd = state.boundary;

    // 1. Generate displayed atoms within visual boundary
    const ixMin = Math.floor(bnd.xmin) - 1, ixMax = Math.ceil(bnd.xmax) + 1;
    const iyMin = Math.floor(bnd.ymin) - 1, iyMax = Math.ceil(bnd.ymax) + 1;
    const izMin = Math.floor(bnd.zmin) - 1, izMax = Math.ceil(bnd.zmax) + 1;

    if (atomFilter && atomFilter.n !== s.atoms.length) atomFilter = null;
    s.atoms.forEach((a, origIdx) => {
      const cfg = atomCfg(a);
      if (!cfg.visible || (a.style && a.style.hidden)) return;
      if (atomFilter && !atomFilter.idx.has(origIdx)) return;
      for (let ix=ixMin; ix<=ixMax; ix++) {
        if (atomFilter && ix !== 0) continue;
        const fx = a.frac[0] + ix;
        if (fx < bnd.xmin - 1e-4 || fx > bnd.xmax + 1e-4) continue;
        for (let iy=iyMin; iy<=iyMax; iy++) {
          if (atomFilter && iy !== 0) continue;
          const fy = a.frac[1] + iy;
          if (fy < bnd.ymin - 1e-4 || fy > bnd.ymax + 1e-4) continue;
          for (let iz=izMin; iz<=izMax; iz++) {
            if (atomFilter && iz !== 0) continue;
            const fz = a.frac[2] + iz;
            if (fz < bnd.zmin - 1e-4 || fz > bnd.zmax + 1e-4) continue;
            const cart = fracToCart([fx, fy, fz], L);
            displayedAtoms.push({ origIdx, el: a.el, frac:[fx,fy,fz], cart, mag: a.mag, sel: a.sel, cfg });
          }
        }
      }
    });
    extendBoundary(s, L);

    // 2. Render Atoms
    const isWire = state.styleMode === 'wireframe';
    const isStick = state.styleMode === 'stick';
    const isSpace = state.styleMode === 'spacefill';

    // With Linked, atoms equivalent to a selected one get a fainter halo: an edit changes them too.
    const linkedSet = (linkedOn() && state.selectedAtomIndices.length) ? new Set(editTargets()) : null;
    displayedAtoms.forEach((da, dIdx) => {
      const info = getElInfo(da.el);
      const st = atomStyle(da.origIdx);
      const ri = st && st.r > 0 ? st.r : info.r;
      const rad = isSpace ? ri * 1.15 : (isStick ? state.bondRadius * 1.05 : (isWire ? 0.08 : ri * (st && st.r > 0 ? 1 : state.atomScale)));
      const mat = glossy(da.cfg.color);
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(da.cart[0], da.cart[1], da.cart[2]);
      mesh.scale.setScalar(rad);
      const shp = atomShape && !isWire ? atomShape(da.origIdx) : null;
      if (shp) {
        // the unit sphere carried onto the ellipsoid's axes; scale.x keeps the largest semi-axis for label spacing
        const [e1, e2, e3] = shp.axes, [r1, r2, r3] = shp.radii, c = da.cart;
        mesh.matrixAutoUpdate = false;
        mesh.matrix.set(e1[0] * r1, e2[0] * r2, e3[0] * r3, c[0], e1[1] * r1, e2[1] * r2, e3[1] * r3, c[1], e1[2] * r1, e2[2] * r2, e3[2] * r3, c[2], 0, 0, 0, 1);
        mesh.scale.setScalar(Math.max(r1, r2, r3));
      }
      mesh.userData = { dIdx, origIdx: da.origIdx };
      rootGroup.add(mesh);
      atomMeshes.push(mesh);
      da.mesh = mesh;

      // Selection Halo
      if (state.selectedAtomIndices.includes(da.origIdx)) {
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.9 });
        const halo = new THREE.Mesh(sphereGeo, haloMat);
        halo.position.copy(mesh.position);
        halo.scale.setScalar(rad * 1.28);
        rootGroup.add(halo);
      } else if (linkedSet && linkedSet.has(da.origIdx)) {
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.3 });
        const halo = new THREE.Mesh(sphereGeo, haloMat);
        halo.position.copy(mesh.position);
        halo.scale.setScalar(rad * 1.2);
        rootGroup.add(halo);
      }
    });

    // 2b. Dot surfaces (D-153): points spread evenly on a sphere around each drawn atom (a Fibonacci lattice).
    if (state.dots.on && displayedAtoms.length) {
      const n = state.dots.perAtom;
      const unitPts = [];
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let k = 0; k < n; k++) {
        const y = 1 - (2 * (k + 0.5)) / n;
        const rr = Math.sqrt(1 - y * y);
        unitPts.push([Math.cos(golden * k) * rr, y, Math.sin(golden * k) * rr]);
      }
      const byColor = new Map();
      displayedAtoms.slice(0, 4000).forEach((da) => {
        const r = (da.mesh ? da.mesh.scale.x : getElInfo(da.el).r) * state.dots.factor;
        const arr = byColor.get(da.cfg.color) || [];
        unitPts.forEach((u) => arr.push(da.cart[0] + u[0] * r, da.cart[1] + u[1] * r, da.cart[2] + u[2] * r));
        byColor.set(da.cfg.color, arr);
      });
      byColor.forEach((arr, color) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        rootGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color, size: 2, sizeAttenuation: false })));
      });
    }

    // 3. Compute & Render Bonds (and Neighbor list for Polyhedra)
    const neighbors = displayedAtoms.map(() => []);
    if (!isSpace) {
      const nD = displayedAtoms.length;
      for (let i=0; i<nD; i++) {
        const ai = displayedAtoms[i];
        const ri = getElInfo(ai.el).r;
        for (let j=i+1; j<nD; j++) {
          const aj = displayedAtoms[j];
          const dv = vSub(aj.cart, ai.cart);
          const dist = vNorm(dv);
          if (bonded(ai.el, aj.el, dist)) {
            neighbors[i].push(aj.cart);
            neighbors[j].push(ai.cart);
            if (!state.showBonds) continue; // neighbours still feed the polyhedra
            const p1 = new THREE.Vector3(...ai.cart);
            const p2 = new THREE.Vector3(...aj.cart);
            if (isWire) {
              const g = new THREE.BufferGeometry().setFromPoints([p1, p2]);
              const m = new THREE.LineBasicMaterial({ color: state.dark ? 0x94a3b8 : 0x475569 });
              rootGroup.add(new THREE.Line(g, m));
            } else {
              // Two-tone half-bonds like VESTA! Molecule mode can set a bond order (molecule.ts): a double
              // bond is drawn as two thinner cylinders, a triple as three, an aromatic one as a full bond
              // with a thin second line beside it.
              const order = bondOrderOf(ai.origIdx, aj.origIdx);
              if (order === 1) {
                const mid = p1.clone().lerp(p2, 0.5);
                addCylinderSegment(p1, mid, state.bondRadius, ai.cfg.color);
                addCylinderSegment(mid, p2, state.bondRadius, aj.cfg.color);
              } else {
                const off = bondOffsetDir(dv, i, displayedAtoms);
                const lines = order === 3 ? [-1, 0, 1] : order === 2 ? [-0.5, 0.5] : [0, 1];
                const gap = state.bondRadius * (order === 3 ? 1.6 : 1.4);
                lines.forEach((k, li) => {
                  const r = order === 1.5 && li === 1 ? state.bondRadius * 0.35 : state.bondRadius * (order === 3 ? 0.5 : 0.62);
                  const o = off.clone().multiplyScalar(k * gap);
                  const a1 = p1.clone().add(o);
                  const a2 = p2.clone().add(o);
                  const mid = a1.clone().lerp(a2, 0.5);
                  addCylinderSegment(a1, mid, r, ai.cfg.color);
                  addCylinderSegment(mid, a2, r, aj.cfg.color);
                });
              }
            }
          }
        }
      }
    }

    // 4. Render Coordination Polyhedra
    if (state.styleMode === 'polyhedral') {
      displayedAtoms.forEach((da, i) => {
        if (!da.cfg.polyCenter) return;
        const pts = neighbors[i];
        if (pts.length < 4 || pts.length > 14) return;
        const faces = buildConvexHullFaces(pts);
        if (faces.length === 0) return;
        const posArr = [];
        const edgePts = [];
        faces.forEach(([a,b,c]) => {
          posArr.push(...pts[a], ...pts[b], ...pts[c]);
          edgePts.push(new THREE.Vector3(...pts[a]), new THREE.Vector3(...pts[b]));
          edgePts.push(new THREE.Vector3(...pts[b]), new THREE.Vector3(...pts[c]));
          edgePts.push(new THREE.Vector3(...pts[c]), new THREE.Vector3(...pts[a]));
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
        geo.computeVertexNormals();
        const pst = atomStyle(da.origIdx);
        const mat = glossy(da.cfg.color, {
          transparent: true,
          opacity: pst && typeof pst.polyOp === 'number' ? pst.polyOp : state.polyOpacity,
          shininess: 30,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        rootGroup.add(new THREE.Mesh(geo, mat));
        if (state.showPolyEdges) {
          const eg = new THREE.BufferGeometry().setFromPoints(edgePts);
          const em = new THREE.LineBasicMaterial({ color: state.dark ? 0xe2e8f0 : 0x1e293b, transparent: true, opacity: 0.65 });
          rootGroup.add(new THREE.LineSegments(eg, em));
        }
      });
    }

    // 5. Render Magnetic Moment Vectors (3D Arrows)
    arrowSegs = [];
    if (state.showVectors) {
      // Same length for every arrow unless the reader asks for |m| scaling, so a large atom (a rare earth) does
      // not get a longer arrow than a small one (D-129).
      const maxM = Math.max(1e-6, ...displayedAtoms.map(x => vNorm(x.mag)));
      const baseLen = 3.0 * state.vecScale;
      displayedAtoms.forEach(da => {
        const mLen = vNorm(da.mag);
        if (mLen < 0.05) return;
        const dir = new THREE.Vector3(...arrowDir(da.mag));
        const atomRad = getElInfo(da.el).r * state.atomScale;
        const totalLen = state.vecByMoment ? Math.max(0.5, baseLen * mLen / maxM) : baseLen;
        void atomRad;
        const headLen = Math.min(0.62, totalLen * 0.32);
        const shaftLen = Math.max(0.3, totalLen - headLen);
        const col = da.mag[2] >= -1e-4 ? state.magUpColor : state.magDnColor;

        const center = new THREE.Vector3(...da.cart);
        const start = center.clone().addScaledVector(dir, -totalLen * 0.42);
        const shaftEnd = start.clone().addScaledVector(dir, shaftLen);
        const tip = start.clone().addScaledVector(dir, totalLen);

        addCylinderSegment(start, shaftEnd, 0.095, col);
        arrowSegs.push({ start: start.toArray(), tip: tip.toArray(), dIdx: displayedAtoms.indexOf(da) });
        const coneMat = glossy(col);
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.copy(shaftEnd).lerp(tip, 0.5);
        cone.scale.set(0.24, headLen, 0.24);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
        rootGroup.add(cone);
      });
    }

    // 6. Render Unit Cell Box: one cell or every cell inside the boundary; solid, dashed or dotted; hairline or
    // tubes of a chosen width (VESTA Properties > General, D-141). The a, b, c edges of the origin cell keep their colours.
    if (state.showUnitCell) {
      const cellCol = state.dark ? 0x64748b : 0x334155;
      const bnd = state.boundary;
      const range = (lo, hi) => {
        if (state.cellMode !== 'all') return [0];
        const out = [];
        for (let n = Math.floor(lo + 1e-6); n < Math.ceil(hi - 1e-6); n++) out.push(n);
        return out.length ? out : [0];
      };
      const tube = state.cellWidth > 1 ? 0.012 * state.cellWidth : 0;
      const pattern = state.cellStyle === 'dashed' ? [0.35, 0.2] : state.cellStyle === 'dotted' ? [0.07, 0.13] : null;
      const piece = (p1, p2, col) => {
        if (tube) {
          const dir = new THREE.Vector3().subVectors(p2, p1);
          const len = dir.length();
          if (len < 1e-5) return;
          const mesh = new THREE.Mesh(cylGeo, new THREE.MeshBasicMaterial({ color: col }));
          mesh.position.copy(p1).lerp(p2, 0.5);
          mesh.scale.set(tube, len, tube);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          rootGroup.add(mesh);
        } else {
          rootGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), new THREE.LineBasicMaterial({ color: col })));
        }
      };
      const edge = (p1, p2, col) => {
        const A = new THREE.Vector3(...p1), Bv = new THREE.Vector3(...p2);
        if (!pattern) return piece(A, Bv, col);
        const len = A.distanceTo(Bv);
        for (let x = 0; x < len; x += pattern[0] + pattern[1]) piece(A.clone().lerp(Bv, x / len), A.clone().lerp(Bv, Math.min(len, x + pattern[0]) / len), col);
      };
      const drawn = new Set();
      for (const i of range(bnd.xmin, bnd.xmax)) for (const j of range(bnd.ymin, bnd.ymax)) for (const k of range(bnd.zmin, bnd.zmax)) {
        const corner = (u, v, w) => fracToCart([i + u, j + v, k + w], L);
        const E = [[0,0,0,1,0,0],[0,0,0,0,1,0],[0,0,0,0,0,1],[1,0,0,1,1,0],[1,0,0,1,0,1],[0,1,0,1,1,0],[0,1,0,0,1,1],[0,0,1,1,0,1],[0,0,1,0,1,1],[1,1,0,1,1,1],[1,0,1,1,1,1],[0,1,1,1,1,1]];
        E.forEach((e, n) => {
          const key = [i + e[0], j + e[1], k + e[2], i + e[3], j + e[4], k + e[5]].join(',');
          if (drawn.has(key)) return; // shared edges of neighbouring cells once
          drawn.add(key);
          const col = i === 0 && j === 0 && k === 0 && n < 3 ? [0xef4444, 0x22c55e, 0x3b82f6][n] : cellCol;
          edge(corner(e[0], e[1], e[2]), corner(e[3], e[4], e[5]), col);
        });
      }
    }

    // 6b. Lattice planes (hkl) cutting the unit cell (D-129)
    const drawPolygon = (pts, color, opacity) => {
      const pos = [];
      for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      rootGroup.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })));
      const loop = pts.concat([pts[0]]).map(p => new THREE.Vector3(...p));
      rootGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(loop), new THREE.LineBasicMaterial({ color })));
    };
    state.planes.forEach((pl) => pl.polys.forEach((poly) => drawPolygon(poly.corners.map(f => fracToCart(f, L)), pl.color, pl.opacity)));
    // the best plane through selected atoms (D-151)
    if (state.fitPlane) drawPolygon(state.fitPlane.corners, state.fitPlane.color, 0.35);
    // 6b'. Vectors from the Vectors card (D-151): one arrow per drawn copy of each atom, starting at its centre.
    state.vectors.forEach((vec) => {
      const len = vNorm(vec.dir);
      if (!(len > 1e-6) || vec.n !== s.atoms.length) return; // atoms added or removed: the indices no longer hold
      const on = new Set(vec.atoms);
      const dir = new THREE.Vector3(vec.dir[0] / len, vec.dir[1] / len, vec.dir[2] / len);
      const headLen = Math.min(0.5, len * 0.3);
      displayedAtoms.forEach((da) => {
        if (!on.has(da.origIdx)) return;
        const start = new THREE.Vector3(...da.cart);
        const shaftEnd = start.clone().addScaledVector(dir, len - headLen);
        const tip = start.clone().addScaledVector(dir, len);
        addCylinderSegment(start, shaftEnd, 0.07, vec.color);
        const cone = new THREE.Mesh(coneGeo, glossy(vec.color));
        cone.position.copy(shaftEnd).lerp(tip, 0.5);
        cone.scale.set(0.18, headLen, 0.18);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        rootGroup.add(cone);
      });
    });

    // 6c. Drawings from site modules, such as the Volume tab's isosurfaces and slices (volume.ts, D-144)
    sceneOverlays.forEach(fn => { try { fn(rootGroup, THREE, L); } catch (e) { console.error(e); } });

    // 7. Render Active Measurement Picking Markers (P1, P2, P3...) & Completed 3D Lines
    state.measureQueue.forEach((qa) => {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true });
      const pin = new THREE.Mesh(sphereGeo, pMat);
      pin.position.set(qa.cart[0], qa.cart[1], qa.cart[2]);
      pin.scale.setScalar(getElInfo(qa.el).r * state.atomScale * 1.42);
      rootGroup.add(pin);
    });
    state.measureQueue.forEach((qa, idx) => {
      const p = projectPt(qa.cart);
      if (!p) return;
      const pinBadge = document.createElement('div');
      pinBadge.className = 'absolute text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 shadow ring-2 ring-white';
      pinBadge.style.left = `${p.x}px`;
      pinBadge.style.top = `${p.y - 18}px`;
      pinBadge.style.transform = 'translate(-50%, -50%)';
      pinBadge.textContent = `P${idx + 1}: ${qa.el}${qa.origIdx + 1}`;
      overlay.appendChild(pinBadge);
    });

    state.measurements.forEach(meas => {
      const pts = meas.pts.map(p => new THREE.Vector3(...p));
      for (let k=0; k<pts.length-1; k++) {
        addCylinderSegment(pts[k], pts[k+1], 0.055, '#f59e0b');
      }
      pts.forEach(pt => {
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
        const dot = new THREE.Mesh(sphereGeo, dotMat);
        dot.position.copy(pt);
        dot.scale.setScalar(0.14);
        rootGroup.add(dot);
      });
    });

    updateProjectedLabels();
  }

  // Bond orders set by molecule mode, keyed "i-j" (i < j, atom indices); every other bond is single.
  function bondOrderOf(i, j) {
    const k = i < j ? `${i}-${j}` : `${j}-${i}`;
    const bo = state.structure && state.structure.bondOrders;
    const o = bo ? bo[k] : undefined;
    return o === 2 || o === 3 || o === 1.5 ? o : 1;
  }
  // The side a double bond's second line goes: in the plane of a neighbouring bond (so a ring's double bonds
  // lie in the ring plane), else perpendicular to the bond and the z axis.
  function bondOffsetDir(dv, i, atoms) {
    const b = new THREE.Vector3(...dv).normalize();
    const ai = atoms[i];
    let ref = null;
    for (const aj of atoms) {
      if (aj === ai) continue;
      const w = vSub(aj.cart, ai.cart);
      const d = vNorm(w);
      if (!bonded(ai.el, aj.el, d)) continue;
      const u = new THREE.Vector3(...w).normalize();
      if (Math.abs(u.dot(b)) < 0.95) { ref = u; break; }
    }
    if (!ref) ref = Math.abs(b.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3().crossVectors(b, ref);
    const off = new THREE.Vector3().crossVectors(n, b);
    if (off.lengthSq() < 1e-10) return new THREE.Vector3(1, 0, 0);
    off.normalize();
    // Point toward the neighbour, so a ring's inner line sits inside the ring.
    if (off.dot(ref) < 0) off.negate();
    return off;
  }

  function addCylinderSegment(p1, p2, radius, colorHex) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 1e-5) return;
    const mat = glossy(colorHex);
    const mesh = new THREE.Mesh(cylGeo, mat);
    mesh.position.copy(p1).lerp(p2, 0.5);
    mesh.scale.set(radius, len, radius);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize());
    rootGroup.add(mesh);
  }

  // Magnetic moment arrows as drawn (world start and tip, and the drawn atom they sit on), so labels keep off them.
  let arrowSegs = [];
  // What the last label pass drew (for the note under the settings, and tests).
  let labelStats = { drawn: 0, hidden: 0, texts: [] };

  // The text of each atom's label (D-154), from the shared helper so the view, the structure parameters table and
  // the CIF writer number sites the same way.
  function labelTexts(s) {
    const b = SB();
    const mode = state.labels.text;
    if (b && b.labels) {
      const o = mode === 'symmetry' ? currentOrbits() : null;
      const prop = mode === 'moment' || mode === 'value';
      const base = b.labels.atomLabels(s.atoms, o ? o.orbit : null, mode === 'symmetry' || prop ? 'site' : mode);
      // a property after the label (D-167): the magnetic moment, or a value per atom such as a Bader charge
      if (mode === 'moment')
        return b.labels.labelsWithValues(base, s.atoms.map((a) => {
          const m = a.mag || [0, 0, 0];
          return Math.abs(m[0]) < 1e-9 && Math.abs(m[1]) < 1e-9 ? m[2] : m;
        }));
      if (mode === 'value') {
        const v = state.labels.values;
        return v && v.owner === s && v.byAtom.length === s.atoms.length ? b.labels.labelsWithValues(base, v.byAtom) : base;
      }
      return base;
    }
    return s.atoms.map((a, i) => `${a.el}${i + 1}`);
  }
  // Mirror-image copies (D-166): atoms that only an improper operation (inversion, mirror, glide, rotoinversion)
  // makes from the first atom of their symmetry site get a trailing asterisk.
  let mirrorCache = { key: '', marks: null };
  function mirrorMarks(s) {
    const b = SB();
    if (!s || !s.atoms.length || !b || !b.enantiomorphs || s.atoms.length > 2000) return null;
    const key = JSON.stringify([s.lattice, s.atoms.map(a => [a.el, a.frac, a.mag])]);
    if (mirrorCache.key !== key) {
      try { mirrorCache = { key, marks: b.enantiomorphs(s.lattice, s.atoms.map(a => a.frac), orbitLabels(s)) }; }
      catch (e) { console.error(e); mirrorCache = { key, marks: null }; }
    }
    return mirrorCache.marks;
  }

  // Which drawn atoms get a label: the chosen atoms, and every copy or only the copy inside the cell.
  function labelledAtoms() {
    const L = state.labels;
    const sel = new Set(state.selectedAtomIndices);
    const keep = displayedAtoms.map((da) => {
      if (L.which === 'selected') return sel.has(da.origIdx);
      if (L.which !== 'all') return da.el === L.which;
      return true;
    });
    if (L.copies === 'one') {
      const seen = new Map();
      displayedAtoms.forEach((da, k) => {
        if (!keep[k]) return;
        const inCell = da.frac.every((x) => x >= -1e-6 && x < 1 - 1e-6);
        const prev = seen.get(da.origIdx);
        if (prev === undefined || (inCell && !prev.inCell)) seen.set(da.origIdx, { k, inCell });
      });
      const one = new Set([...seen.values()].map((v) => v.k));
      return displayedAtoms.map((_, k) => one.has(k));
    }
    return keep;
  }

  // Moving labels by hand (D-167, as Mercury's Move Labels): each drawn copy is keyed by its atom and its cell, and a
  // moved label keeps its offset in screen pixels from the place the layout gave it, so it follows its atom when the
  // view turns. Drag a label, or Tab to it and use the arrow keys (Shift for bigger steps).
  const labelKey = (da) => `${da.origIdx}:${da.frac.map((x) => Math.floor(x + 1e-6)).join(',')}`;
  function makeLabelMovable(el, key, text, at) {
    const L = state.labels;
    el.style.pointerEvents = 'auto';
    el.style.cursor = 'move';
    el.style.touchAction = 'none';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `Label ${text}: drag it, or use the arrow keys, to move it`);
    const setOff = (dx, dy) => {
      L.offsets[key] = [dx, dy];
      el.style.left = `${at.x + dx}px`;
      el.style.top = `${at.y + dy}px`;
      invalidate();
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
      const start = L.offsets[key] || [0, 0];
      const x0 = e.clientX, y0 = e.clientY;
      const move = (ev) => setOff(start[0] + ev.clientX - x0, start[1] + ev.clientY - y0);
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 16 : 4;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      const o = L.offsets[key] || [0, 0];
      setOff(o[0] + d[0], o[1] + d[1]);
    });
  }

  // Projected 2D Labels (Atom Labels & Measurement Badges)
  function updateProjectedLabels() {
    invalidate();
    const overlay = document.getElementById('labels-overlay');
    overlay.innerHTML = '';
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;

    const projectPt = (cart) => {
      const v = new THREE.Vector3(...cart).project(activeCam);
      if (v.z > 1) return null;
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    };

    labelStats = { drawn: 0, hidden: 0, texts: [] };
    syncLabelControls();
    if (state.showLabels && state.structure) {
      const L = state.labels;
      // offsets moved by hand belong to the structure they were made on
      if (L.offsetsOwner !== state.structure) { L.offsets = {}; L.offsetsOwner = state.structure; }
      let texts = labelTexts(state.structure);
      const marks = L.mirror ? mirrorMarks(state.structure) : null;
      if (marks) texts = texts.map((t, i) => (marks[i] ? `${t}*` : t));
      labelStats.mirrored = marks ? marks.filter(Boolean).length : 0;
      const want = labelledAtoms();
      const camPos = activeCam.position;
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCam.quaternion);
      const b = SB();
      const cands = [];
      const ks = [];
      const labelKeys = [];
      displayedAtoms.forEach((da, k) => {
        if (!want[k]) return;
        const p = projectPt(da.cart);
        if (!p || p.x < -40 || p.y < -20 || p.x > w + 40 || p.y > h + 20) return;
        const rad = da.mesh ? da.mesh.scale.x : getElInfo(da.el).r * state.atomScale;
        const edge = projectPt(new THREE.Vector3(...da.cart).addScaledVector(right, rad).toArray());
        const rPx = edge ? Math.hypot(edge.x - p.x, edge.y - p.y) : 6;
        const text = texts[da.origIdx] || da.el;
        labelKeys.push(labelKey(da));
        // monospaced: about 0.62 em a character, plus the padding
        cands.push({ x: p.x, y: p.y, r: Math.min(rPx, 60), w: text.length * L.size * 0.62 + 8, h: L.size + 5, depth: camPos.distanceTo(new THREE.Vector3(...da.cart)), text, away: [0, 0] });
        ks.push(k);
      });
      // arrows on screen: labels keep off them, and an atom's own label goes to the side away from its arrow
      const segs = [];
      arrowSegs.forEach((a) => {
        const p0 = projectPt(a.start), p1 = projectPt(a.tip);
        if (!p0 || !p1) return;
        segs.push([p0.x, p0.y, p1.x, p1.y]);
        const ci = ks.indexOf(a.dIdx);
        if (ci >= 0) cands[ci].away = [p1.x - p0.x, p1.y - p0.y];
      });
      const pos = b && b.labels ? b.labels.placeLabels(cands, L.spread ? segs : [], 3, L.spread) : cands.map((c) => ({ x: c.x + c.r + 3, y: c.y - c.h / 2 }));
      // farther labels first in the page, so nearer ones sit on top where they still touch
      const order = cands.map((_, i) => i).sort((i, j) => cands[j].depth - cands[i].depth);
      const focusKey = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('atom-label') ? document.activeElement.dataset.key : null;
      order.forEach((i) => {
        const c = cands[i];
        const key = labelKeys[i];
        // a label moved by hand (D-167) keeps its offset from where it was placed, and is never left out
        const off = L.offsets[key];
        const at = pos[i] || (off ? { x: c.x + c.r + 3, y: c.y - c.h / 2 } : null);
        if (!at) { labelStats.hidden++; return; }
        const el = document.createElement('div');
        el.className = 'absolute font-mono-code font-bold px-1 rounded shadow-xs atom-label';
        el.dataset.key = key;
        el.style.fontSize = `${L.size}px`;
        el.style.lineHeight = `${L.size + 5}px`;
        el.style.left = `${at.x + (off ? off[0] : 0)}px`;
        el.style.top = `${at.y + (off ? off[1] : 0)}px`;
        if (L.move) makeLabelMovable(el, key, c.text, at);
        el.style.background = state.dark ? 'rgba(38,38,36,0.8)' : 'rgba(250,249,245,0.85)';
        el.style.color = state.dark ? '#f5f4ef' : '#141413';
        el.textContent = c.text;
        overlay.appendChild(el);
        labelStats.drawn++;
        labelStats.texts.push(c.text);
        if (key === focusKey && L.move) el.focus({ preventScroll: true });
      });
    }
    const note = document.getElementById('lbl-note');
    if (note) {
      note.textContent = !state.showLabels ? '' : labelStats.hidden
        ? `${labelStats.drawn} labels shown; ${labelStats.hidden} left out because they would cover other labels or arrows. Zoom in, label fewer atoms or untick Keep labels apart to see them.`
        : `${labelStats.drawn} labels shown.`;
      if (state.showLabels && state.labels.mirror)
        note.textContent += labelStats.mirrored
          ? ` ${labelStats.mirrored} atom${labelStats.mirrored === 1 ? ' is a mirror-image copy' : 's are mirror-image copies'} (marked *).`
          : ' No atom is a mirror-image copy.';
    }

    state.measurements.forEach(meas => {
      const mid = meas.pts.reduce((a,b) => vAdd(a,b), [0,0,0]).map(x => x / meas.pts.length);
      const p = projectPt(mid);
      if (!p) return;
      const badge = document.createElement('div');
      badge.className = 'absolute text-[10.5px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 shadow';
      badge.style.left = `${p.x}px`;
      badge.style.top = `${p.y}px`;
      badge.style.transform = 'translate(-50%, -50%)';
      badge.textContent = meas.label;
      overlay.appendChild(badge);
    });
  }

  // Corner 3D Crystallographic Axes Gizmo (a, b, c)
  function drawAxesGizmo() {
    const cvs = document.getElementById('axes-gizmo');
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    if (!state.structure) return;
    const L = state.structure.lattice;
    const invQ = camState.quat.clone().invert();
    const cx = 54, cy = 54, len = 34;
    const axes = [
      { v: vUnit(L[0]), label: 'a', color: '#ef4444' },
      { v: vUnit(L[1]), label: 'b', color: '#22c55e' },
      { v: vUnit(L[2]), label: 'c', color: '#3b82f6' }
    ].map(ax => {
      const tv = new THREE.Vector3(...ax.v).applyQuaternion(invQ);
      return { ...ax, x: tv.x, y: -tv.y, z: tv.z };
    }).sort((a,b) => a.z - b.z);

    axes.forEach(ax => {
      const ex = cx + ax.x * len, ey = cy + ax.y * len;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = ax.color;
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ax.label, cx + ax.x * (len + 11), cy + ax.y * (len + 11));
    });
  }

  // Render on demand: a frame is drawn only after something changed (user input, a scene rebuild, the
  // camera, the theme or a resize), never continuously, so an idle viewer costs no CPU.
  var animId = null;
  var dirtyFrames = 1;
  function invalidate(n) {
    dirtyFrames = Math.max(dirtyFrames || 0, n || 1);
  }
  function animate() {
    animId = requestAnimationFrame(animate);
    // Wait for boot.ts to finish loading the Studio scripts, so start-up draws once rather than once per script.
    if (document.hidden || !(dirtyFrames > 0) || document.documentElement.dataset.studioReady !== 'true') return;
    // First frame: let the browser build the shader programs off the main thread (compileAsync), then draw.
    if (!shadersReady) {
      if (!shadersPending && renderer.compileAsync) {
        shadersPending = true;
        renderer.compileAsync(scene, activeCam).catch(function () {}).then(function () { shadersReady = true; invalidate(); });
        return;
      }
      if (shadersPending) return;
    }
    dirtyFrames--;
    placeLights();
    renderer.render(scene, activeCam);
  }
  var shadersReady = false, shadersPending = false;
  ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'input', 'change', 'click'].forEach(function (t) {
    document.addEventListener(t, function () { invalidate(); }, { passive: true, capture: true });
  });
  window.addEventListener('resize', function () { invalidate(); });
  new MutationObserver(function () { invalidate(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // =========================================================================
  // 8. INTERACTIVE MOUSE / TOUCH CONTROLS & RAYCASTING
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  let isDragging = false, dragMoved = false, prevX = 0, prevY = 0, activeButton = 0;

  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  // Region tool (D-143): a box dragged over the view selects every atom drawn inside it.
  const boxEl = document.getElementById('box-select');
  let boxStart = null;
  function boxRectLocal(e) {
    const r = container.getBoundingClientRect();
    return { x0: boxStart.x - r.left, y0: boxStart.y - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top };
  }
  function drawBox(e) {
    if (!boxEl || !boxStart) return;
    const b = boxRectLocal(e);
    boxEl.style.left = `${Math.min(b.x0, b.x1)}px`;
    boxEl.style.top = `${Math.min(b.y0, b.y1)}px`;
    boxEl.style.width = `${Math.abs(b.x1 - b.x0)}px`;
    boxEl.style.height = `${Math.abs(b.y1 - b.y0)}px`;
    boxEl.hidden = false;
  }
  function finishBox(e) {
    if (boxEl) boxEl.hidden = true;
    if (!boxStart) return;
    const rect = boxRectLocal(e);
    boxStart = null;
    const cr = container.getBoundingClientRect();
    rootGroup.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const pts = displayedAtoms.filter(da => da.mesh).map(da => {
      da.mesh.getWorldPosition(v);
      v.project(activeCam);
      return { x: (v.x + 1) / 2 * cr.width, y: (1 - v.y) / 2 * cr.height, idx: da.origIdx };
    });
    const b = SB();
    const hits = b && b.inRect ? b.inRect(pts, rect) : pts.filter(p =>
      p.x >= Math.min(rect.x0, rect.x1) && p.x <= Math.max(rect.x0, rect.x1) &&
      p.y >= Math.min(rect.y0, rect.y1) && p.y <= Math.max(rect.y0, rect.y1)).map(p => p.idx);
    applyPick(e, [...new Set(hits)], false);
    logConsole(`Region: ${hits.length} atom(s) inside the box; ${state.selectedAtomIndices.length} selected`);
    syncSelectionUI();
    renderAtomsTable();
    rebuildScene();
  }

  renderer.domElement.addEventListener('pointerdown', e => {
    isDragging = true;
    dragMoved = false;
    boxStart = state.tool === 'box' && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    prevX = e.clientX;
    prevY = e.clientY;
    activeButton = e.button;
    renderer.domElement.setPointerCapture(e.pointerId);
  });

  renderer.domElement.addEventListener('pointermove', e => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    if (Math.hypot(dx, dy) > 2) dragMoved = true;
    prevX = e.clientX;
    prevY = e.clientY;

    const mode = activeButton === 2 ? 'pan' : (activeButton === 1 ? 'zoom' : state.tool);
    if (mode === 'box') { if (dragMoved) drawBox(e); return; }
    if (mode === 'rotate' || (mode === 'select' && dragMoved) || (['distance','angle','dihedral'].includes(mode) && dragMoved)) {
      const speed = 0.0075;
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), -dx * speed);
      const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), -dy * speed);
      camState.quat.multiply(qYaw).multiply(qPitch).normalize();
      updateCameraTransform();
    } else if (mode === 'pan') {
      const scale = camState.orthoSize * 2 / Math.max(1, container.clientHeight);
      const right = new THREE.Vector3(1,0,0).applyQuaternion(camState.quat);
      const up = new THREE.Vector3(0,1,0).applyQuaternion(camState.quat);
      camState.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
      updateCameraTransform();
    } else if (mode === 'zoom') {
      const factor = Math.exp(dy * 0.008);
      camState.orthoSize = Math.max(1.2, Math.min(80, camState.orthoSize * factor));
      camState.dist = Math.max(3, Math.min(180, camState.dist * factor));
      updateCameraTransform();
    }
  });

  renderer.domElement.addEventListener('pointerup', e => {
    if (!isDragging) return;
    isDragging = false;
    if (state.tool === 'box' && activeButton === 0 && dragMoved) { finishBox(e); return; }
    boxStart = null;
    if (boxEl) boxEl.hidden = true;
    if (!dragMoved && activeButton === 0) {
      handleViewportClick(e);
    }
  });

  // Zoom by a step, in or out (D-153): the buttons, + and - on the view, and the wheel share it.
  function zoomStep(dir) {
    const f = dir > 0 ? 1 / (1 + state.zoomStep / 100) : 1 + state.zoomStep / 100;
    camState.orthoSize = Math.max(1.2, Math.min(80, camState.orthoSize * f));
    camState.dist = Math.max(3, Math.min(180, camState.dist * f));
    updateCameraTransform();
  }
  // Rotate by the step angle about a screen axis (D-153): the arrow buttons and, with the view focused, the keys.
  function rotateStep(dir) {
    const deg = Math.min(180, Math.max(0.1, parseFloat(document.getElementById('step-angle').value) || 90));
    const rad = deg * Math.PI / 180;
    const axes = { left: [0, 1, 0, 1], right: [0, 1, 0, -1], up: [1, 0, 0, 1], down: [1, 0, 0, -1], ccw: [0, 0, 1, 1], cw: [0, 0, 1, -1] };
    const a = axes[dir];
    if (!a) return;
    camState.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(a[0], a[1], a[2]), a[3] * rad)).normalize();
    updateCameraTransform();
  }
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Structure view. With the view focused, the arrow keys rotate by the step angle, Shift with left and right rolls, plus and minus zoom.');
  renderer.domElement.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const map = { ArrowLeft: e.shiftKey ? 'ccw' : 'left', ArrowRight: e.shiftKey ? 'cw' : 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (map[k]) { e.preventDefault(); rotateStep(map[k]); return; }
    if (k === '+' || k === '=') { e.preventDefault(); zoomStep(1); }
    else if (k === '-' || k === '_') { e.preventDefault(); zoomStep(-1); }
  });
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => zoomStep(1));
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => zoomStep(-1));
  document.getElementById('zoom-step')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (v >= 1 && v <= 100) state.zoomStep = v; else e.target.value = String(state.zoomStep);
  });
  document.getElementById('persp-fov')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (v >= 10 && v <= 90) { state.fov = v; updateCameraTransform(); } else e.target.value = String(state.fov);
  });

  renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.91;
    camState.orthoSize = Math.max(1.2, Math.min(80, camState.orthoSize * factor));
    camState.dist = Math.max(3, Math.min(180, camState.dist * factor));
    updateCameraTransform();
  }, { passive: false });

  function handleViewportClick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(mouse, activeCam);
    const hits = raycaster.intersectObjects(atomMeshes, false);
    if (hits.length === 0) {
      if ((state.tool === 'select' || state.tool === 'box') && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        state.selectedAtomIndices = [];
        syncSelectionUI();
        rebuildScene();
      }
      return;
    }
    const { dIdx, origIdx } = hits[0].object.userData;
    const da = displayedAtoms[dIdx];
    const atom = state.structure.atoms[origIdx];

    if (['distance', 'angle', 'dihedral'].includes(state.tool)) {
      state.measureQueue.push(da);
      const need = state.tool === 'distance' ? 2 : (state.tool === 'angle' ? 3 : 4);
      const stepNum = state.measureQueue.length;
      document.getElementById('hud-tool-hint').textContent =
        stepNum < need
          ? `Start P${stepNum}: ${da.el}${origIdx+1} selected → Click atom ${stepNum+1} of ${need}`
          : TOOL_HINTS[state.tool];
      logConsole(`Picked P${stepNum}: ${da.el}${origIdx+1} at (${da.cart.map(x=>x.toFixed(3)).join(', ')}) Å`);
      if (stepNum < need) {
        rebuildScene();
        return;
      }
      const q = state.measureQueue;
      if (need === 2) {
        const dv = vSub(q[1].cart, q[0].cart);
        const dDirect = vNorm(dv);
        const dPbc = pbcDist(state.structure.atoms[q[0].origIdx].frac, state.structure.atoms[q[1].origIdx].frac, state.structure.lattice);
        const lbl = `${dDirect.toFixed(4)} Å`;
        state.measurements.push({ type:'dist', pts:[q[0].cart, q[1].cart], label: lbl });
        logConsole(`Distance ${q[0].el}${q[0].origIdx+1} → ${q[1].el}${q[1].origIdx+1}: Direct = ${dDirect.toFixed(4)} Å | Min-Image PBC = ${dPbc.toFixed(4)} Å | Δ=(${dv.map(x=>x.toFixed(3)).join(', ')})`, 'accent');
        showToast(`${q[0].el}${q[0].origIdx+1}–${q[1].el}${q[1].origIdx+1} = ${lbl}`);
      } else if (need === 3) {
        const v1 = vUnit(vSub(q[0].cart, q[1].cart));
        const v2 = vUnit(vSub(q[2].cart, q[1].cart));
        const ang = Math.acos(Math.max(-1, Math.min(1, vDot(v1, v2)))) * 180 / Math.PI;
        const lbl = `${ang.toFixed(2)}°`;
        state.measurements.push({ type:'ang', pts:[q[0].cart, q[1].cart, q[2].cart], label: lbl });
        logConsole(`Angle ${q[0].el}${q[0].origIdx+1}–${q[1].el}${q[1].origIdx+1}–${q[2].el}${q[2].origIdx+1} = ${lbl}`, 'accent');
        showToast(`Angle = ${lbl}`);
      } else if (need === 4) {
        const b1 = vSub(q[1].cart, q[0].cart), b2 = vSub(q[2].cart, q[1].cart), b3 = vSub(q[3].cart, q[2].cart);
        const n1 = vUnit(vCross(b1, b2)), n2 = vUnit(vCross(b2, b3));
        const m1 = vCross(n1, vUnit(b2));
        const dih = Math.atan2(vDot(m1, n2), vDot(n1, n2)) * 180 / Math.PI;
        const lbl = `${dih.toFixed(2)}°`;
        state.measurements.push({ type:'dih', pts:q.map(x=>x.cart), label: lbl });
        logConsole(`Dihedral = ${lbl}`, 'accent');
        showToast(`Dihedral = ${lbl}`);
      }
      state.measureQueue = [];
      rebuildScene();
      return;
    }

    // Select the atom (with Linked, the whole symmetry-equivalent site)
    applyPick(e, [origIdx], true);
    logConsole(
      `Atom #${origIdx+1} [${atom.el}] frac=(${atom.frac.map(x=>x.toFixed(4)).join(', ')}) ` +
      `mag=(${atom.mag.map(x=>x.toFixed(2)).join(', ')}) μB sel=(${atom.sel.map(b=>b?'T':'F').join(' ')})`
    );
    syncSelectionUI();
    rebuildScene();
  }

  // =========================================================================
  // 9. UI HELPERS, LOGGING & SYNC FUNCTIONS
  // =========================================================================
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('opacity-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('opacity-0'), 2400);
  }

  function logConsole(msg, tone = 'normal') {
    const log = document.getElementById('console-log');
    const row = document.createElement('div');
    const ts = new Date().toLocaleTimeString([], { hour12:false, hour:'2-digit', minute:'2-digit', second:'2-digit' });
    row.className = tone === 'accent' ? 'text-blue-500 font-semibold' : (tone === 'warn' ? 'text-amber-500' : 'text-sub');
    row.textContent = `[${ts}] ${msg}`;
    log.appendChild(row);
    // Scroll on the next frame: reading scrollHeight here would force a full layout in the middle of a load.
    requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  }

  function copyToClipboard(text, label) {
    const done = () => showToast(`Copied ${label} to clipboard`);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch(_) {}
    document.body.removeChild(ta);
    cb();
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  }

  function initSpeciesConfig() {
    const s = state.structure;
    const spMap = getSpeciesOrder(s.atoms);
    const nextCfg = {};
    for (const el of spMap.keys()) {
      const prev = state.speciesConfig[el];
      nextCfg[el] = {
        color: prev ? prev.color : getElInfo(el).color,
        visible: prev ? prev.visible : true,
        polyCenter: (s.polyCenters || []).includes(el) || (prev ? prev.polyCenter : false)
      };
    }
    state.speciesConfig = nextCfg;
  }

  const selectListeners = [];
  function syncSelectionUI() {
    const sel = state.selectedAtomIndices;
    selectListeners.forEach(fn => { try { fn(sel.slice()); } catch (e) { console.error(e); } });
    document.getElementById('selection-badge').textContent = `${sel.length} selected`;
    const hud = document.getElementById('selection-hud');
    const infoEl = document.getElementById('sel-hud-info');
    const distEl = document.getElementById('sel-hud-dist');
    const siteBadge = document.getElementById('cat-site-badge');

    if (!state.structure || sel.length === 0) {
      hud.classList.add('hidden');
      hud.classList.remove('flex');
      if (siteBadge) siteBadge.textContent = 'Auto top-z';
      return;
    }
    hud.classList.remove('hidden');
    hud.classList.add('flex');

    // With Linked, say how many atoms an edit will change, so a whole-site delete is never a surprise.
    const targets = linkedOn() ? expandPick(sel) : sel;
    const linkNote = targets.length > sel.length
      ? ` · Linked: edits change all ${targets.length} equivalent atoms (P1 below for one)`
      : '';
    if (sel.length === 1) {
      const a = state.structure.atoms[sel[0]];
      // An atom on a cell face, edge or corner is drawn once per touching cell (VESTA's boundary); every copy
      // lights up, but they are one atom, and Delete removes that one atom.
      // To remove only one of those balls, the copies must become different atoms: a supercell does that.
      const copies = displayedAtoms.filter(d => d.origIdx === sel[0]).length;
      infoEl.textContent = `#${sel[0]+1} ${a.el} (${a.frac.map(x=>x.toFixed(3)).join(', ')}) [${a.sel.map(b=>b?'T':'F').join('')}]` +
        (copies > 1 ? ` · one atom, drawn ${copies}× by the cell's repeat (a supercell splits them)` : '') + linkNote;
      distEl.classList.add('hidden');
      if (siteBadge) siteBadge.textContent = `Top: ${a.el}${sel[0]+1}`;
    } else if (sel.length === 2) {
      const a1 = state.structure.atoms[sel[0]], a2 = state.structure.atoms[sel[1]];
      const dPbc = pbcDist(a1.frac, a2.frac, state.structure.lattice);
      infoEl.textContent = `${a1.el}${sel[0]+1} & ${a2.el}${sel[1]+1}` + linkNote;
      distEl.textContent = `d = ${dPbc.toFixed(4)} Å`;
      distEl.classList.remove('hidden');
      if (siteBadge) siteBadge.textContent = `Bridge: ${a1.el}${sel[0]+1}–${a2.el}${sel[1]+1}`;
    } else {
      infoEl.textContent = `${sel.length} atoms selected` + linkNote;
      distEl.classList.add('hidden');
      if (siteBadge) siteBadge.textContent = sel.length === 3 ? 'Hollow (3 atoms)' : `${sel.length} sites`;
    }
  }

  function refreshAllUI(runSym = true) {
    const s = state.structure;
    if (!s) return;
    initSpeciesConfig();
    // bond rules apply to the elements of this structure only (D-141)
    { const els = new Set(s.atoms.map((a) => a.el)); state.bondRules = state.bondRules.filter((r) => els.has(r.a) && els.has(r.b)); }
    fillBondSelects();
    renderBondRules();
    document.getElementById('hud-title').textContent = `${s.name} (${s.atoms.length} atoms)`;
    document.getElementById('chk-seldyn').checked = !!s.selectiveDynamics;

    // 1. Species List (Boundary tab)
    const spMap = getSpeciesOrder(s.atoms);
    const spListEl = document.getElementById('species-list');
    spListEl.innerHTML = '';
    const magTarget = document.getElementById('mag-target');
    const prevTarget = magTarget.value;
    magTarget.innerHTML = '<option value="selected">Selected Atoms</option>';

    for (const [el, list] of spMap.entries()) {
      const cfg = state.speciesConfig[el];
      const opt = document.createElement('option');
      opt.value = `el:${el}`;
      opt.textContent = `All ${el} atoms (${list.length})`;
      magTarget.appendChild(opt);

      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-1.5 py-1 px-1.5 rounded border border-subtle';
      row.innerHTML = `
        <div class="flex items-center gap-1.5">
          <input type="color" value="${cfg.color}" class="w-4 h-4 border-0 bg-transparent cursor-pointer sp-col" data-el="${el}" aria-label="Colour of ${el}" />
          <span class="font-mono-code font-bold text-main">${el}</span>
          <span class="text-[10px] text-mut">(${list.length})</span>
        </div>
        <div class="flex items-center gap-1.5">
          <label class="flex items-center gap-0.5 text-[10px] text-sub cursor-pointer" title="Use as Polyhedra Center">
            <input type="checkbox" ${cfg.polyCenter ? 'checked' : ''} class="sp-poly accent-blue-600" data-el="${el}" /> Poly
          </label>
          <input type="checkbox" ${cfg.visible ? 'checked' : ''} class="sp-vis accent-blue-600" data-el="${el}" title="Show/Hide ${el}" />
        </div>
      `;
      spListEl.appendChild(row);
    }
    if ([...magTarget.options].some(o => o.value === prevTarget)) magTarget.value = prevTarget;

    spListEl.querySelectorAll('.sp-col').forEach(inp => inp.addEventListener('input', e => {
      state.speciesConfig[e.target.dataset.el].color = e.target.value;
      rebuildScene();
    }));
    spListEl.querySelectorAll('.sp-vis').forEach(inp => inp.addEventListener('change', e => {
      state.speciesConfig[e.target.dataset.el].visible = e.target.checked;
      rebuildScene();
    }));
    spListEl.querySelectorAll('.sp-poly').forEach(inp => inp.addEventListener('change', e => {
      const el = e.target.dataset.el;
      state.speciesConfig[el].polyCenter = e.target.checked;
      if (e.target.checked && state.styleMode !== 'polyhedral') {
        setStyleMode('polyhedral');
      } else {
        rebuildScene();
      }
    }));

    // 2. Lattice & Formula Info
    const p = getLatticeParams(s.lattice);
    const B = getReciprocalLattice(s.lattice);
    const formula = Array.from(spMap.entries()).map(([el, list]) => `${el}${list.length > 1 ? list.length : ''}`).join('');
    const totalMass = s.atoms.reduce((sum, a) => sum + getElInfo(a.el).mass, 0);
    const density = p.vol > 1e-6 ? (totalMass / (p.vol * 0.602214076)) : 0;

    document.getElementById('info-formula').textContent = formula;
    document.getElementById('info-natoms').textContent = String(s.atoms.length);
    document.getElementById('info-vol').textContent = `${p.vol.toFixed(2)} Å³`;
    document.getElementById('info-density').textContent = `${density.toFixed(2)} g/cm³`;
    document.getElementById('info-cell-params').innerHTML = `
      <span>a = ${p.a.toFixed(4)} Å</span><span>α = ${p.alpha.toFixed(2)}°</span>
      <span>b = ${p.b.toFixed(4)} Å</span><span>β = ${p.beta.toFixed(2)}°</span>
      <span>c = ${p.c.toFixed(4)} Å</span><span>γ = ${p.gamma.toFixed(2)}°</span>
    `;
    const fmtMat = (M) => M.map((r, i) => `${['a₁','a₂','a₃'][i]}: ${r.map(x => (x>=0?' ':'')+x.toFixed(4)).join('  ')}`).join('\n');
    const fmtRec = (M) => M.map((r, i) => `${['b₁','b₂','b₃'][i]}: ${r.map(x => (x>=0?' ':'')+x.toFixed(4)).join('  ')}`).join('\n');
    document.getElementById('info-direct-mat').textContent = fmtMat(s.lattice);
    document.getElementById('info-recip-mat').textContent = fmtRec(B);

    // 3. Symmetry Analysis
    if (runSym) {
      const tol = parseFloat(document.getElementById('sym-tol').value) || 0.001;
      const sym = analyzeSymmetry(tol);
      renderSymmetryUI(sym);
    }

    // 4. Magnetic UI
    renderMagneticUI();

    // 5. Atoms Table
    renderAtomsTable();

    // 6. Supercell Preview Count
    updateSupercellPreview();

    // 7. VASP File Preview
    refreshVaspPreview();

    // 8. 3D Scene
    syncSelectionUI();
    rebuildScene();
  }

  function renderSymmetryUI(sym) {
    const p = getLatticeParams(state.structure.lattice);
    const vPerAtom = p.vol / Math.max(1, state.structure.atoms.length);
    document.getElementById('info-sg').textContent = sym.estSG;
    document.getElementById('sym-system').textContent = sym.system;
    document.getElementById('sym-centering').textContent = sym.centering;
    document.getElementById('sym-pg').textContent = `${sym.centering} · ${sym.pg}`;
    document.getElementById('sym-sg').textContent = sym.estSG;
    document.getElementById('sym-nops').textContent = `${sym.nOps} (${sym.nPg} PG)`;
    document.getElementById('sym-inv').textContent = sym.hasInversion ? 'Yes (Centrosym.)' : 'No (Non-centrosym.)';
    document.getElementById('sym-bulk-meta').textContent = `${vPerAtom.toFixed(2)} Å³ · ${(p.c/(p.a||1)).toFixed(3)}`;
    document.getElementById('sym-orbit-count').textContent = `${sym.orbits.length} Wyckoff`;

    const orbEl = document.getElementById('sym-orbits-list');
    const econEl = document.getElementById('econ-list');
    orbEl.innerHTML = '';
    econEl.innerHTML = '';

    sym.orbits.forEach((o) => {
      const d = document.createElement('div');
      d.className = 'flex items-center justify-between px-1.5 py-1 rounded border border-subtle hover:bg-[var(--st-bg-hover)] cursor-pointer';
      d.innerHTML = `
        <span class="font-mono-code font-semibold text-main">${o.wyckoff} <b>${o.el}</b> <span class="text-mut font-normal">[×${o.siteSymOrder}]</span></span>
        <span class="font-mono-code text-sub">(${o.repFrac.map(x=>x.toFixed(4)).join(', ')})</span>
      `;
      d.addEventListener('click', () => {
        state.selectedAtomIndices = [...o.indices];
        syncSelectionUI();
        rebuildScene();
        logConsole(`Wyckoff ${o.wyckoff} (${o.el}): frac=(${o.repFrac.map(x=>x.toFixed(4)).join(', ')}), ${o.indices.length} sites`);
      });
      orbEl.appendChild(d);

      const ec = computeSiteECoN(o.repIdx);
      const erow = document.createElement('div');
      erow.className = 'px-1.5 py-1 rounded border border-subtle space-y-0.5';
      erow.innerHTML = `
        <div class="flex justify-between">
          <span class="font-bold text-main">${o.wyckoff} (${o.el})</span>
          <span class="text-blue-500 font-bold">ECoN = ${ec.econ.toFixed(2)} <span class="text-mut font-normal">(CN ${ec.cn})</span></span>
        </div>
        <div class="flex justify-between text-[9.5px] text-sub">
          <span>l̄ = ${ec.lAvg.toFixed(3)} Å [${ec.lMin.toFixed(2)}–${ec.lMax.toFixed(2)}]</span>
          <span>D = ${ec.distortion.toFixed(4)}${ec.polyVol > 0.01 ? ` · Vp=${ec.polyVol.toFixed(2)} Å³` : ''}</span>
        </div>
        ${ec.bvs ? `<div class="text-[9.5px] text-emerald-600 dark:text-emerald-400">BVS: ${ec.bvs.map(b => `${b.label} = ${b.val.toFixed(2)} v.u.`).join(' | ')}</div>` : ''}
      `;
      econEl.appendChild(erow);
    });

    const nnEl = document.getElementById('nn-pairs-list');
    const nnPairs = computePairwiseNNBonds();
    nnEl.innerHTML = nnPairs.map(x =>
      `<div class="flex justify-between px-1 py-0.5 rounded hover:bg-[var(--st-bg-hover)]"><span class="font-semibold text-main">${x.pair}</span><span>${x.d.toFixed(4)} Å</span></div>`
    ).join('') || '<div class="text-mut">No pairs within range</div>';

    // Multi-Tolerance Symmetry Breaking Scan (like spglib/pymatgen symprec scan)
    const curTol = parseFloat(document.getElementById('sym-tol').value) || 0.001;
    const savedSym = state.symmetryResult;
    const scanTols = [0.0005, 0.001, 0.005, 0.01, 0.05, 0.1];
    const scanResults = scanTols.map(t => {
      const r = analyzeSymmetry(t);
      return { tol: t, sg: r.estSG, pg: r.pg, nOps: r.nOps };
    });
    state.symmetryResult = savedSym; // restore active tolerance result

    const ladderEl = document.getElementById('sym-tol-ladder');
    ladderEl.innerHTML = scanResults.map(r => {
      const active = Math.abs(r.tol - curTol) < 1e-6;
      return `<button class="v-btn py-0.5 px-1 flex-col leading-tight ${active ? 'v-btn-active' : ''}" data-scan-tol="${r.tol}">
        <span class="text-[8.5px] text-mut">${r.tol} Å</span>
        <span class="font-bold text-[9.5px] truncate max-w-full">${r.sg.split(' ')[0]}</span>
      </button>`;
    }).join('');
    ladderEl.querySelectorAll('[data-scan-tol]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = parseFloat(btn.dataset.scanTol);
        document.getElementById('sym-tol').value = t;
        const symNew = analyzeSymmetry(t);
        renderSymmetryUI(symNew);
        logConsole(`symprec=${t} Å → ${symNew.estSG} (PG ${symNew.pg}, ${symNew.nOps} ops)`, 'accent');
      });
    });

    const tightSG = scanResults[0];
    const looseSG = scanResults[scanResults.length - 1];
    const brkBox = document.getElementById('sym-breaking-box');
    if (tightSG.sg !== looseSG.sg || tightSG.nOps !== looseSG.nOps) {
      brkBox.classList.remove('hidden');
      document.getElementById('sym-breaking-text').textContent =
        `${looseSG.sg} (${looseSG.nOps} ops, parent) → ${tightSG.sg} (${tightSG.nOps} ops, relaxed)`;
    } else {
      brkBox.classList.add('hidden');
    }

  }

  function renderMagneticUI() {
    const s = state.structure;
    const listEl = document.getElementById('mag-atom-list');
    listEl.innerHTML = '';
    let netZ = 0;
    // Every atom gets a moment field so any site can be set by hand (D-128); very large cells list only the
    // atoms that carry a moment, and the rest are set by element or selection above.
    const LIST_ALL = 400;
    const ncol = state.magMode === 'noncollinear';
    s.atoms.forEach((a, i) => {
      netZ += a.mag[2];
      const mLen = vNorm(a.mag);
      if (mLen < 0.01 && s.atoms.length > LIST_ALL) return;
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--st-bg-hover)]';
      const colorCls = a.mag[2] > 0.05 ? 'text-rose-500 font-semibold' : (a.mag[2] < -0.05 ? 'text-sky-500 font-semibold' : 'text-mut');
      const val = ncol
        ? `<span class="${colorCls}">${a.mag.map(x=>x.toFixed(1)).join(',')}</span>`
        : `<input type="number" step="0.1" value="${Number(a.mag[2].toFixed(3))}" class="v-input w-16 py-0 text-center font-mono-code text-[10px] ${colorCls} mag-atom-val" data-idx="${i}" aria-label="Moment of atom ${i+1} (${a.el}) in Bohr magnetons" />`;
      row.innerHTML = `
        <span class="flex-1">#${i+1} <b>${a.el}</b></span>
        ${val}
        <button class="v-btn py-0 px-1.5 text-[10px] flip-spin-btn" data-idx="${i}" title="Flip spin" aria-label="Flip the spin of atom ${i+1}">±</button>
      `;
      listEl.appendChild(row);
    });
    if (listEl.children.length === 0) {
      listEl.innerHTML = '<div class="text-mut text-center py-2">All moments are 0.0 μB; choose an ordering above.</div>';
    }
    listEl.querySelectorAll('.flip-spin-btn').forEach(btn => btn.addEventListener('click', e => {
      const idx = Number(e.currentTarget.dataset.idx);
      pushHistory();
      const a = state.structure.atoms[idx];
      a.mag = a.mag.map(x => -x);
      setArrows(true);
      renderMagneticUI();
      refreshVaspPreview();
      rebuildScene();
      notifyStudio();
    }));
    listEl.querySelectorAll('.mag-atom-val').forEach(inp => inp.addEventListener('change', e => {
      const idx = Number(e.currentTarget.dataset.idx);
      const v = Number(e.currentTarget.value);
      if (!Number.isFinite(v)) return;
      pushHistory();
      state.structure.atoms[idx].mag = [0, 0, v];
      setArrows(true);
      renderMagneticUI();
      refreshVaspPreview();
      rebuildScene();
      notifyStudio();
    }));

    document.getElementById('mag-total-net').textContent = `Net Mz: ${netZ.toFixed(2)} μB`;
    document.getElementById('magmom-output').value = generateMAGMOMString();
  }

  function renderAtomsTable() {
    const s = state.structure;
    const filter = (document.getElementById('atom-filter').value || '').trim().toLowerCase();
    const body = document.getElementById('atoms-table-body');
    body.innerHTML = '';
    s.atoms.forEach((a, i) => {
      if (filter && !a.el.toLowerCase().includes(filter) && !String(i+1).includes(filter)) return;
      const isSel = state.selectedAtomIndices.includes(i);
      const row = document.createElement('div');
      row.className = `flex items-center justify-between py-1 px-1 cursor-pointer ${isSel ? 'bg-[var(--st-bg-active)] font-semibold' : 'hover:bg-[var(--st-bg-hover)]'}`;
      row.innerHTML = `
        <span class="w-12">#${i+1} <b>${a.el}</b></span>
        <span class="flex-1 text-sub">${a.frac.map(x=>x.toFixed(3)).join(' ')}</span>
        <span class="text-[9.5px] px-1 rounded ${a.sel.every(Boolean) ? 'text-green-600' : 'text-amber-500'}">${a.sel.map(b=>b?'T':'F').join('')}</span>
      `;
      row.addEventListener('click', (e) => {
        applyPick(e, [i], true);
        syncSelectionUI();
        renderAtomsTable();
        rebuildScene();
      });
      body.appendChild(row);
    });
  }

  function refreshVaspPreview() {
    const label = document.getElementById('vasp-file-label');
    const ta = document.getElementById('vasp-file-preview');
    label.textContent = state.activeVaspFile;
    // INCAR and KPOINTS are made in the Input Builder (D-108); this tab previews POSCAR.
    ta.value = generatePOSCAR();
    notifyStudio();
  }

  function updateSupercellPreview() {
    const na = Math.max(1, parseInt(document.getElementById('sc-na').value,10) || 1);
    const nb = Math.max(1, parseInt(document.getElementById('sc-nb').value,10) || 1);
    const nc = Math.max(1, parseInt(document.getElementById('sc-nc').value,10) || 1);
    const mult = na * nb * nc;
    const nat = state.structure ? state.structure.atoms.length * mult : 0;
    document.getElementById('sc-preview-count').textContent = `×${mult} (${nat} atoms)`;
  }

  // =========================================================================
  // 10. SUPERCELL, MATRIX TRANSFORM & SLAB OPERATIONS
  // =========================================================================
  function applyTransformationMatrix(P) {
    const det = matDet3(P);
    if (Math.abs(det) < 1e-4) { showToast('Singular matrix: det(P) cannot be 0'); return; }
    if (Math.abs(det) > 64) { showToast('Transformation too large (|det(P)| > 64)'); return; }
    const invP = matInv3(P);
    if (!invP) return;

    pushHistory();
    const s = state.structure;
    const oldL = s.lattice;
    const newL = matMul3(P, oldL);

    // Find bounding box of new unit cell corners in old fractional coordinates
    const corners = [];
    for (let i=0;i<=1;i++) for (let j=0;j<=1;j++) for (let k=0;k<=1;k++) {
      corners.push([
        i*P[0][0] + j*P[1][0] + k*P[2][0],
        i*P[0][1] + j*P[1][1] + k*P[2][1],
        i*P[0][2] + j*P[1][2] + k*P[2][2]
      ]);
    }
    const mins = [0,1,2].map(d => Math.floor(Math.min(...corners.map(c => c[d]))) - 1);
    const maxs = [0,1,2].map(d => Math.ceil(Math.max(...corners.map(c => c[d]))) + 1);

    const newAtoms = [];
    for (const a of s.atoms) {
      for (let n0=mins[0]; n0<=maxs[0]; n0++) {
        for (let n1=mins[1]; n1<=maxs[1]; n1++) {
          for (let n2=mins[2]; n2<=maxs[2]; n2++) {
            const fOld = [a.frac[0]+n0, a.frac[1]+n1, a.frac[2]+n2];
            const fNew = [
              fOld[0]*invP[0][0] + fOld[1]*invP[1][0] + fOld[2]*invP[2][0],
              fOld[0]*invP[0][1] + fOld[1]*invP[1][1] + fOld[2]*invP[2][1],
              fOld[0]*invP[0][2] + fOld[1]*invP[1][2] + fOld[2]*invP[2][2]
            ];
            if (fNew[0] >= -1e-4 && fNew[0] < 1 - 1e-4 &&
                fNew[1] >= -1e-4 && fNew[1] < 1 - 1e-4 &&
                fNew[2] >= -1e-4 && fNew[2] < 1 - 1e-4) {
              const wrapped = fNew.map(wrap01);
              const dup = newAtoms.some(ex => pbcDist(ex.frac, wrapped, newL) < 0.08);
              if (!dup) {
                newAtoms.push({ el: a.el, frac: wrapped, mag: [...a.mag], sel: [...a.sel] });
              }
            }
          }
        }
      }
    }
    if (newAtoms.length === 0) { showToast('No atoms generated by matrix'); return; }
    s.lattice = newL;
    s.atoms = newAtoms;
    s.cifSG = null;
    state.selectedAtomIndices = [];
    state.measurements = [];
    logConsole(`Applied transformation (det=${det.toFixed(2)}) → ${newAtoms.length} atoms`, 'accent');
    showToast(`Transformed cell: ${newAtoms.length} atoms`);
    refreshAllUI(true);
    fitCameraToStructure();
  }

  // =========================================================================
  // 11. EVENT LISTENERS & WIRING
  // =========================================================================
  function setStyleMode(mode) {
    state.styleMode = mode;
    document.querySelectorAll('#style-mode-group button').forEach(b => {
      b.classList.toggle('v-btn-active', b.dataset.styleMode === mode);
    });
    rebuildScene();
  }

  function loadSample(key, runSym = true) {
    state.structure = cloneStructure(SAMPLES[key]);
    const sel = document.getElementById('sample-select');
    if (sel) sel.value = key;
    state.history = [];
    state.future = [];
    syncHistoryButtons();
    state.selectedAtomIndices = [];
    state.measurements = [];
    state.speciesConfig = {};
    refreshAllUI(runSym);
    setCameraViewDirection([1.1, 0.75, 1.35], [0, 0, 1]);
    fitCameraToStructure();
    logConsole(`Loaded ${state.structure.name} (${state.structure.atoms.length} atoms)`, 'accent');
  }

  // Header Controls
  document.getElementById('sample-select').addEventListener('change', e => {
    const v = e.target.value;
    if (v.startsWith('site:')) {
      const t = window.SiteBridge && window.SiteBridge.templates.find(x => 'site:' + x.id === v);
      if (t) { loadStructureText(t.poscar, 'POSCAR', t.label); e.target.value = v; setCameraViewDirection([1.1, 0.75, 1.35], [0, 0, 1]); fitCameraToStructure(); }
      return;
    }
    loadSample(v);
  });
  document.getElementById('btn-import-file').addEventListener('click', () => document.getElementById('file-input').click());
  document.getElementById('file-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    // A CHGCAR, ELFCAR, LOCPOT and the like opens in the Volume tab (volume.ts, D-144).
    if (window.SiteVolume && window.SiteVolume.claims(file.name)) { window.SiteVolume.open(file); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        pushHistory();
        state.structure = autoParseStructure(String(reader.result), file.name);
        state.selectedAtomIndices = [];
        state.measurements = [];
        state.speciesConfig = {};
        refreshAllUI(true);
        fitCameraToStructure();
        logConsole(`Imported ${file.name} (${state.structure.atoms.length} atoms)`, 'accent');
        markOwnStructure();
        showToast(`Loaded ${file.name}`);
      } catch (err) {
        showToast(`Parse error: ${err.message}`);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // Paste Modal
  const pasteModal = document.getElementById('paste-modal');
  const closePaste = () => { pasteModal.classList.add('hidden'); pasteModal.classList.remove('flex'); };
  document.getElementById('btn-paste-modal').addEventListener('click', () => {
    pasteModal.classList.remove('hidden'); pasteModal.classList.add('flex');
    document.getElementById('paste-textarea').focus();
  });
  document.getElementById('btn-close-paste').addEventListener('click', closePaste);
  document.getElementById('btn-cancel-paste').addEventListener('click', closePaste);
  document.getElementById('btn-load-paste').addEventListener('click', () => {
    const txt = document.getElementById('paste-textarea').value.trim();
    if (!txt) return;
    try {
      pushHistory();
      state.structure = autoParseStructure(txt, 'Pasted Structure');
      state.selectedAtomIndices = [];
      state.measurements = [];
      state.speciesConfig = {};
      refreshAllUI(true);
      fitCameraToStructure();
      closePaste();
      showToast(`Loaded ${state.structure.atoms.length} atoms`);
    } catch (err) {
      showToast(`Parse error: ${err.message}`);
    }
  });

  document.getElementById('btn-undo').addEventListener('click', () => { if (undoStep()) fitCameraToStructure(); });
  const redoBtn = document.getElementById('btn-redo');
  if (redoBtn) redoBtn.addEventListener('click', () => { if (redoStep()) fitCameraToStructure(); });

  // The site export gate (B-rule errors need a reason) wraps the download when the bridge is present.
  document.getElementById('btn-export-poscar').addEventListener('click', () => {
    // POSCAR has no field for moments: when any is set, MAGMOM goes into the comment line so the file keeps them
    // (VASP ignores that line; the Builder reads them back). D-132.
    const withMoments = (text) => {
      const s = state.structure;
      if (!s || !s.atoms.some((a) => a.mag.some((v) => Math.abs(v) > 1e-4))) return text;
      const nl = text.indexOf('\n');
      const m = generateMAGMOMString();
      showToast('MAGMOM saved in the POSCAR comment line; copy it into INCAR');
      return `${text.slice(0, nl).trim()} | ${m}${text.slice(nl)}`;
    };
    if (window.StudioExportGate) window.StudioExportGate(generatePOSCAR(), (text) => downloadTextFile('POSCAR', withMoments(text)));
    else downloadTextFile('POSCAR', withMoments(generatePOSCAR()));
  });
  document.getElementById('btn-export-cif').addEventListener('click', () => downloadTextFile('structure.cif', generateCIF()));
  // Magnetic CIF (D-134): VESTA reads the moments from it and draws them as arrows. Atoms in POSCAR order.
  function exportMcif() {
    const s = state.structure;
    if (!s || !window.SiteBridge || !window.SiteBridge.mcif) { showToast('The exporter is still loading. Try again in a moment.'); return; }
    const order = poscarOrder(s.atoms).map((i) => s.atoms[i]);
    const nc = state.magMode === 'noncollinear';
    // Each arrow as a vector in space, in the direction the Builder draws it (D-137); |m| is kept.
    const vec = (a) => {
      const m = nc ? Math.hypot(a.mag[0], a.mag[1], a.mag[2]) : Math.abs(a.mag[2]);
      if (m < 1e-6) return [0, 0, 0];
      return arrowDir(nc ? a.mag : [0, 0, a.mag[2]]).map((x) => x * m);
    };
    const tag = magTag && magTag.sig === momentSig() ? magTag.tag : '';
    const title = [s.name || 'structure', tag].filter(Boolean).join(' ');
    try {
      const text = window.SiteBridge.mcif({
        structure: { lattice: s.lattice, species: order.map((a) => a.el), frac: order.map((a) => a.frac) },
        moments: order.map(vec),
        title,
        note: nc
          ? 'Arrows are the non-collinear moments as set in the Builder.'
          : `Collinear moments have no direction in space in VASP; each arrow points as the Builder draws it (along z${state.vecTiltDeg > 0 ? `, tilted ${state.vecTiltDeg} degrees for visibility` : ''}).`,
      });
      const base = title.replace(/[^a-z0-9_-]+/gi, '_');
      downloadTextFile(`${base}.mcif`, text);
      if (!s.atoms.some((a) => a.mag.some((x) => Math.abs(x) > 1e-4))) showToast('No moments set: the file has no arrows');
    } catch (e) {
      showToast(`Could not write the .mcif: ${e.message}`);
    }
  }
  document.getElementById('btn-export-mcif').addEventListener('click', exportMcif);
  document.getElementById('btn-mcif-magnetic').addEventListener('click', exportMcif);
  // High-resolution PNG (D-138): the scene is drawn again at SNAP_SCALE times the viewer size (capped by what the GPU
  // can render, 8192 px on the long side), not copied from the screen, so it stays sharp when zoomed or printed. The
  // file carries a pHYs chunk of 300 DPI so documents place it at print size.
  const SNAP_SCALE = 4;
  const SNAP_DPI = 300;
  const crcTable = (() => {
    const tb = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; }
    return tb;
  })();
  const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function withDpi(png, dpi) {
    // insert a pHYs chunk (pixels per metre, unit = metre) right after IHDR (8-byte signature + 25-byte IHDR chunk)
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21);
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
    dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
    dv.setUint32(17, crc32(chunk.subarray(4, 17)));
    const out = new Uint8Array(png.length + chunk.length);
    out.set(png.subarray(0, 33)); out.set(chunk, 33); out.set(png.subarray(33), 33 + chunk.length);
    return out;
  }
  function snapshotScale() {
    const gl = renderer.getContext();
    const maxGpu = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0], 8192);
    const el = renderer.domElement;
    const longCss = Math.max(el.clientWidth, el.clientHeight, 1);
    return Math.max(1, Math.min(SNAP_SCALE, maxGpu / longCss));
  }
  document.getElementById('btn-snapshot').addEventListener('click', () => {
    const before = renderer.getPixelRatio();
    const scale = snapshotScale();
    const restore = () => { renderer.setPixelRatio(before); renderer.render(scene, activeCam); invalidate(); };
    try {
      renderer.setPixelRatio(scale);
      renderer.render(scene, activeCam);
      const el = renderer.domElement;
      const w = el.width, h = el.height;
      el.toBlob(async (blob) => {
        try {
          if (!blob) throw new Error('the browser could not encode the image');
          const bytes = withDpi(new Uint8Array(await blob.arrayBuffer()), SNAP_DPI);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
          a.download = `${(state.structure.name || 'vesta').replace(/[^a-z0-9]/gi, '_')}_${w}x${h}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          showToast(`Saved PNG, ${w} x ${h} px at ${SNAP_DPI} DPI`);
        } catch (e) {
          showToast(`Could not save the image: ${e.message}`);
        } finally {
          restore();
        }
      }, 'image/png');
    } catch (e) {
      restore();
      showToast(`Could not save the image: ${e.message}`);
    }
  });

  // Theme: follow the site (html[data-theme], or prefers-color-scheme when unset). The site shell owns the
  // switch; the viewer only redraws its lines and labels when the theme changes.
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function siteIsDark() {
    const t = document.documentElement.dataset.theme;
    if (t === 'dark' || t === 'light') return t === 'dark';
    return !!(darkQuery && darkQuery.matches);
  }
  function syncTheme() {
    invalidate();
    const dark = siteIsDark();
    if (dark === state.dark) return;
    state.dark = dark;
    rebuildScene();
    notifyStudio();
  }
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', syncTheme);

  // Sidebar Toggles
  document.getElementById('btn-toggle-left').addEventListener('click', (e) => {
    const lp = document.getElementById('left-sidebar');
    lp.classList.toggle('hidden');
    const on = !lp.classList.contains('hidden');
    e.currentTarget.classList.toggle('v-btn-active', on);
    e.currentTarget.setAttribute('aria-pressed', String(on));
    setTimeout(updateCameraTransform, 20);
  });
  document.getElementById('btn-toggle-right').addEventListener('click', (e) => {
    const rw = document.getElementById('right-workbench');
    rw.classList.toggle('hidden');
    e.currentTarget.classList.toggle('v-btn-active', !rw.classList.contains('hidden'));
    e.currentTarget.setAttribute('aria-pressed', String(!rw.classList.contains('hidden')));
    setTimeout(updateCameraTransform, 20);
  });
  document.getElementById('btn-toggle-console').addEventListener('click', () => {
    document.getElementById('console-panel').classList.toggle('hidden');
    setTimeout(updateCameraTransform, 20);
  });
  document.getElementById('btn-clear-console').addEventListener('click', () => {
    document.getElementById('console-log').innerHTML = '';
  });

  // Tool Strip
  const TOOL_HINTS = {
    rotate: 'Drag to rotate · Right-drag to pan · Scroll to zoom · Drop files or a folder to open',
    select: 'Click an atom to select it · Shift+click adds or removes · Ctrl+click removes · drag rotates',
    box: 'Drag a box over atoms to select them · Shift adds · Ctrl removes · a click picks one atom',
    pan: 'Drag to pan/translate the view',
    zoom: 'Drag up/down or scroll to zoom',
    distance: 'Click 2 atoms to measure bond distance (Å)',
    angle: 'Click 3 atoms to measure bond angle (°)',
    dihedral: 'Click 4 atoms to measure dihedral angle (°)'
  };
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.tool = btn.dataset.tool;
      state.measureQueue = [];
      document.querySelectorAll('.tool-btn[data-tool]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('hud-tool-hint').textContent = TOOL_HINTS[state.tool];
    });
  });
  document.getElementById('btn-fit-tool').addEventListener('click', fitCameraToStructure);
  document.getElementById('btn-clear-meas').addEventListener('click', () => {
    state.measurements = [];
    state.measureQueue = [];
    state.selectedAtomIndices = [];
    syncSelectionUI();
    rebuildScene();
    showToast('Cleared measurements & selection');
  });

  // Left & Right Panel Tabs
  document.querySelectorAll('[data-left-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-left-tab]').forEach(b => b.classList.toggle('active', b === btn));
      ['style','objects','lattice'].forEach(t => {
        document.getElementById(`left-tab-${t}`).classList.toggle('hidden', t !== btn.dataset.leftTab);
      });
    });
  });
  document.querySelectorAll('[data-right-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-right-tab]').forEach(b => b.classList.toggle('active', b === btn));
      ['molecule','supercell','catalyst','symmetry','magnetic','atoms','volume','vasp','checks'].forEach(t => {
        const panel = document.getElementById(`right-tab-${t}`);
        if (panel) panel.classList.toggle('hidden', t !== btn.dataset.rightTab);
      });
    });
  });

  // Style Controls
  document.querySelectorAll('#style-mode-group button').forEach(btn => {
    btn.addEventListener('click', () => setStyleMode(btn.dataset.styleMode));
  });
  document.getElementById('chk-unitcell').addEventListener('change', e => { state.showUnitCell = e.target.checked; rebuildScene(); });
  document.getElementById('chk-vectors').addEventListener('change', e => { state.showVectors = e.target.checked; rebuildScene(); });
  // Display: bonds on or off (atoms keep their ball size), arrow length rule, lattice planes (D-129).
  // @source S-050 (d-spacing from the reciprocal lattice, design.ts), S-065 (ISIF = 2 relaxes ions at a fixed cell)
  document.getElementById('chk-bonds').addEventListener('change', e => { state.showBonds = e.target.checked; rebuildScene(); });
  document.getElementById('chk-vec-by-moment').addEventListener('change', e => { state.vecByMoment = e.target.checked; rebuildScene(); });
  const D = () => (window.SiteBridge && window.SiteBridge.design) || null;
  const designStatus = (t, err) => {
    const el = document.getElementById('design-status');
    if (el) { el.textContent = t; el.classList.toggle('text-red-500', !!err); }
  };
  document.getElementById('btn-plane-show').addEventListener('click', () => {
    const hkl = ['plane-h', 'plane-k', 'plane-l'].map(id => Math.round(Number(document.getElementById(id).value) || 0));
    const info = document.getElementById('plane-info');
    try {
      const polys = D().planePolygons(hkl);
      const d = D().dSpacing(state.structure.lattice, hkl);
      const color = document.getElementById('plane-color')?.value || '#8b5cf6';
      const opacity = Math.min(1, Math.max(0.05, Number(document.getElementById('plane-opacity')?.value) || 0.28));
      state.planes = state.planes.filter((p) => p.hkl.join() !== hkl.join());
      state.planes.push({ hkl, polys, color, opacity });
      info.textContent = `(${hkl.join(' ')}): ${polys.length} plane${polys.length === 1 ? '' : 's'} cut the cell, spacing d = ${d.toFixed(4)} Å (d = 1/|h b1 + k b2 + l b3|).`;
      info.classList.remove('text-red-500');
    } catch (e) {
      info.textContent = e.message; info.classList.add('text-red-500');
    }
    renderPlaneList();
    rebuildScene();
  });
  document.getElementById('btn-plane-hide').addEventListener('click', () => {
    state.planes = [];
    state.fitPlane = null;
    document.getElementById('plane-info').textContent = '';
    renderPlaneList();
    rebuildScene();
  });
  function renderPlaneList() {
    const box = document.getElementById('plane-list');
    if (!box) return;
    const rows = state.planes.map((p, i) => `<div class="flex items-center justify-between font-mono-code text-[10.5px]"><span><span class="inline-block w-2.5 h-2.5 rounded-sm align-middle" style="background:${p.color}"></span> (${p.hkl.join(' ')})</span><button type="button" class="v-btn py-0 px-1.5 text-[10px]" data-plane-del="${i}" aria-label="Remove the (${p.hkl.join(' ')}) planes">Remove</button></div>`);
    if (state.fitPlane) rows.push(`<div class="flex items-center justify-between text-[10.5px]"><span><span class="inline-block w-2.5 h-2.5 rounded-sm align-middle" style="background:${state.fitPlane.color}"></span> Best plane, ${state.fitPlane.n} atoms</span><button type="button" class="v-btn py-0 px-1.5 text-[10px]" data-plane-del="fit" aria-label="Remove the best plane">Remove</button></div>`);
    box.innerHTML = rows.join('');
    box.querySelectorAll('[data-plane-del]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.planeDel === 'fit') state.fitPlane = null; else state.planes.splice(Number(b.dataset.planeDel), 1);
      renderPlaneList();
      rebuildScene();
    }));
  }
  // Best plane through the selected atoms (D-151): least squares, with the nearest (hkl) and the deviations.
  document.getElementById('btn-plane-fit')?.addEventListener('click', () => {
    const info = document.getElementById('plane-info');
    const P = window.SiteBridge && window.SiteBridge.planeFit;
    const s = state.structure;
    const sel = state.selectedAtomIndices;
    if (!P || !s) return;
    try {
      // each selected atom at the copy closest to the first one, so the atoms form one group
      const f0 = s.atoms[sel[0]] ? s.atoms[sel[0]].frac : [0, 0, 0];
      const pts = sel.map((i) => { const f = s.atoms[i].frac; return fracToCart(f.map((x, k) => x - Math.round(x - f0[k])), s.lattice); });
      const fit = P.bestFitPlane(pts);
      const m = P.millerOfNormal(s.lattice, fit.normal);
      state.fitPlane = { corners: P.planePatch(fit, pts, 1), color: document.getElementById('plane-color')?.value || '#8b5cf6', n: pts.length };
      const nrm = fit.normal.map((x) => x.toFixed(3)).join(', ');
      info.textContent = `Best plane through ${pts.length} atoms: normal (${nrm}) in Cartesian axes, ${fit.offset.toFixed(3)} Å from the origin; RMS distance of the atoms ${fit.rms.toFixed(3)} Å, largest ${fit.maxDev.toFixed(3)} Å. Nearest lattice plane (${m.hkl.join(' ')}), ${m.angleDeg.toFixed(2)}° away.`;
      info.classList.remove('text-red-500');
      logConsole(info.textContent, 'accent');
    } catch (e) {
      info.textContent = sel.length < 3 ? 'Select three atoms or more first.' : e.message;
      info.classList.add('text-red-500');
    }
    renderPlaneList();
    rebuildScene();
  });
  // Vectors on atoms (D-151, VESTA's Vectors dialog): a direction in a, b, c or Cartesian axes, a length, a colour.
  function renderVectorList() {
    const box = document.getElementById('vec-list');
    if (!box) return;
    box.innerHTML = state.vectors.length
      ? state.vectors.map((v, i) => `<div class="flex items-center justify-between font-mono-code text-[10.5px]"><span><span class="inline-block w-2.5 h-2.5 rounded-sm align-middle" style="background:${v.color}"></span> [${v.label}] on ${v.atoms.length} atom${v.atoms.length === 1 ? '' : 's'}</span><button type="button" class="v-btn py-0 px-1.5 text-[10px]" data-vec-del="${i}" aria-label="Remove the vector ${v.label}">Remove</button></div>`).join('')
      : '<div class="text-[10px] text-mut">No vectors.</div>';
    box.querySelectorAll('[data-vec-del]').forEach((b) => b.addEventListener('click', () => { state.vectors.splice(Number(b.dataset.vecDel), 1); renderVectorList(); rebuildScene(); }));
  }
  document.getElementById('btn-vec-add')?.addEventListener('click', () => {
    const s = state.structure;
    const t = editTargets();
    if (!s || !t.length) { showToast('Select atoms first.'); return; }
    const uvw = ['vec-u', 'vec-v', 'vec-w'].map((id) => Number(document.getElementById(id).value));
    const len = Number(document.getElementById('vec-len').value);
    if (!uvw.every(Number.isFinite) || uvw.every((x) => x === 0)) { showToast('The direction needs a number that is not zero.'); return; }
    if (!(len > 0 && len <= 20)) { showToast('The length is in Å, above 0 and at most 20.'); return; }
    const frame = document.getElementById('vec-frame').value;
    const d = frame === 'cart' ? uvw : fracToCart(uvw, s.lattice);
    const dn = vNorm(d);
    state.vectors.push({ n: s.atoms.length, atoms: t.slice(), dir: d.map((x) => (x / dn) * len), color: document.getElementById('vec-color').value || '#0ea5e9', label: `${uvw.join(' ')}${frame === 'cart' ? ' Cartesian' : ''}` });
    renderVectorList();
    rebuildScene();
  });
  document.getElementById('btn-vec-clear')?.addEventListener('click', () => { state.vectors = []; renderVectorList(); rebuildScene(); });
  renderVectorList();
  renderPlaneList();
  const symOf = (v) => { const t = (v || '').trim(); return t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : ''; };
  document.getElementById('btn-dope').addEventListener('click', () => {
    const s = state.structure;
    const from = symOf(document.getElementById('dope-from').value);
    const to = symOf(document.getElementById('dope-to').value);
    const count = Number(document.getElementById('dope-count').value);
    const seed = Math.round(Number(document.getElementById('dope-seed').value) || 0);
    try {
      const r = D().dope(s.atoms.map(a => a.el), from, to, count, seed);
      pushHistory();
      r.changed.forEach(i => { s.atoms[i].el = to; delete s.atoms[i].label; });
      s.cifSG = null;
      refreshAllUI(true);
      designStatus(`Replaced ${r.changed.length} of ${r.hostCount} ${from} sites by ${to} (atoms ${r.changed.map(i => i + 1).join(', ')}, seed ${seed}). This is one random arrangement: try other seeds and compare their energies.`);
      showToast(`Doped ${r.changed.length} ${from} → ${to}`);
    } catch (e) { designStatus(e.message, true); }
  });
  document.getElementById('btn-strain').addEventListener('click', () => {
    const pct = ['strain-a', 'strain-b', 'strain-c'].map(id => Number(document.getElementById(id).value) || 0);
    if (pct.some(x => x <= -50 || x >= 50)) { designStatus('Choose strains between -50 and 50 %.', true); return; }
    if (pct.every(x => x === 0)) { designStatus('Enter a strain for at least one axis.', true); return; }
    pushHistory();
    state.structure.lattice = D().strainLattice(state.structure.lattice, pct);
    state.structure.cifSG = null;
    refreshAllUI(true);
    designStatus(`Strained a, b, c by ${pct.map(x => `${x > 0 ? '+' : ''}${x}`).join(', ')} %. The atoms moved with the cell; relax the positions (ISIF = 2) at this fixed cell.`);
  });
  document.getElementById('btn-rattle').addEventListener('click', () => {
    const amp = Number(document.getElementById('rattle-amp').value);
    const seed = Math.round(Number(document.getElementById('rattle-seed').value) || 0);
    const s = state.structure;
    try {
      const f = D().rattle(s.atoms.map(a => a.frac), s.lattice, amp, seed);
      pushHistory();
      s.atoms.forEach((a, i) => { a.frac = f[i]; });
      s.cifSG = null;
      refreshAllUI(true);
      designStatus(`Moved every atom by up to ${amp} Å in each direction (seed ${seed}). The symmetry is now lower; relax before reading energies.`);
    } catch (e) { designStatus(e.message, true); }
  });
  // Spin arrows are drawn once the reader chooses an ordering or sets a moment, not for every structure (D-128).
  function setArrows(on) {
    state.showVectors = !!on;
    const c = document.getElementById('chk-vectors');
    if (c) c.checked = !!on;
  }
  document.getElementById('chk-labels').addEventListener('change', e => { state.showLabels = e.target.checked; syncLabelControls(); updateProjectedLabels(); });
  // Label settings (D-154)
  function syncLabelControls() {
    const box = document.getElementById('lbl-opts');
    if (box) box.hidden = !state.showLabels;
    const which = document.getElementById('lbl-which');
    if (!which || !state.structure) return;
    const els = [...new Set(state.structure.atoms.map((a) => a.el))];
    const want = ['all', 'selected', ...els];
    const have = [...which.options].map((o) => o.value);
    if (want.join() !== have.join()) {
      which.innerHTML = '<option value="all">All atoms</option><option value="selected">Selected atoms</option>' + els.map((e) => `<option value="${e}">Only ${e}</option>`).join('');
      if (!want.includes(state.labels.which)) state.labels.which = 'all';
    }
    which.value = state.labels.which;
  }
  const onLabelSetting = (id, key, read) => document.getElementById(id)?.addEventListener('change', (e) => {
    const v = read(e.target);
    if (v === null) { syncLabelInputs(); return; }
    state.labels[key] = v;
    updateProjectedLabels();
  });
  function syncLabelInputs() {
    const set = (id, v) => { const x = document.getElementById(id); if (x) { if (x.type === 'checkbox') x.checked = v; else x.value = String(v); } };
    set('lbl-text', state.labels.text); set('lbl-copies', state.labels.copies); set('lbl-size', state.labels.size); set('chk-lbl-spread', state.labels.spread); set('chk-lbl-mirror', state.labels.mirror); set('chk-lbl-move', state.labels.move);
  }
  onLabelSetting('lbl-text', 'text', (t) => t.value);
  onLabelSetting('lbl-which', 'which', (t) => t.value);
  onLabelSetting('lbl-copies', 'copies', (t) => t.value);
  onLabelSetting('lbl-size', 'size', (t) => { const v = Number(t.value); return v >= 8 && v <= 20 ? v : null; });
  onLabelSetting('chk-lbl-spread', 'spread', (t) => t.checked);
  onLabelSetting('chk-lbl-mirror', 'mirror', (t) => t.checked);
  onLabelSetting('chk-lbl-move', 'move', (t) => t.checked);
  document.getElementById('lbl-move-reset')?.addEventListener('click', () => { state.labels.offsets = {}; updateProjectedLabels(); });
  selectListeners.push(() => { if (state.showLabels && state.labels.which === 'selected') updateProjectedLabels(); });
  document.getElementById('chk-poly-edges').addEventListener('change', e => { state.showPolyEdges = e.target.checked; rebuildScene(); });
  document.getElementById('chk-ortho').addEventListener('change', e => {
    state.isOrtho = e.target.checked;
    const fov = document.getElementById('persp-fov');
    if (fov) fov.disabled = state.isOrtho;
    updateCameraTransform();
  });
  // Dot surfaces (D-153, VESTA's dotted surface): dots on a sphere of the element radius times a factor
  document.getElementById('chk-dots')?.addEventListener('change', (e) => { state.dots.on = e.target.checked; rebuildScene(); });
  document.getElementById('dots-factor')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (v >= 0.5 && v <= 4) { state.dots.factor = v; if (state.dots.on) rebuildScene(); } else e.target.value = String(state.dots.factor);
  });

  const bindRange = (id, valId, key) => {
    document.getElementById(id).addEventListener('input', e => {
      state[key] = parseFloat(e.target.value);
      document.getElementById(valId).textContent = state[key].toFixed(2);
      rebuildScene();
    });
  };
  bindRange('rng-atom-scale', 'val-atom-scale', 'atomScale');
  bindRange('rng-bond-rad', 'val-bond-rad', 'bondRadius');
  bindRange('rng-bond-cut', 'val-bond-cut', 'bondCutoff');
  bindRange('rng-poly-op', 'val-poly-op', 'polyOpacity');
  bindRange('rng-vec-scale', 'val-vec-scale', 'vecScale');

  // Boundary Controls
  document.getElementById('btn-apply-boundary').addEventListener('click', () => {
    state.boundary = {
      xmin: parseFloat(document.getElementById('bnd-xmin').value) || 0,
      xmax: parseFloat(document.getElementById('bnd-xmax').value) || 1,
      ymin: parseFloat(document.getElementById('bnd-ymin').value) || 0,
      ymax: parseFloat(document.getElementById('bnd-ymax').value) || 1,
      zmin: parseFloat(document.getElementById('bnd-zmin').value) || 0,
      zmax: parseFloat(document.getElementById('bnd-zmax').value) || 1
    };
    rebuildScene();
    showToast('Updated visual boundary');
  });
  // Bond search beyond the boundary and cutoff planes (D-149)
  document.getElementById('sel-bond-search')?.addEventListener('change', (e) => { state.bondSearch = e.target.value; rebuildScene(); });
  function renderCutPlanes() {
    const box = document.getElementById('cut-planes');
    if (!box) return;
    box.innerHTML = state.cutPlanes.length
      ? state.cutPlanes.map((p, i) => `<div class="flex items-center justify-between font-mono-code text-[10.5px]"><span>(${p.h} ${p.k} ${p.l}) at ${p.dist.toFixed(2)} &Aring;</span><button type="button" class="v-btn py-0 px-1.5 text-[10px]" data-cut-del="${i}" aria-label="Remove the (${p.h} ${p.k} ${p.l}) cutoff plane">Remove</button></div>`).join('')
      : '<div class="text-[10px] text-mut">No cutoff planes.</div>';
    box.querySelectorAll('[data-cut-del]').forEach((b) => b.addEventListener('click', () => { state.cutPlanes.splice(Number(b.dataset.cutDel), 1); renderCutPlanes(); rebuildScene(); }));
  }
  document.getElementById('btn-cut-add')?.addEventListener('click', () => {
    const v = (id) => Number(document.getElementById(id).value);
    const h = v('cut-h'), k = v('cut-k'), l = v('cut-l'), dist = v('cut-dist');
    const B = window.SiteBridge && window.SiteBridge.boundary;
    if (![h, k, l].every(Number.isInteger) || (!h && !k && !l)) { showToast('h, k and l are whole numbers, not all zero.'); return; }
    if (!Number.isFinite(dist)) { showToast('The distance is a number in Angstrom.'); return; }
    if (!B || !state.structure) return;
    state.cutPlanes.push({ h, k, l, dist });
    renderCutPlanes();
    rebuildScene();
    showToast(`Atoms beyond ${dist} Å along (${h} ${k} ${l}) are hidden (d = ${B.planeSpacing(state.structure.lattice, h, k, l).toFixed(3)} Å)`);
  });
  document.getElementById('btn-cut-clear')?.addEventListener('click', () => { state.cutPlanes = []; renderCutPlanes(); rebuildScene(); });
  renderCutPlanes();

  // Style of the selected atoms (D-150): colour, ball radius, polyhedron opacity, hide; one undo step each.
  function renderAtomStyleInfo() {
    const info = document.getElementById('ast-info');
    if (!info || !state.structure) return;
    const t = editTargets();
    const styled = state.structure.atoms.filter((a) => a.style).length;
    const hidden = state.structure.atoms.filter((a) => a.style && a.style.hidden).length;
    info.textContent = (t.length
      ? `${t.length} atom${t.length === 1 ? '' : 's'} will change${t.length > state.selectedAtomIndices.length ? ' (Linked: the whole site)' : ''}.`
      : 'Select atoms in the view to style them.') + (styled ? ` ${styled} styled${hidden ? `, ${hidden} hidden` : ''}.` : '');
  }
  selectListeners.push(renderAtomStyleInfo);
  function styleSelection(change, note) {
    const t = editTargets();
    if (!state.structure || !t.length) { showToast('Select atoms first.'); return; }
    pushHistory();
    t.forEach((i) => {
      const a = state.structure.atoms[i];
      const st = change({ ...(a.style || {}) });
      Object.keys(st).forEach((k) => { if (st[k] === undefined || st[k] === false) delete st[k]; });
      if (Object.keys(st).length) a.style = st; else delete a.style;
    });
    state.selectedAtomIndices = state.selectedAtomIndices.filter((i) => !(state.structure.atoms[i].style && state.structure.atoms[i].style.hidden));
    rebuildScene();
    syncSelectionUI();
    logConsole(`${note} (${t.length} atom${t.length === 1 ? '' : 's'})`, 'accent');
  }
  document.getElementById('ast-apply')?.addEventListener('click', () => {
    const colorOn = document.getElementById('ast-color-on').checked;
    const color = document.getElementById('ast-color').value;
    const rTxt = document.getElementById('ast-r').value.trim();
    const pTxt = document.getElementById('ast-poly').value.trim();
    const r = rTxt === '' ? undefined : Number(rTxt);
    const p = pTxt === '' ? undefined : Number(pTxt);
    if (r !== undefined && !(r >= 0.05 && r <= 5)) { showToast('The radius is in Å, from 0.05 to 5 (empty keeps the element radius).'); return; }
    if (p !== undefined && !(p >= 0 && p <= 1)) { showToast('The polyhedron opacity is from 0 to 1 (empty keeps the global value).'); return; }
    styleSelection((st) => ({ ...st, color: colorOn ? color : undefined, r, polyOp: p }), 'Styled the selected atoms');
  });
  document.getElementById('ast-hide')?.addEventListener('click', () => styleSelection((st) => ({ ...st, hidden: true }), 'Hid the selected atoms'));
  document.getElementById('ast-reset')?.addEventListener('click', () => styleSelection(() => ({}), 'Reset the style of the selected atoms'));
  document.getElementById('ast-reset-all')?.addEventListener('click', () => {
    if (!state.structure || !state.structure.atoms.some((a) => a.style)) { showToast('No atom has a style of its own.'); return; }
    pushHistory();
    state.structure.atoms.forEach((a) => { delete a.style; });
    rebuildScene();
    syncSelectionUI();
    logConsole('Every atom drawn with its element style again, hidden atoms shown', 'accent');
  });
  document.getElementById('btn-reset-boundary').addEventListener('click', () => {
    ['xmin','ymin','zmin'].forEach(k => document.getElementById('bnd-'+k).value = '-0.05');
    ['xmax','ymax','zmax'].forEach(k => document.getElementById('bnd-'+k).value = '1.05');
    state.boundary = { xmin:-0.05, xmax:1.05, ymin:-0.05, ymax:1.05, zmin:-0.05, zmax:1.05 };
    rebuildScene();
  });

  // Orientation & Step Rotation Bar
  document.querySelectorAll('.orient-btn[data-axis]').forEach(btn => {
    btn.addEventListener('click', () => {
      const L = state.structure.lattice;
      const B = getReciprocalLattice(L);
      const ax = btn.dataset.axis;
      if (ax === 'a') setCameraViewDirection(L[0], L[2]);
      else if (ax === 'b') setCameraViewDirection(L[1], L[2]);
      else if (ax === 'c') setCameraViewDirection(L[2], L[1]);
      else if (ax === 'a*') setCameraViewDirection(B[0], L[2]);
      else if (ax === 'b*') setCameraViewDirection(B[1], L[2]);
      else if (ax === 'c*') setCameraViewDirection(B[2], L[1]);
      else setCameraViewDirection([1.1, 0.75, 1.35], [0, 0, 1]);
    });
  });
  // Orientation (VESTA Objects > Orientation, D-141): look along a direction [u v w] = u a + v b + w c, or along the
  // normal of the plane (h k l), which is h a* + k b* + l c*.
  const orientNum = (id) => Number(document.getElementById(id).value);
  const orientGo = (kind) => {
    const L = state.structure.lattice;
    const v = ['1', '2', '3'].map((n) => orientNum(`orient-${kind}-${n}`));
    if (v.some((x) => !Number.isFinite(x)) || v.every((x) => x === 0)) { showToast('Give three numbers, not all zero'); return; }
    const basis = kind === 'uvw' ? L : getReciprocalLattice(L);
    const dir = [0, 1, 2].map((j) => v[0] * basis[0][j] + v[1] * basis[1][j] + v[2] * basis[2][j]);
    const n = vNorm(dir);
    const c = L[2], cn = vNorm(c);
    const up = Math.abs((dir[0] * c[0] + dir[1] * c[1] + dir[2] * c[2]) / (n * cn)) > 0.98 ? L[1] : L[2];
    setCameraViewDirection(dir, up);
    logConsole(kind === 'uvw' ? `View along [${v.join(' ')}]` : `View along the normal of (${v.join(' ')})`, 'accent');
  };
  document.getElementById('btn-orient-uvw').addEventListener('click', () => orientGo('uvw'));
  document.getElementById('btn-orient-hkl').addEventListener('click', () => orientGo('hkl'));
  // Unit cell lines
  document.getElementById('sel-cell-mode').addEventListener('change', (e) => { state.cellMode = e.target.value; rebuildScene(); });
  document.getElementById('sel-cell-style').addEventListener('change', (e) => { state.cellStyle = e.target.value; rebuildScene(); });
  document.getElementById('num-cell-width').addEventListener('change', (e) => {
    const w = Math.min(8, Math.max(1, Number(e.target.value) || 1));
    e.target.value = String(w);
    state.cellWidth = w;
    rebuildScene();
  });
  // Bond rules by element pair (VESTA Edit > Bonds)
  function renderBondRules() {
    const box = document.getElementById('bond-rules');
    if (!box) return;
    box.innerHTML = state.bondRules.length
      ? state.bondRules.map((r, i) => `<div class="flex items-center justify-between font-mono-code text-[10.5px]"><span>${r.a}-${r.b}: ${r.min.toFixed(2)} to ${r.max.toFixed(2)} &Aring;</span><button type="button" class="v-btn py-0 px-1.5 text-[10px]" data-bond-del="${i}" aria-label="Remove the ${r.a}-${r.b} rule">Remove</button></div>`).join('')
      : '<div class="text-[10px] text-mut">No rules: atoms bond within (r<sub>A</sub> + r<sub>B</sub>) &times; the cutoff factor.</div>';
    box.querySelectorAll('[data-bond-del]').forEach((b) => b.addEventListener('click', () => { state.bondRules.splice(Number(b.dataset.bondDel), 1); renderBondRules(); rebuildScene(); }));
  }
  function fillBondSelects() {
    const els = state.structure ? [...new Set(state.structure.atoms.map((a) => a.el))] : [];
    ['sel-bond-a', 'sel-bond-b'].forEach((id) => {
      const s = document.getElementById(id);
      if (!s) return;
      const keep = s.value;
      s.innerHTML = els.map((e) => `<option>${e}</option>`).join('');
      if (els.includes(keep)) s.value = keep;
    });
  }
  document.getElementById('btn-bond-add').addEventListener('click', () => {
    const a = document.getElementById('sel-bond-a').value, b = document.getElementById('sel-bond-b').value;
    const min = Number(document.getElementById('num-bond-min').value), max = Number(document.getElementById('num-bond-max').value);
    if (!a || !b) return;
    if (!(Number.isFinite(min) && Number.isFinite(max) && min >= 0 && max > min && max <= 6)) { showToast('Give 0 <= min < max <= 6 Angstrom'); return; }
    state.bondRules = state.bondRules.filter((r) => !((r.a === a && r.b === b) || (r.a === b && r.b === a)));
    state.bondRules.push({ a, b, min, max });
    renderBondRules();
    rebuildScene();
  });
  document.getElementById('btn-bond-clear').addEventListener('click', () => { state.bondRules = []; renderBondRules(); rebuildScene(); });
  renderBondRules();

  document.querySelectorAll('.orient-btn[data-rot]').forEach(btn => {
    btn.addEventListener('click', () => rotateStep(btn.dataset.rot));
  });

  // Supercell & Matrix Controls
  ['sc-na','sc-nb','sc-nc'].forEach(id => document.getElementById(id).addEventListener('input', updateSupercellPreview));
  document.getElementById('btn-apply-supercell').addEventListener('click', () => {
    const na = Math.max(1, parseInt(document.getElementById('sc-na').value,10) || 1);
    const nb = Math.max(1, parseInt(document.getElementById('sc-nb').value,10) || 1);
    const nc = Math.max(1, parseInt(document.getElementById('sc-nc').value,10) || 1);
    applyTransformationMatrix([[na,0,0],[0,nb,0],[0,0,nc]]);
  });

  const readPMatrix = () => {
    const g = (id) => parseFloat(document.getElementById(id).value) || 0;
    return [[g('p00'), g('p01'), g('p02')], [g('p10'), g('p11'), g('p12')], [g('p20'), g('p21'), g('p22')]];
  };
  const pIds = ['p00','p01','p02','p10','p11','p12','p20','p21','p22'];
  const updatePDet = () => {
    document.getElementById('p-det-badge').textContent = `det(P) = ${matDet3(readPMatrix()).toFixed(2)}`;
  };
  pIds.forEach(id => document.getElementById(id).addEventListener('input', updatePDet));

  const P_PRESETS = {
    identity: [1,0,0, 0,1,0, 0,0,1],
    sqrt2:    [1,1,0, -1,1,0, 0,0,1],
    fcc2prim: [0,0.5,0.5, 0.5,0,0.5, 0.5,0.5,0],
    hex2ortho:[1,0,0, 1,2,0, 0,0,1]
  };
  document.querySelectorAll('[data-p-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const vals = P_PRESETS[btn.dataset.pPreset];
      pIds.forEach((id, i) => document.getElementById(id).value = vals[i]);
      updatePDet();
    });
  });
  document.getElementById('btn-apply-matrix').addEventListener('click', () => applyTransformationMatrix(readPMatrix()));

  // Vacuum & Selective Dynamics
  document.getElementById('btn-add-vacuum').addEventListener('click', () => {
    const ax = parseInt(document.getElementById('vac-axis').value, 10);
    const vac = parseFloat(document.getElementById('vac-amount').value) || 15;
    pushHistory();
    const s = state.structure;
    const carts = s.atoms.map(a => fracToCart(a.frac, s.lattice));
    const oldLen = vNorm(s.lattice[ax]);
    const scale = (oldLen + vac) / (oldLen || 1);
    s.lattice[ax] = vScale(s.lattice[ax], scale);
    s.atoms.forEach((a, i) => { a.frac = cartToFrac(carts[i], s.lattice).map(wrap01); });
    s.cifSG = null;
    logConsole(`Added ${vac} Å vacuum along ${['a','b','c'][ax]}`, 'accent');
    refreshAllUI(true);
    fitCameraToStructure();
  });

  document.getElementById('btn-center-c').addEventListener('click', () => {
    pushHistory();
    const zs = state.structure.atoms.map(a => a.frac[2]);
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    const shift = 0.5 - mid;
    state.structure.atoms.forEach(a => { a.frac[2] = wrap01(a.frac[2] + shift); });
    refreshAllUI(false);
    showToast('Centered atoms along c-axis');
  });

  document.getElementById('btn-wrap-atoms').addEventListener('click', () => {
    pushHistory();
    state.structure.atoms.forEach(a => { a.frac = a.frac.map(wrap01); });
    refreshAllUI(false);
    showToast('Wrapped fractional coordinates to [0, 1)');
  });

  document.getElementById('chk-seldyn').addEventListener('change', e => {
    state.structure.selectiveDynamics = e.target.checked;
    refreshVaspPreview();
  });

  document.getElementById('btn-apply-seldyn-z').addEventListener('click', () => {
    const zcut = parseFloat(document.getElementById('seldyn-zcut').value);
    pushHistory();
    state.structure.selectiveDynamics = true;
    let fixed = 0;
    state.structure.atoms.forEach(a => {
      const fix = a.frac[2] <= zcut;
      a.sel = [!fix, !fix, !fix];
      if (fix) fixed++;
    });
    refreshAllUI(false);
    showToast(`Fixed ${fixed} atoms with z ≤ ${zcut}`);
  });

  // Symmetry Controls
  document.getElementById('btn-run-symmetry').addEventListener('click', () => {
    const tol = parseFloat(document.getElementById('sym-tol').value) || 0.001;
    const sym = analyzeSymmetry(tol);
    renderSymmetryUI(sym);
    logConsole(`Symmetry: ${sym.system} | Centering: ${sym.centering} | PG: ${sym.pg} | ${sym.nOps} ops | ${sym.orbits.length} orbits`, 'accent');
    showToast(`Detected ${sym.system} (${sym.pg})`);
  });
  // Full CONTCAR Structural Report Modal
  const repModal = document.getElementById('contcar-report-modal');
  const closeRep = () => { repModal.classList.add('hidden'); repModal.classList.remove('flex'); };
  document.getElementById('btn-close-report').addEventListener('click', closeRep);
  repModal.addEventListener('click', e => { if (e.target === repModal) closeRep(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !repModal.classList.contains('hidden')) closeRep(); });

  document.querySelectorAll('[data-rep-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-rep-tab]').forEach(b => b.classList.toggle('active', b === btn));
      ['overview','econ','xrd','symops'].forEach(t => {
        document.getElementById(`rep-tab-${t}`).classList.toggle('hidden', t !== btn.dataset.repTab);
      });
    });
  });

  function populateContcarReportModal() {
    const s = state.structure;
    const p = getLatticeParams(s.lattice);
    const sym = state.symmetryResult || analyzeSymmetry();
    const spMap = getSpeciesOrder(s.atoms);
    const formula = Array.from(spMap.entries()).map(([el, list]) => `${el}${list.length > 1 ? list.length : ''}`).join('');
    const totalMass = s.atoms.reduce((sum, a) => sum + getElInfo(a.el).mass, 0);
    const density = p.vol > 1e-6 ? (totalMass / (p.vol * 0.602214076)) : 0;
    const atomVol = s.atoms.reduce((sum, a) => sum + (4/3)*Math.PI*Math.pow(getElInfo(a.el).r, 3), 0);
    const apf = p.vol > 1e-6 ? Math.min(100, (atomVol / p.vol) * 100) : 0;

    // Tab 1: Cell & Wyckoff
    document.getElementById('rep-tab-overview').innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div class="border border-subtle rounded p-2" style="background:var(--st-console-bg);"><div class="text-[9.5px] text-mut">Space Group</div><div class="font-mono-code font-bold text-blue-500">${sym.estSG}</div></div>
        <div class="border border-subtle rounded p-2" style="background:var(--st-console-bg);"><div class="text-[9.5px] text-mut">Formula / Atoms</div><div class="font-mono-code font-bold text-main">${formula} (${s.atoms.length})</div></div>
        <div class="border border-subtle rounded p-2" style="background:var(--st-console-bg);"><div class="text-[9.5px] text-mut">Volume / V per Atom</div><div class="font-mono-code font-bold text-main">${p.vol.toFixed(2)} Å³ (${(p.vol/s.atoms.length).toFixed(2)})</div></div>
        <div class="border border-subtle rounded p-2" style="background:var(--st-console-bg);"><div class="text-[9.5px] text-mut">Density · APF</div><div class="font-mono-code font-bold text-main">${density.toFixed(2)} g/cm³ · ${apf.toFixed(1)}%</div></div>
      </div>
      <div class="border border-subtle rounded p-2.5 font-mono-code text-[10.5px] grid grid-cols-3 gap-1.5">
        <span>a = ${p.a.toFixed(5)} Å</span><span>b = ${p.b.toFixed(5)} Å</span><span>c = ${p.c.toFixed(5)} Å</span>
        <span>α = ${p.alpha.toFixed(3)}°</span><span>β = ${p.beta.toFixed(3)}°</span><span>γ = ${p.gamma.toFixed(3)}°</span>
        <span>b/a = ${(p.b/(p.a||1)).toFixed(4)}</span><span>c/a = ${(p.c/(p.a||1)).toFixed(4)}</span><span>PG: ${sym.pg} (${sym.system})</span>
      </div>
      <div>
        <div class="font-bold text-main mb-1">Wyckoff Coordinates Table</div>
        <table class="w-full font-mono-code text-[10.5px] border-collapse">
          <thead><tr class="border-b border-theme text-left text-mut"><th class="py-1">Wyckoff</th><th>El</th><th>Site Sym</th><th>Fractional (x, y, z)</th><th>Cartesian (Å)</th></tr></thead>
          <tbody>
            ${sym.orbits.map(o => `
              <tr class="border-b border-subtle">
                <td class="py-1 font-bold text-blue-500">${o.wyckoff}</td>
                <td class="font-bold">${o.el}</td>
                <td>order ${o.siteSymOrder}</td>
                <td>(${o.repFrac.map(x=>x.toFixed(5)).join(', ')})</td>
                <td class="text-sub">(${o.repCart.map(x=>x.toFixed(3)).join(', ')})</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Tab 2: Hoppe ECoN, Baur Distortion & Pairwise Bonds
    const econRows = sym.orbits.map(o => ({ o, ec: computeSiteECoN(o.repIdx) }));
    const nnPairs = computePairwiseNNBonds();
    document.getElementById('rep-tab-econ').innerHTML = `
      <div>
        <div class="font-bold text-main mb-1">Hoppe ECoN, Bond Valence Sums (Brown–Altermatt, B = 0.37 Å) &amp; Distortion</div>
        <table class="w-full font-mono-code text-[10.5px] border-collapse">
          <thead><tr class="border-b border-theme text-left text-mut"><th class="py-1">Site</th><th>ECoN</th><th>CN</th><th>l_avg (Å)</th><th>Distortion D</th><th>V_poly (Å³)</th><th>BVS (v.u.)</th></tr></thead>
          <tbody>
            ${econRows.map(({ o, ec }) => `
              <tr class="border-b border-subtle">
                <td class="py-1 font-bold">${o.wyckoff}</td>
                <td class="font-bold text-blue-500">${ec.econ.toFixed(3)}</td>
                <td>${ec.cn}</td>
                <td>${ec.lAvg.toFixed(4)}</td>
                <td>${ec.distortion.toFixed(5)}</td>
                <td>${ec.polyVol > 0.01 ? ec.polyVol.toFixed(2) : '-'}</td>
                <td class="text-emerald-600 dark:text-emerald-400 font-semibold">${ec.bvs ? ec.bvs.map(b => `${b.label}:${b.val.toFixed(2)}`).join(', ') : '-'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div>
        <div class="font-bold text-main mb-1">Shortest Periodic Pair Distances</div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono-code text-[10.5px]">
          ${nnPairs.map(x => `<div class="border border-subtle rounded px-2 py-1 flex justify-between"><b>${x.pair}</b><span>${x.d.toFixed(4)} Å</span></div>`).join('')}
        </div>
      </div>
    `;

    // Tab 3: simulated powder XRD (D-140) and an SVG diffractogram
    let xrd = [];
    let xrdError = '';
    try { xrd = computeSimulatedXRD(80); } catch (e) { xrdError = e.message; }
    const svgW = 640, svgH = 150, padL = 36, padR = 14, padT = 16, padB = 24;
    const plotW = svgW - padL - padR, plotH = svgH - padT - padB;
    const xMap = (tt) => padL + ((tt - 5) / 75) * plotW;
    const yMap = (val) => padT + plotH * (1 - val / 105);
    // Smooth Lorentzian/Gaussian broadened profile
    const profPts = [];
    for (let tt = 5; tt <= 80; tt += 0.25) {
      let y = 0;
      for (const pk of xrd) {
        const dx = tt - pk.twoTheta;
        if (Math.abs(dx) < 3.0) y += pk.relI * Math.exp(-0.5 * Math.pow(dx / 0.22, 2));
      }
      profPts.push(`${xMap(tt).toFixed(1)},${yMap(Math.min(104, y)).toFixed(1)}`);
    }
    const topPeaks = [...xrd].sort((a,b) => b.relI - a.relI).slice(0, 6);
    const xrdSvg = `
      <svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-36 rounded border border-subtle" style="background:var(--st-console-bg);">
        <line x1="${padL}" y1="${padT+plotH}" x2="${svgW-padR}" y2="${padT+plotH}" stroke="currentColor" stroke-opacity="0.3" />
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT+plotH}" stroke="currentColor" stroke-opacity="0.3" />
        ${[10,20,30,40,50,60,70,80].map(t => `<text x="${xMap(t)}" y="${svgH-6}" font-size="9" text-anchor="middle" fill="currentColor" opacity="0.6">${t}°</text>`).join('')}
        ${xrd.map(pk => `<line x1="${xMap(pk.twoTheta).toFixed(1)}" y1="${padT+plotH}" x2="${xMap(pk.twoTheta).toFixed(1)}" y2="${yMap(pk.relI).toFixed(1)}" stroke="#3b82f6" stroke-width="1.2" opacity="0.45" />`).join('')}
        <polyline fill="none" stroke="#2563eb" stroke-width="1.6" points="${profPts.join(' ')}" />
        ${topPeaks.map(pk => `<text x="${xMap(pk.twoTheta).toFixed(1)}" y="${Math.max(10, yMap(pk.relI)-4).toFixed(1)}" font-size="8.5" font-weight="600" text-anchor="middle" fill="#2563eb">(${pk.h}${pk.k}${pk.l})</text>`).join('')}
      </svg>`;
    document.getElementById('rep-tab-xrd').innerHTML = `
      <div class="text-sub mb-1">${xrdError ? `Not computed: ${xrdError}` : 'Cu Kα1 (λ = 1.54056 Å), 2θ = 5° to 80°, no temperature factor, full occupancy; tested against pymatgen. Peak shapes are drawn for reading only (Illustrative); positions and heights are computed.'}</div>
      ${xrdSvg}
      <table class="w-full font-mono-code text-[10.5px] border-collapse">
        <thead><tr class="border-b border-theme text-left text-mut"><th class="py-1">2θ (°)</th><th>d_hkl (Å)</th><th>(h k l)</th><th>Mult</th><th>Rel. Intensity</th></tr></thead>
        <tbody>
          ${xrd.map(pk => `
            <tr class="border-b border-subtle">
              <td class="py-1 font-bold text-main">${pk.twoTheta.toFixed(2)}°</td>
              <td>${pk.d.toFixed(4)}</td>
              <td class="text-blue-500 font-semibold">(${pk.h} ${pk.k} ${pk.l})</td>
              <td>${pk.mult}</td>
              <td>
                <div class="flex items-center gap-2">
                  <div class="w-24 h-2 rounded bg-[var(--st-border-subtle)] overflow-hidden"><div class="h-full bg-blue-500" style="width:${pk.relI.toFixed(1)}%"></div></div>
                  <span>${pk.relI.toFixed(1)}%</span>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    `;

    // Tab 4: Symmetry Operations (Jones Faithful)
    document.getElementById('rep-tab-symops').innerHTML = `
      <div class="text-sub">Detected <b>${sym.nOps}</b> space-group operations (${sym.estSG}) in Jones faithful notation:</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-1 font-mono-code text-[10px]">
        ${(sym.jonesOps || []).map((op, i) => `<div class="border border-subtle rounded px-1.5 py-0.5"><span class="text-mut mr-1">${i+1}.</span>${op}</div>`).join('')}
      </div>
    `;
  }

  document.getElementById('btn-open-report').addEventListener('click', () => {
    populateContcarReportModal();
    repModal.classList.remove('hidden'); repModal.classList.add('flex');
  });
  // Utilities (VESTA Utilities menu, D-140)
  document.getElementById('btn-util-xrd').addEventListener('click', () => {
    populateContcarReportModal();
    repModal.classList.remove('hidden'); repModal.classList.add('flex');
    const tab = document.querySelector('[data-rep-tab="xrd"]');
    if (tab) tab.click();
  });
  document.getElementById('btn-util-niggli').addEventListener('click', () => {
    if (!window.SiteBridge || !window.SiteBridge.niggliPoscar) { showToast('Still loading. Try again in a moment.'); return; }
    try {
      const r = window.SiteBridge.niggliPoscar(generatePOSCAR());
      if (!r.changed) { showToast('This cell is already Niggli-reduced'); return; }
      window.VESTA.applyPOSCAR(r.poscar, `Niggli-reduced cell (T = ${JSON.stringify(r.transform)}): same crystal, same atoms`);
      fitCameraToStructure();
    } catch (e) {
      showToast(`Could not reduce the cell: ${e.message}`);
    }
  });
  document.getElementById('btn-copy-report-md').addEventListener('click', () => copyToClipboard(buildFullContcarReportText('md'), 'CONTCAR Report'));
  document.getElementById('btn-copy-report-latex').addEventListener('click', () => copyToClipboard(buildFullContcarReportText('latex'), 'LaTeX Table'));
  document.getElementById('btn-dl-report-txt').addEventListener('click', () => {
    const fn = `${(state.structure.name || 'contcar').replace(/[^a-z0-9]/gi,'_')}_report.txt`;
    downloadTextFile(fn, buildFullContcarReportText('md'));
  });


  // Magnetic Controls
  const updateMagModeBtns = () => {
    const isCol = state.magMode === 'collinear';
    document.getElementById('btn-mag-col').className = `px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${isCol ? 'bg-blue-600 text-on-accent' : 'text-sub'}`;
    document.getElementById('btn-mag-ncol').className = `px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${!isCol ? 'bg-blue-600 text-on-accent' : 'text-sub'}`;
    renderMagneticUI();
    refreshVaspPreview();
  };
  document.getElementById('btn-mag-col').addEventListener('click', () => { state.magMode = 'collinear'; updateMagModeBtns(); });
  document.getElementById('btn-mag-ncol').addEventListener('click', () => { state.magMode = 'noncollinear'; updateMagModeBtns(); });

  document.getElementById('col-mag-up').addEventListener('input', e => { state.magUpColor = e.target.value; rebuildScene(); });
  document.getElementById('col-mag-dn').addEventListener('input', e => { state.magDnColor = e.target.value; rebuildScene(); });

  // Bind Vector Visual Tilt Slider
  document.getElementById('rng-vec-tilt').addEventListener('input', e => {
    state.vecTiltDeg = parseInt(e.target.value, 10) || 0;
    document.getElementById('val-vec-tilt').textContent = `${state.vecTiltDeg}°`;
    rebuildScene();
  });

  // FM / AFM orderings live in the site's Magnetic tool (D-108). The Builder keeps per-atom moments, a
  // non-collinear 120 degree starting texture (the Magnetic tool is collinear only) and a reset.
  function magSiteIndices(s) {
    const has3d = s.atoms.some(a => getElInfo(a.el).is3d);
    const has4f = s.atoms.some(a => getElInfo(a.el).is4f);
    const idxs = [];
    s.atoms.forEach((a, i) => {
      if (has3d) { if (getElInfo(a.el).is3d) idxs.push(i); }
      else if (has4f) { if (getElInfo(a.el).is4f) idxs.push(i); }
      else idxs.push(i);
    });
    return idxs;
  }
  document.getElementById('btn-mag-zero').addEventListener('click', () => {
    pushHistory();
    state.structure.atoms.forEach(a => a.mag = [0, 0, 0]);
    setArrows(false);
    updateMagModeBtns();
    rebuildScene();
    showToast('Zeroed all magnetic moments');
  });
  document.getElementById('btn-mag-120').addEventListener('click', () => {
    const s = state.structure;
    const v = ['mag-mx', 'mag-my', 'mag-mz'].map(id => parseFloat(document.getElementById(id).value) || 0);
    const m = Math.hypot(v[0], v[1], v[2]) || 3.0;
    const idxs = magSiteIndices(s);
    pushHistory();
    state.magMode = 'noncollinear';
    s.atoms.forEach(a => a.mag = [0, 0, 0]);
    idxs.forEach((idx, k) => {
      const ang = (k % 3) * (2 * Math.PI / 3);
      s.atoms[idx].mag = [m * Math.cos(ang), m * Math.sin(ang), 0];
    });
    setArrows(true);
    updateMagModeBtns();
    rebuildScene();
    logConsole(`120° in-plane start on ${idxs.length} atoms (|m| = ${m.toFixed(2)} μB, angles follow atom order)`, 'accent');
    showToast('Applied a 120° in-plane starting texture');
  });

  document.getElementById('btn-assign-mag').addEventListener('click', () => {
    const target = document.getElementById('mag-target').value;
    const mx = parseFloat(document.getElementById('mag-mx').value) || 0;
    const my = parseFloat(document.getElementById('mag-my').value) || 0;
    const mz = parseFloat(document.getElementById('mag-mz').value) || 0;
    let idxs = [];
    if (target === 'selected') {
      if (state.selectedAtomIndices.length === 0) { showToast('Select atom(s) first or choose a species'); return; }
      idxs = [...state.selectedAtomIndices];
    } else if (target.startsWith('el:')) {
      const el = target.slice(3);
      state.structure.atoms.forEach((a, i) => { if (a.el === el) idxs.push(i); });
    }
    pushHistory();
    if (Math.abs(mx) > 1e-4 || Math.abs(my) > 1e-4) state.magMode = 'noncollinear';
    idxs.forEach(i => { state.structure.atoms[i].mag = [mx, my, mz]; });
    setArrows(true);
    updateMagModeBtns();
    rebuildScene();
    showToast(`Updated magnetic vector on ${idxs.length} atom(s)`);
  });

  document.getElementById('btn-copy-magmom').addEventListener('click', () => {
    copyToClipboard(document.getElementById('magmom-output').value, 'MAGMOM');
  });

  // Atoms & Defect Editor
  document.getElementById('atom-filter').addEventListener('input', renderAtomsTable);
  document.getElementById('btn-substitute').addEventListener('click', () => {
    const raw = (document.getElementById('edit-el-input').value || '').trim();
    if (!raw || state.selectedAtomIndices.length === 0) { showToast('Select atom(s) and enter element symbol'); return; }
    const el = raw[0].toUpperCase() + raw.slice(1).toLowerCase();
    const targets = editTargets();
    pushHistory();
    targets.forEach(i => { const a = state.structure.atoms[i]; a.el = el; delete a.label; });
    state.structure.cifSG = null;
    refreshAllUI(true);
    showToast(`Substituted ${targets.length} atom(s) → ${el}` +
      (targets.length > state.selectedAtomIndices.length ? ' (whole symmetry site; P1 below changes one atom)' : ''));
  });

  document.getElementById('btn-delete-selected').addEventListener('click', () => {
    if (state.selectedAtomIndices.length === 0) { showToast('Select atom(s) to delete'); return; }
    const targets = editTargets();
    if (state.structure.atoms.length - targets.length < 1) {
      showToast(targets.length > state.selectedAtomIndices.length
        ? 'That would delete every atom (one symmetry site). Switch to P1 below to delete single atoms.'
        : 'Cannot delete all atoms');
      return;
    }
    pushHistory();
    const delSet = new Set(targets);
    const wasLinked = targets.length > state.selectedAtomIndices.length;
    const gone = [...delSet].sort((x, y) => x - y).map(i => `${state.structure.atoms[i].el}${i + 1}`);
    state.structure.atoms = state.structure.atoms.filter((_, i) => !delSet.has(i));
    state.selectedAtomIndices = [];
    // The cell is stored as every atom (P1). With Linked the whole symmetry site goes, as in VESTA; with P1 only the
    // picked atoms go. Either way the space group is found again from what is left.
    state.structure.cifSG = null;
    refreshAllUI(true);
    showToast(delSet.size === 1
      ? `Deleted atom ${gone[0]} (only that one; Ctrl+Z brings it back)`
      : (wasLinked
        ? `Deleted ${delSet.size} atoms: the whole symmetry site. For one atom, switch to P1 (bottom bar) first. Ctrl+Z undoes.`
        : `Deleted ${delSet.size} atoms (only those; Ctrl+Z brings them back)`));
    logConsole(`Deleted ${gone.join(', ')}; the other atoms are unchanged and the symmetry is found again from them.`, 'accent');
  });

  document.getElementById('btn-add-atom').addEventListener('click', () => {
    const raw = (document.getElementById('add-el').value || '').trim();
    if (!raw) return;
    const el = raw[0].toUpperCase() + raw.slice(1).toLowerCase();
    const fx = wrap01(parseFloat(document.getElementById('add-fx').value) || 0);
    const fy = wrap01(parseFloat(document.getElementById('add-fy').value) || 0);
    const fz = wrap01(parseFloat(document.getElementById('add-fz').value) || 0);
    pushHistory();
    state.structure.atoms.push({ el, frac:[fx,fy,fz], mag:[0,0,0], sel:[true,true,true] });
    state.structure.cifSG = null;
    refreshAllUI(true);
    showToast(`Added ${el} at (${fx.toFixed(2)}, ${fy.toFixed(2)}, ${fz.toFixed(2)})`);
  });

  // Move the selected atoms by a Cartesian shift (D-143). With Linked, each site moves as a whole: its first selected
  // atom takes the shift and every equivalent atom follows by symmetry (site code, siteOrbits.ts).
  const moveBtn = document.getElementById('btn-move-selected');
  if (moveBtn) moveBtn.addEventListener('click', () => {
    const picked = state.selectedAtomIndices.slice();
    if (!picked.length) { showToast('Select atoms to move first'); return; }
    const sel = editTargets();
    const d = ['move-dx', 'move-dy', 'move-dz'].map(id => parseFloat(document.getElementById(id).value) || 0);
    if (!d.some(x => x !== 0)) { showToast('Give a shift in x, y or z first (Å)'); return; }
    const s = state.structure;
    const df = cartToFrac(d, s.lattice);
    const o = linkedOn() ? currentOrbits() : null;
    const b = SB();
    pushHistory();
    const fracs = s.atoms.map(a => a.frac.slice());
    if (o && b && b.symmetricShift) {
      const labels = orbitLabels(s);
      // One representative per site: the atom the user picked (picked atoms come first), the others follow it.
      const bySite = new Map();
      [...picked, ...sel].forEach(i => {
        const k = o.orbit[i];
        if (!bySite.has(k)) bySite.set(k, []);
        if (!bySite.get(k).includes(i)) bySite.get(k).push(i);
      });
      for (const members of bySite.values()) {
        const moved = b.symmetricShift(s.lattice, fracs, labels, members[0], members, df);
        members.forEach((j, k) => { s.atoms[j].frac = moved[k].slice(); });
      }
    } else {
      sel.forEach(i => { s.atoms[i].frac = s.atoms[i].frac.map((x, k) => wrap01(x + df[k])); });
    }
    s.cifSG = null;
    refreshAllUI(true);
    showToast(`Moved ${sel.length} atom(s) by (${d.map(x => x.toFixed(2)).join(', ')}) Å${sel.length > picked.length ? ', equivalent atoms following by symmetry' : ''}`);
  });

  // Symmetry: Linked or P1 (bottom bar). Linked is the default, as in VESTA; the choice is remembered.
  (function initSymLink() {
    let on = true;
    try { on = localStorage.getItem('dft:builder-symlink') !== '0'; } catch (e) { /* private window */ }
    state.symLink = on;
    const a = document.getElementById('btn-sym-linked');
    const p = document.getElementById('btn-sym-p1');
    if (a) { a.setAttribute('aria-pressed', String(on)); a.addEventListener('click', () => setSymLink(true, true)); }
    if (p) { p.setAttribute('aria-pressed', String(!on)); p.addEventListener('click', () => setSymLink(false, true)); }
  })();

  document.getElementById('btn-sort-species').addEventListener('click', () => {
    pushHistory();
    const spMap = getSpeciesOrder(state.structure.atoms);
    const sorted = [];
    for (const list of spMap.values()) {
      list.forEach(a => sorted.push({ el:a.el, frac:a.frac, mag:a.mag, sel:a.sel }));
    }
    state.structure.atoms = sorted;
    state.selectedAtomIndices = [];
    refreshAllUI(false);
    showToast('Sorted atoms by species for VASP POTCAR');
  });

  // VASP Files Tab Controls
  document.querySelectorAll('[data-vasp-file]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeVaspFile = btn.dataset.vaspFile;
      document.querySelectorAll('[data-vasp-file]').forEach(b => b.classList.toggle('v-btn-active', b === btn));
      ['POSCAR'].forEach(f => {
        document.getElementById(`vasp-opt-${f}`).classList.toggle('hidden', f !== state.activeVaspFile);
      });
      refreshVaspPreview();
    });
  });

  document.getElementById('poscar-coord-mode').addEventListener('change', e => { state.poscarCoord = e.target.value; refreshVaspPreview(); });
  document.getElementById('btn-copy-vasp').addEventListener('click', () => {
    copyToClipboard(document.getElementById('vasp-file-preview').value, state.activeVaspFile);
  });
  document.getElementById('btn-download-vasp').addEventListener('click', () => {
    downloadTextFile(state.activeVaspFile, document.getElementById('vasp-file-preview').value);
  });

  // =========================================================================
  // 11B. FLOATING SELECTION HUD, KEYBOARD DELETE & CATALYSIS / SLAB / HETERO
  // =========================================================================
  document.getElementById('hud-btn-del').addEventListener('click', () => {
    document.getElementById('btn-delete-selected').click();
  });
  document.getElementById('hud-btn-tf').addEventListener('click', () => {
    if (state.selectedAtomIndices.length === 0) return;
    pushHistory();
    state.structure.selectiveDynamics = true;
    state.selectedAtomIndices.forEach(i => {
      const a = state.structure.atoms[i];
      const next = !a.sel.every(Boolean);
      a.sel = [next, next, next];
    });
    refreshAllUI(false);
    showToast(`Toggled T/F on ${state.selectedAtomIndices.length} atom(s)`);
  });
  document.getElementById('hud-btn-adsorb').addEventListener('click', () => {
    document.getElementById('right-workbench').classList.remove('hidden');
    document.querySelector('[data-right-tab="catalyst"]').click();
  });
  document.getElementById('hud-btn-clear').addEventListener('click', () => {
    state.selectedAtomIndices = [];
    syncSelectionUI();
    rebuildScene();
  });

  // Ctrl+Z (Cmd+Z) undo, Ctrl+Shift+Z or Ctrl+Y redo, Delete or Backspace removes the selected atoms, Escape
  // clears the selection. Which key is which comes from the site (shortcuts.ts): the keys work while a checkbox,
  // slider or menu has focus and on any keyboard layout; only text and number fields keep them for typing.
  function shortcutOf(e) {
    const t = e.target && e.target.nodeType === 1 ? e.target : document.activeElement;
    if (window.SiteBridge && window.SiteBridge.shortcut) return window.SiteBridge.shortcut(e, t);
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA'].includes(t.tagName))) return null;
    const k = String(e.key || '').toLowerCase();
    if (e.ctrlKey || e.metaKey) return k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : (k === 'y' ? 'redo' : null);
    return k === 'delete' || k === 'backspace' ? 'delete' : (k === 'escape' ? 'escape' : null);
  }
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented) return;
    const action = shortcutOf(e);
    // A dialog (library, paste, report) is open: its own keys apply, not the workspace's edits.
    if (action !== 'escape' && document.querySelector('.studio-root [role="dialog"]:not(.hidden), .studio-root dialog[open]')) return;
    if (action === 'undo') { e.preventDefault(); undoStep(); return; }
    if (action === 'redo') { e.preventDefault(); redoStep(); return; }
    if (action === 'delete' && state.selectedAtomIndices.length > 0) {
      e.preventDefault();
      document.getElementById('btn-delete-selected').click();
    } else if (action === 'escape') {
      state.measureQueue = [];
      state.selectedAtomIndices = [];
      syncSelectionUI();
      rebuildScene();
    }
  });

  // 1. Surface Slab Cleave & Vacuum Builder
  const FACET_MATRICES = {
    '001': [[1,0,0],[0,1,0],[0,0,1]],
    '010': [[1,0,0],[0,0,1],[0,1,0]],
    '100': [[0,1,0],[0,0,1],[1,0,0]],
    '110': [[1,-1,0],[0,0,1],[1,1,0]],
    '111': [[1,-1,0],[0,1,-1],[1,1,1]]
  };

  document.getElementById('btn-build-slab').addEventListener('click', () => {
    const facet = document.getElementById('cat-facet').value;
    const layers = Math.max(1, Math.min(4, parseInt(document.getElementById('cat-layers').value, 10) || 2));
    const vac = Math.max(6, parseFloat(document.getElementById('cat-vac').value) || 15);
    const fixBot = document.getElementById('cat-fix-bottom').checked;

    const baseP = FACET_MATRICES[facet] || FACET_MATRICES['001'];
    const P = [baseP[0], baseP[1], baseP[2].map(x => x * layers)];
    applyTransformationMatrix(P);

    // Add vacuum along c, keep slab anchored near bottom (z_min ≈ 0.08) for adsorbates on top
    const s = state.structure;
    const carts = s.atoms.map(a => fracToCart(a.frac, s.lattice));
    const cLen = vNorm(s.lattice[2]);
    const cUnit = vUnit(s.lattice[2]);
    const zProjs = carts.map(r => vDot(r, cUnit));
    const zMin = Math.min(...zProjs), zMax = Math.max(...zProjs);
    const slabThick = Math.max(1.5, zMax - zMin);
    const newCLen = slabThick + vac;
    s.lattice[2] = vScale(cUnit, newCLen);

    // Shift slab so bottom sits at 1.5 Å above z=0 (leaving clean vacuum above)
    const zShift = 1.5 - zMin;
    s.atoms.forEach((a, i) => {
      const shiftedCart = vAdd(carts[i], vScale(cUnit, zShift));
      a.frac = cartToFrac(shiftedCart, s.lattice).map(wrap01);
      if (fixBot) {
        const relZ = (zProjs[i] - zMin) / slabThick;
        const free = relZ > 0.48;
        a.sel = [free, free, free];
      }
    });
    if (fixBot) s.selectiveDynamics = true;
    s.name = `${s.name.split(' ')[0]} (${facet}) Slab + ${vac}Å Vac`;
    refreshAllUI(true);
    fitCameraToStructure();
    logConsole(`Built (${facet}) catalyst slab: ${layers}×c + ${vac} Å vacuum (${s.atoms.length} atoms, bottom 50% fixed=${fixBot})`, 'accent');
    showToast(`Built (${facet}) catalyst slab with ${vac} Å vacuum`);
  });

  // 2. HER / OER / CO2RR Adsorbate Placer
  document.querySelectorAll('[data-adsorbate]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ads = btn.dataset.adsorbate;
      const s = state.structure;
      const h = parseFloat(document.getElementById('cat-ads-h').value) || 1.85;
      const azRad = (parseFloat(document.getElementById('cat-ads-az').value) || 45) * Math.PI / 180;
      const cUnit = vUnit(s.lattice[2]);
      const aUnit = vUnit(s.lattice[0]);
      // Orthonormal tangent vectors u, v perpendicular to surface normal cUnit
      const uVec = vUnit(vSub(aUnit, vScale(cUnit, vDot(aUnit, cUnit))));
      const vVec = vUnit(vCross(cUnit, uVec));
      const tDir = vAdd(vScale(uVec, Math.cos(azRad)), vScale(vVec, Math.sin(azRad)));

      // Determine binding anchor in Cartesian coordinates
      let anchorCart = null;
      let siteDesc = '';
      if (state.selectedAtomIndices.length > 0) {
        const selCarts = state.selectedAtomIndices.map(i => fracToCart(s.atoms[i].frac, s.lattice));
        anchorCart = selCarts.reduce((acc, p) => vAdd(acc, p), [0,0,0]).map(x => x / selCarts.length);
        siteDesc = state.selectedAtomIndices.length === 1
          ? `Top(${s.atoms[state.selectedAtomIndices[0]].el}${state.selectedAtomIndices[0]+1})`
          : (state.selectedAtomIndices.length === 2 ? 'Bridge' : 'Hollow');
      } else {
        // Auto-select highest-z metal atom (or highest-z atom)
        let bestIdx = 0, bestZ = -Infinity;
        const hasMetal = s.atoms.some(a => !ANION_SET.has(a.el));
        s.atoms.forEach((a, i) => {
          if (hasMetal && ANION_SET.has(a.el)) return;
          const z = vDot(fracToCart(a.frac, s.lattice), cUnit);
          if (z > bestZ) { bestZ = z; bestIdx = i; }
        });
        anchorCart = fracToCart(s.atoms[bestIdx].frac, s.lattice);
        siteDesc = `Auto Top(${s.atoms[bestIdx].el}${bestIdx+1})`;
      }

      // Build adsorbate atoms relative to anchorCart + h*cUnit
      const basePos = vAdd(anchorCart, vScale(cUnit, ads === 'H' ? Math.min(h, 1.60) : (ads === 'O' ? Math.min(h, 1.72) : h)));
      const toAdd = [];
      if (ads === 'H') {
        toAdd.push({ el:'H', cart: basePos });
      } else if (ads === 'O') {
        toAdd.push({ el:'O', cart: basePos });
      } else if (ads === 'OH') {
        const oPos = basePos;
        const hPos = vAdd(oPos, vAdd(vScale(cUnit, 0.97 * Math.cos(0.45)), vScale(tDir, 0.97 * Math.sin(0.45))));
        toAdd.push({ el:'O', cart: oPos }, { el:'H', cart: hPos });
      } else if (ads === 'OOH') {
        const o1 = basePos;
        const o2 = vAdd(o1, vAdd(vScale(cUnit, 1.44 * Math.cos(1.12)), vScale(tDir, 1.44 * Math.sin(1.12))));
        const h1 = vAdd(o2, vAdd(vScale(cUnit, 0.97 * Math.cos(0.65)), vScale(tDir, -0.97 * Math.sin(0.65))));
        toAdd.push({ el:'O', cart: o1 }, { el:'O', cart: o2 }, { el:'H', cart: h1 });
      } else if (ads === 'CO') {
        toAdd.push({ el:'C', cart: basePos }, { el:'O', cart: vAdd(basePos, vScale(cUnit, 1.15)) });
      } else if (ads === 'H2O') {
        const oPos = vAdd(anchorCart, vScale(cUnit, Math.max(h, 2.10)));
        const h1 = vAdd(oPos, vAdd(vScale(cUnit, 0.96 * Math.cos(0.91)), vScale(tDir, 0.96 * Math.sin(0.91))));
        const h2 = vAdd(oPos, vAdd(vScale(cUnit, 0.96 * Math.cos(0.91)), vScale(tDir, -0.96 * Math.sin(0.91))));
        toAdd.push({ el:'O', cart: oPos }, { el:'H', cart: h1 }, { el:'H', cart: h2 });
      } else if (ads === 'N2') {
        toAdd.push({ el:'N', cart: basePos }, { el:'N', cart: vAdd(basePos, vScale(cUnit, 1.10)) });
      }

      pushHistory();
      const newIdxs = [];
      toAdd.forEach(item => {
        s.atoms.push({ el: item.el, frac: cartToFrac(item.cart, s.lattice).map(wrap01), mag:[0,0,0], sel:[true,true,true] });
        newIdxs.push(s.atoms.length - 1);
      });
      s.cifSG = null;
      state.selectedAtomIndices = newIdxs;
      refreshAllUI(false);
      logConsole(`Placed *${ads} adsorbate on ${siteDesc} (h=${h.toFixed(2)} Å, ${toAdd.length} atoms added with T T T)`, 'accent');
      showToast(`Placed *${ads} on ${siteDesc}`);
    });
  });

  // 3. Heterostructure / Interface Stacker
  const OVERLAYERS = {
    graphene: {
      name: 'Graphene',
      lattice: [[2.46,0,0],[-1.23,2.1304,0],[0,0,10]],
      atoms: [
        { el:'C', frac:[0.33333,0.66667,0.5] },
        { el:'C', frac:[0.66667,0.33333,0.5] }
      ]
    },
    mos2: {
      name: 'MoS2',
      lattice: [[3.16,0,0],[-1.58,2.7366,0],[0,0,12]],
      atoms: [
        { el:'Mo', frac:[0.33333,0.66667,0.50] },
        { el:'S',  frac:[0.66667,0.33333,0.37] },
        { el:'S',  frac:[0.66667,0.33333,0.63] }
      ]
    },
    nio_layer: {
      name: 'NiO(001)',
      lattice: [[4.177,0,0],[0,4.177,0],[0,0,10]],
      atoms: [
        { el:'Ni', frac:[0,0,0.5] }, { el:'Ni', frac:[0.5,0.5,0.5] },
        { el:'O',  frac:[0.5,0,0.5] }, { el:'O',  frac:[0,0.5,0.5] }
      ]
    },
    pt111: {
      name: 'Pt(111)',
      lattice: [[2.77,0,0],[-1.385,2.3989,0],[0,0,10]],
      atoms: [{ el:'Pt', frac:[0,0,0.5] }]
    }
  };

  document.getElementById('het-top-layer').addEventListener('change', e => {
    document.getElementById('het-custom-poscar').classList.toggle('hidden', e.target.value !== 'custom');
  });

  document.getElementById('btn-build-hetero').addEventListener('click', () => {
    const choice = document.getElementById('het-top-layer').value;
    const dInt = parseFloat(document.getElementById('het-dint').value) || 3.0;
    const topVac = parseFloat(document.getElementById('het-vac').value) || 15;
    let topStruct = null;
    try {
      if (choice === 'custom') {
        const txt = document.getElementById('het-custom-poscar').value.trim();
        if (!txt) { showToast('Paste a 2nd POSCAR for custom heterostructure'); return; }
        topStruct = autoParseStructure(txt, 'CustomTop');
      } else {
        topStruct = OVERLAYERS[choice];
      }
    } catch (err) {
      showToast(`Top layer parse error: ${err.message}`);
      return;
    }

    pushHistory();
    const s = state.structure;
    const pSub = getLatticeParams(s.lattice);
    const pTop = getLatticeParams(topStruct.lattice);
    const misA = ((pTop.a - pSub.a) / (pSub.a || 1)) * 100;
    const misB = ((pTop.b - pSub.b) / (pSub.b || 1)) * 100;
    document.getElementById('het-mismatch-badge').textContent = `εa=${misA.toFixed(1)}%, εb=${misB.toFixed(1)}%`;

    const cUnit = vUnit(s.lattice[2]);
    const subCarts = s.atoms.map(a => fracToCart(a.frac, s.lattice));
    const subZs = subCarts.map(r => vDot(r, cUnit));
    const subZMin = Math.min(...subZs), subZMax = Math.max(...subZs);
    const subThick = Math.max(0.5, subZMax - subZMin);

    // Top layer internal z-offsets in Å
    const topCUnit = vUnit(topStruct.lattice[2]);
    const topCarts = topStruct.atoms.map(a => fracToCart(a.frac, topStruct.lattice));
    const topZs = topCarts.map(r => vDot(r, topCUnit));
    const topZMin = Math.min(...topZs), topZMax = Math.max(...topZs);
    const topThick = Math.max(0.2, topZMax - topZMin);

    const newCLen = 1.5 + subThick + dInt + topThick + topVac;
    s.lattice[2] = vScale(cUnit, newCLen);

    // Reposition substrate atoms (fix bottom half, relax top)
    s.atoms.forEach((a, i) => {
      const zShift = 1.5 - subZMin;
      const nc = vAdd(subCarts[i], vScale(cUnit, zShift));
      a.frac = cartToFrac(nc, s.lattice).map(wrap01);
      const isBot = (subZs[i] - subZMin) <= subThick * 0.5;
      a.sel = [!isBot, !isBot, !isBot];
    });

    // Stack top overlayer atoms matched to substrate in-plane lattice
    const topBaseZ = 1.5 + subThick + dInt;
    topStruct.atoms.forEach((ta, i) => {
      const relZ = topZs[i] - topZMin;
      const fz = (topBaseZ + relZ) / newCLen;
      s.atoms.push({
        el: ta.el,
        frac: [wrap01(ta.frac[0]), wrap01(ta.frac[1]), wrap01(fz)],
        mag: [0, 0, 0],
        sel: [true, true, true]
      });
    });

    s.selectiveDynamics = true;
    s.cifSG = null;
    s.name = `${s.name.split(' ')[0]} / ${topStruct.name} Heterostructure`;
    refreshAllUI(true);
    fitCameraToStructure();
    logConsole(`Stacked ${topStruct.name} heterostructure (d_int=${dInt} Å, vac=${topVac} Å, mismatch εa=${misA.toFixed(1)}%, εb=${misB.toFixed(1)}%)`, 'accent');
    showToast(`Built ${topStruct.name} heterostructure`);
  });

  // Resize Handler
  window.addEventListener('resize', updateCameraTransform);
  // The panel around the viewer can change size without a window resize (layout settling, embedded frame,
  // side panels, phone layout); keep the drawing buffer matched to the container.
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => updateCameraTransform()).observe(container);

  // =========================================================================
  // 11C. BRIDGE: shared structure API used by the workflow steps (studio.js)
  // =========================================================================
  const studioListeners = [];
  let notifyTimer = null;
  function notifyStudio() {
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => studioListeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }), 30);
  }
  function loadStructureText(text, name, displayName) {
    pushHistory();
    state.structure = autoParseStructure(text, name);
    if (displayName) state.structure.name = displayName;
    const magFromFile = state.structure.magFromFile;
    delete state.structure.magFromFile;
    if (magFromFile) {
      state.magMode = magFromFile;
      setArrows(true);
      logConsole('Restored the magnetic moments saved in the POSCAR comment line.', 'accent');
    }
    state.selectedAtomIndices = [];
    state.measurements = [];
    state.speciesConfig = {};
    refreshAllUI(true);
    fitCameraToStructure();
    logConsole(`Loaded ${name} (${state.structure.atoms.length} atoms)`, 'accent');
    showToast(`Loaded ${name}`);
    markOwnStructure();
  }
  // The structure menu names the sample on screen; after a file, a paste or a restore it says "Your structure".
  function markOwnStructure() {
    const sel = document.getElementById('sample-select');
    const own = document.getElementById('sample-own');
    if (!sel || !own) return;
    own.textContent = `Your structure: ${state.structure.name || 'structure'}`.slice(0, 60);
    sel.value = '__own';
  }
  window.VESTA = {
    onChange: fn => studioListeners.push(fn),
    getStructure: () => state.structure,
    getSpecies: () => {
      const m = getSpeciesOrder(state.structure.atoms);
      return Array.from(m.keys()).map(el => ({ el, count: m.get(el).length }));
    },
    getPOSCAR: generatePOSCAR,
    getCIF: generateCIF,
    getMAGMOM: generateMAGMOMString,
    getMagMode: () => state.magMode,
    hasMagnetism: () => state.structure.atoms.some(a => vNorm(a.mag) > 1e-3),
    isSelective: () => !!state.structure.selectiveDynamics,
    getLatticeParams: () => getLatticeParams(state.structure.lattice),
    getReciprocal: () => getReciprocalLattice(state.structure.lattice),
    getSymmetry: () => state.symmetryResult,
    getElementInfo: el => getElInfo(el),
    loadText: loadStructureText,
    // Replace the structure with edited POSCAR text (site checks and operations). Undo-able; keeps the
    // species colours, and keeps the moments when the atom count is unchanged.
    applyPOSCAR: (text, note) => {
      const prev = state.structure;
      pushHistory();
      const next = autoParseStructure(text, 'POSCAR');
      next.name = prev.name;
      const order = poscarOrder(prev.atoms);
      if (next.atoms.length === prev.atoms.length) next.atoms.forEach((a, i) => { a.mag = prev.atoms[order[i]].mag.slice(); });
      state.structure = next;
      state.selectedAtomIndices = [];
      refreshAllUI(true);
      if (note) logConsole(note, 'accent');
    },
    setMomentsByIndex: (vals) => {
      if (!Array.isArray(vals) || vals.length !== state.structure.atoms.length) return false;
      state.magMode = 'collinear';
      state.structure.atoms.forEach((a, i) => { a.mag = [0, 0, Number(vals[i]) || 0]; });
      setArrows(true);
      refreshAllUI(false);
      updateMagModeBtns();
      return true;
    },
    // Non-collinear MAGMOM: three numbers per atom, in atom order (D-127).
    setVectorsByIndex: (vals) => {
      if (!Array.isArray(vals) || vals.length !== 3 * state.structure.atoms.length) return false;
      state.magMode = 'noncollinear';
      state.structure.atoms.forEach((a, i) => { a.mag = [0, 1, 2].map(k => Number(vals[3 * i + k]) || 0); });
      setArrows(true);
      refreshAllUI(false);
      updateMagModeBtns();
      return true;
    },
    poscarToAtomIndex: (idxs) => { const o = poscarOrder(state.structure.atoms); return idxs.map(i => o[i]).filter(i => i !== undefined); },
    selectAtoms: (idxs) => { state.selectedAtomIndices = idxs.slice(); syncSelectionUI(); rebuildScene(); },
    // Site modules draw into the scene on every rebuild: fn(group, THREE, lattice) (volume.ts, D-144).
    addSceneOverlay: fn => { sceneOverlays.push(fn); },
    // Structure parameters table (structureEditor.ts, D-145): one undo step that changes the structure in place,
    // and the symmetry sites when Linked is on (orbit[i] = first atom of i's site; labels as the site code sees them).
    edit: (fn, note) => {
      if (!state.structure) return;
      pushHistory();
      fn(state.structure);
      refreshAllUI(true);
      if (note) logConsole(note, 'accent');
    },
    isLinked: () => linkedOn(),
    // Asymmetric unit view (D-146): draw only the listed atoms, one copy each; null draws every atom again.
    setAtomFilter: (idxs) => {
      atomFilter = idxs && state.structure ? { idx: new Set(idxs), n: state.structure.atoms.length } : null;
      rebuildScene();
    },
    getAtomFilter: () => (atomFilter ? [...atomFilter.idx] : null),
    // How many atoms the view draws now (boundary copies, atoms added through bonds, cutoff planes; D-149).
    drawnAtomCount: () => displayedAtoms.length,
    // One frame of a trajectory (D-157): the cell and every atom's fractional coordinates in POSCAR order, drawn
    // without an undo step; notify tells the other tools once playback stops.
    setPositions: (lattice, fracs, notify) => {
      const s = state.structure;
      if (!s || fracs.length !== s.atoms.length) return false;
      const o = poscarOrder(s.atoms);
      fracs.forEach((f, p) => { const a = s.atoms[o[p]]; if (a) a.frac = [f[0], f[1], f[2]]; });
      if (lattice) s.lattice = lattice.map((r) => [r[0], r[1], r[2]]);
      rebuildScene();
      if (notify) notifyStudio();
      return true;
    },
    // Every solid triangle of the view, for an STL model (D-165): three vertices per triangle in Å, wound outward.
    // Wire meshes (selection halos) and nearly clear ones are left out; lines and dots have no thickness and are
    // only counted.
    meshTriangles: () => {
      rootGroup.updateMatrixWorld(true);
      const toRoot = rootGroup.matrixWorld.clone().invert();
      const m = new THREE.Matrix4();
      const v = new THREE.Vector3();
      const out = [];
      let lines = 0;
      rootGroup.traverse((o) => {
        if (o === rootGroup || !o.visible) return;
        if (o.isLine || o.isPoints) { lines++; return; }
        if (!o.isMesh) return;
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!mat || mat.wireframe || mat.visible === false || (mat.transparent && mat.opacity < 0.2)) return;
        const pos = o.geometry.getAttribute('position');
        if (!pos) return;
        const idx = o.geometry.getIndex();
        m.multiplyMatrices(toRoot, o.matrixWorld);
        const flip = m.determinant() < 0;
        const n = idx ? idx.count : pos.count;
        for (let k = 0; k + 2 < n; k += 3) {
          for (const t of (flip ? [k, k + 2, k + 1] : [k, k + 1, k + 2])) {
            v.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(m);
            out.push(v.x, v.y, v.z);
          }
        }
      });
      return { positions: new Float32Array(out), lines };
    },
    // Draw atoms as ellipsoids (D-169): fn(atom index) gives { axes: three unit vectors, radii: three semi-axes in Å }
    // or null to keep the ball; null for fn draws balls again.
    setAtomShapes: (fn) => { atomShape = typeof fn === 'function' ? fn : null; rebuildScene(); },
    // A value per atom for the labels (D-167), such as a Bader charge, in POSCAR order; false if the count differs.
    setAtomValues: (name, unit, values) => {
      const s = state.structure;
      if (!s || !values || values.length !== s.atoms.length) return false;
      const o = poscarOrder(s.atoms);
      const byAtom = new Array(s.atoms.length).fill(null);
      values.forEach((v, p) => { byAtom[o[p]] = v; });
      state.labels.values = { name, unit, byAtom, owner: s };
      const opt = document.querySelector('#lbl-text option[value="value"]');
      if (opt) { opt.disabled = false; opt.textContent = `Site label and ${name} (${unit})`; }
      if (state.showLabels && state.labels.text === 'value') updateProjectedLabels();
      return true;
    },
    // Each drawn atom: its index and its place in the view (overlays that sit on atoms, D-156).
    drawnAtoms: () => displayedAtoms.map((d) => ({ i: d.origIdx, cart: d.cart.slice() })),
    // The atom labels the view drew last (D-154): how many, how many were left out, and their text.
    labelInfo: () => ({ drawn: labelStats.drawn, hidden: labelStats.hidden, texts: labelStats.texts.slice(), mirrored: labelStats.mirrored || 0 }),
    // The camera now (D-153): projection, field of view, zoom (orthographic half height and perspective distance),
    // the view rotation as a quaternion, and how many dots the dot surfaces draw.
    viewState: () => ({
      ortho: state.isOrtho, fov: state.fov, orthoSize: camState.orthoSize, dist: camState.dist,
      quat: [camState.quat.x, camState.quat.y, camState.quat.z, camState.quat.w],
      dots: rootGroup.children.filter((o) => o.isPoints).reduce((n, o) => n + o.geometry.getAttribute('position').count, 0),
    }),
    siteGroups: () => {
      const o = linkedOn() ? currentOrbits() : null;
      return o ? { orbit: o.orbit.slice(), nOps: o.nOps, labels: orbitLabels(state.structure) } : null;
    },
    redraw: () => rebuildScene(),
    // Molecule mode: bond orders to draw, keyed "i-j" with i < j (atom indices). They live on the structure,
    // so undo and redo bring them back; a new load or a rewritten POSCAR starts with none.
    setBondOrders: (map, undoable) => { if (!state.structure) return; if (undoable) pushHistory(); state.structure.bondOrders = map && typeof map === 'object' ? { ...map } : {}; rebuildScene(); },
    getBondOrders: () => ({ ...((state.structure && state.structure.bondOrders) || {}) }),
    undo: undoStep,
    redo: redoStep,
    loadSampleKey: loadSample,
    setMomentsByElement: (map) => {
      pushHistory();
      state.magMode = 'collinear';
      state.structure.atoms.forEach(a => { a.mag = [0, 0, map[a.el] || 0]; });
      setArrows(true);
      refreshAllUI(false);
      updateMagModeBtns();
    },
    // Molecule mode (molecule.ts): read the selection, keep one structure per mode, and load without undo steps.
    getSelection: () => state.selectedAtomIndices.slice(),
    onSelect: fn => selectListeners.push(fn),
    snapshot: () => cloneStructure(state.structure),
    restore: (s) => {
      state.structure = cloneStructure(s);
      state.history = []; state.future = []; syncHistoryButtons();
      state.selectedAtomIndices = []; state.measurements = []; state.speciesConfig = {};
      refreshAllUI(true);
      fitCameraToStructure();
    },
    loadFresh: (text, name, displayName) => {
      loadStructureText(text, name, displayName);
      state.history = []; state.future = []; syncHistoryButtons();
    },
    openRightTab: t => { const b = document.querySelector(`[data-right-tab="${t}"]`); if (b) b.click(); },
    toast: showToast,
    log: logConsole,
    resize: () => setTimeout(updateCameraTransform, 30),
    fit: () => fitCameraToStructure(),
    showArrows: (on) => { setArrows(on); rebuildScene(); },
    // Name of the ordering just built (e.g. "AFM-A"), used for the .mcif file name and title (D-137).
    setMagTag: (tag) => { magTag = tag ? { tag: String(tag), sig: momentSig() } : null; },
    isDark: () => state.dark,
    refresh: () => refreshVaspPreview()
  };

  // =========================================================================
  // 12. INITIALIZE APP
  // =========================================================================
  if (window.lucide) lucide.createIcons();
  // Narrow workspace (the site sidebar takes part of the window): the side panels start closed, as drawers.
  const ws = document.querySelector('.studio-root');
  if ((ws ? ws.clientWidth : window.innerWidth) <= 1000) {
    document.getElementById('left-sidebar').classList.add('hidden');
    document.getElementById('right-workbench').classList.add('hidden');
  }
  // boot.ts calls start() in its own task after this script, so setting up the workspace and loading the
  // first structure are two short tasks instead of one long one.
  window.VESTA.start = function () {
    state.dark = siteIsDark();
    // The molecule page swaps this sample for a molecule as soon as it starts (molecule.ts), and its symmetry
    // panel is hidden there, so it skips the symmetry search of a crystal nobody sees.
    const molecule = ws && ws.dataset.mode === 'molecule';
    loadSample('nio_afm', !molecule);
    if (animId) cancelAnimationFrame(animId);
    animate();
  };
})();

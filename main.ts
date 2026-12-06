// Ticket 3 draft: ticket2 core, A2 top-4, B 250M, resumable C and shared B views.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWasmSolver } from './glue.mjs';
const FACES = 'URFDLB';
const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];
const MOVE_NAMES = [];
for (let f = 0; f < 6; f++) for (const s of ['', '2', "'"]) MOVE_NAMES.push(FACES[f] + s);
const FACE_OF = new Int8Array(18);
for (let m = 0; m < 18; m++) FACE_OF[m] = (m / 3) | 0;
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;
const fi = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [fi('U', 9), fi('R', 1), fi('F', 3)], [fi('U', 7), fi('F', 1), fi('L', 3)],
  [fi('U', 1), fi('L', 1), fi('B', 3)], [fi('U', 3), fi('B', 1), fi('R', 3)],
  [fi('D', 3), fi('F', 9), fi('R', 7)], [fi('D', 1), fi('L', 9), fi('F', 7)],
  [fi('D', 7), fi('B', 9), fi('L', 7)], [fi('D', 9), fi('R', 9), fi('B', 7)],
];
const EDGE_FACELET = [
  [fi('U', 6), fi('R', 2)], [fi('U', 8), fi('F', 2)], [fi('U', 4), fi('L', 2)], [fi('U', 2), fi('B', 2)],
  [fi('D', 6), fi('R', 8)], [fi('D', 2), fi('F', 8)], [fi('D', 4), fi('L', 8)], [fi('D', 8), fi('B', 8)],
  [fi('F', 6), fi('R', 4)], [fi('F', 4), fi('L', 6)], [fi('B', 6), fi('L', 4)], [fi('B', 4), fi('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
function freshCube() {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    cp2: [0, 1, 2, 3, 4, 5, 6, 7], co2: [0, 0, 0, 0, 0, 0, 0, 0],
    ep2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo2: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}
function mulCorner(st, mv) {
  const cp = st.cp; const co = st.co; const ncp = st.cp2; const nco = st.co2;
  for (let t = 0; t < 8; t++) { const fr = mv.cp[t]; ncp[t] = cp[fr]; nco[t] = (co[fr] + mv.co[t]) % 3; }
  st.cp2 = cp; st.co2 = co; st.cp = ncp; st.co = nco;
}
function mulEdge(st, mv) {
  const ep = st.ep; const eo = st.eo; const nep = st.ep2; const neo = st.eo2;
  for (let t = 0; t < 12; t++) { const fr = mv.ep[t]; nep[t] = ep[fr]; neo[t] = (eo[fr] + mv.eo[t]) % 2; }
  st.ep2 = ep; st.eo2 = eo; st.ep = nep; st.eo = neo;
}
function faceletsToCube(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = freshCube();
  const seenC = new Set(); const seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const a = s[CORNER_FACELET[i][ori]];
    const b = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const d = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === a && cc[1] === b && cc[2] === d);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j); c.cp[i] = j; c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]]; const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j); c.ep[i] = j; c.eo[i] = o;
  }
  let edgeParity = 0;
  for (let i = 1; i < 12; i++) for (let j = 0; j < i; j++) if (c.ep[j] > c.ep[i]) edgeParity ^= 1;
  if (c.co.reduce((a, b) => a + b, 0) % 3 || c.eo.reduce((a, b) => a + b, 0) % 2 || cornerParity(c) !== edgeParity) return null;
  return c;
}
function invCubieState(s) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[s.cp[i]] = i; co[s.cp[i]] = (3 - s.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[s.ep[i]] = i; eo[s.ep[i]] = s.eo[i]; }
  return { cp, co, ep, eo };
}
function cubieToFacelets(s) {
  const out = new Array(54);
  for (let f = 0; f < 6; f++) out[9 * f + 4] = FACES[f];
  for (let i = 0; i < 8; i++) {
    const cc = CORNER_COLOR[s.cp[i]];
    for (let m = 0; m < 3; m++) out[CORNER_FACELET[i][m]] = cc[(m - s.co[i] + 3) % 3];
  }
  for (let i = 0; i < 12; i++) {
    const ec = EDGE_COLOR[s.ep[i]];
    out[EDGE_FACELET[i][0]] = s.eo[i] === 0 ? ec[0] : ec[1];
    out[EDGE_FACELET[i][1]] = s.eo[i] === 0 ? ec[1] : ec[0];
  }
  return out.join('');
}
function invMove(m) { const f = (m / 3) | 0, p = m % 3; return f * 3 + (2 - p); }
function invertSeq(seq) { const r = new Array(seq.length); for (let i = 0; i < seq.length; i++) r[i] = invMove(seq[seq.length - 1 - i]); return r; }
const CNK = [];
for (let n = 0; n <= 12; n++) {
  CNK.push([]);
  for (let k = 0; k <= 12; k++) {
    if (k < 0 || k > n) { CNK[n].push(0); continue; }
    let kk = k > n - k ? n - k : k; let s = 1;
    for (let i = 0; i < kk; i++) s = (s * (n - i)) / (i + 1);
    CNK[n].push(s);
  }
}
const cnk = (n, k) => (k < 0 || k > n || n < 0 || n > 12) ? 0 : CNK[n][k];
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600];
function fact(n) { return FACT[n]; }
function rotL(a, l, r) { const t = a[l]; for (let i = l; i < r; i++) a[i] = a[i + 1]; a[r] = t; }
function rotR(a, l, r) { const t = a[r]; for (let i = r; i > l; i--) a[i] = a[i - 1]; a[l] = t; }
function permEncode(perm, lo, hi, n, fromEnd) {
  const k = hi - lo + 1;
  const our = new Array(k);
  let a = 0; let x = 0;
  if (!fromEnd) {
    for (let j = 0; j < n; j++) if (perm[j] >= lo && perm[j] <= hi) { a += cnk(j, x + 1); our[x] = perm[j]; x++; }
  } else {
    for (let j = n - 1; j >= 0; j--) if (perm[j] >= lo && perm[j] <= hi) { a += cnk(n - 1 - j, x + 1); our[k - 1 - x] = perm[j]; x++; }
  }
  let b = 0;
  for (let j = k - 1; j >= 0; j--) {
    let s = 0;
    while (our[j] !== lo + j) { rotL(our, 0, j); s++; }
    b = (j + 1) * b + s;
  }
  return a * fact(k) + b;
}
function permDecode(idx, lo, hi, n, fromEnd, out) {
  const k = hi - lo + 1; const fb = fact(k);
  let b = idx % fb; let a = (idx / fb) | 0;
  const our = new Array(k);
  for (let i = 0; i < k; i++) our[i] = lo + i;
  for (let j = 1; j < k; j++) {
    let s = b % (j + 1); b = (b / (j + 1)) | 0;
    while (s > 0) { rotR(our, 0, j); s--; }
  }
  for (let i = 0; i < n; i++) out[i] = -1;
  let x = k - 1;
  if (!fromEnd) {
    for (let j = n - 1; j >= 0; j--) { const c = cnk(j, x + 1); if (a - c >= 0) { out[j] = our[x]; a -= c; x--; } }
  } else {
    for (let j = 0; j < n; j++) { const c = cnk(n - 1 - j, x + 1); if (a - c >= 0) { out[j] = our[k - 1 - x]; a -= c; x--; } }
  }
  return out;
}
const twistOf = (co) => { let v = 0; for (let i = 0; i < 7; i++) v = 3 * v + co[i]; return v; };
const flipOf = (eo) => { let v = 0; for (let i = 0; i < 11; i++) v = 2 * v + eo[i]; return v; };
function setTwist(st, idx) {
  let parity = 0;
  for (let i = 6; i >= 0; i--) { const o = idx % 3; idx = (idx / 3) | 0; st.co[i] = o; parity += o; }
  st.co[7] = (3 - (parity % 3)) % 3;
}
function setFlip(st, idx) {
  let parity = 0;
  for (let i = 10; i >= 0; i--) { const o = idx % 2; idx = (idx / 2) | 0; st.eo[i] = o; parity += o; }
  st.eo[11] = (2 - (parity % 2)) % 2;
}
const COORDS = {
  twist: { corner: true, size: 2187, get: (st) => twistOf(st.co), set: (st, i) => setTwist(st, i) },
  flip: { corner: false, size: 2048, get: (st) => flipOf(st.eo), set: (st, i) => setFlip(st, i) },
  frtobr: { corner: false, size: 11880, get: (st) => permEncode(st.ep, 8, 11, 12, true), set: (st, i) => permDecode(i, 8, 11, 12, true, st.ep) },
  urftodlf: { corner: true, size: 20160, get: (st) => permEncode(st.cp, 0, 5, 8, false), set: (st, i) => permDecode(i, 0, 5, 8, false, st.cp) },
  urtodf: { corner: false, size: 20160, get: (st) => permEncode(st.ep, 0, 5, 12, false), set: (st, i) => permDecode(i, 0, 5, 12, false, st.ep) },
  urtoul: { corner: false, size: 1320, get: (st) => permEncode(st.ep, 0, 2, 12, false), set: (st, i) => permDecode(i, 0, 2, 12, false, st.ep) },
  ubtodf: { corner: false, size: 1320, get: (st) => permEncode(st.ep, 3, 5, 12, false), set: (st, i) => permDecode(i, 3, 5, 12, false, st.ep) },
};
function cornerParity(st) {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (st.cp[j] > st.cp[i]) s++;
  return s % 2;
}
const N_SLICE = 495;
const N_SLICE2 = 24;
let T = null;
function buildMoveTable(desc) {
  const tab = new Int32Array(desc.size * 18);
  const st = freshCube();
  for (let i = 0; i < desc.size; i++) {
    desc.set(st, i);
    for (let f = 0; f < 6; f++) {
      for (let p = 0; p < 3; p++) {
        if (desc.corner) mulCorner(st, BASIC[f]); else mulEdge(st, BASIC[f]);
        tab[i * 18 + f * 3 + p] = desc.get(st);
      }
      if (desc.corner) mulCorner(st, BASIC[f]); else mulEdge(st, BASIC[f]);
    }
  }
  return tab;
}
function buildPruning(size, moves, next) {
  const tab = new Uint8Array(size).fill(255);
  const q = new Int32Array(size);
  tab[0] = 0; q[0] = 0;
  let head = 0; let tail = 1;
  while (head < tail) {
    const cur = q[head++]; const d = tab[cur];
    for (let k = 0; k < moves.length; k++) {
      const nx = next(cur, moves[k], k);
      if (tab[nx] === 255) { tab[nx] = d + 1; q[tail++] = nx; }
    }
  }
  return tab;
}
// Two masks encode moves that reduce or do not increase each PDB distance.
function buildMasks(dist, aTrans, bTrans, nb) {
  const masks = new Uint32Array(dist.length * 2);
  for (let i = 0; i < dist.length; i++) {
    const b = i % nb, a = (i / nb) | 0, d = dist[i];
    let down = 0, same = 0;
    for (let m = 0; m < 18; m++) {
      const nd = dist[aTrans[a * 18 + m] * nb + bTrans[b * 18 + m]];
      if (nd <= d) { same |= 1 << m; if (nd < d) down |= 1 << m; }
    }
    masks[i * 2] = down; masks[i * 2 + 1] = same;
  }
  return masks;
}
function initTables() {
  if (T) return T;
  const mvTwist = buildMoveTable(COORDS.twist);
  const mvFlip = buildMoveTable(COORDS.flip);
  const mvFR = buildMoveTable(COORDS.frtobr);
  const mvURF = buildMoveTable(COORDS.urftodlf);
  const mvURDF = buildMoveTable(COORDS.urtodf);
  const mvURUL = buildMoveTable(COORDS.urtoul);
  const mvUBDF = buildMoveTable(COORDS.ubtodf);
  const sliceTrans = new Int16Array(N_SLICE * 18);
  for (let s = 0; s < N_SLICE; s++) for (let m = 0; m < 18; m++) sliceTrans[s * 18 + m] = (mvFR[s * 24 * 18 + m] / 24) | 0;
  const fr2Trans = new Int16Array(N_SLICE2 * MOVES2.length);
  for (let s = 0; s < N_SLICE2; s++) for (let k = 0; k < MOVES2.length; k++) fr2Trans[s * MOVES2.length + k] = mvFR[s * 18 + MOVES2[k]];
  const allMoves = Array.from({ length: 18 }, (_, m) => m);
  const sliceFlip = buildPruning(N_SLICE * 2048, allMoves, (i, m) => {
    const slice = i % N_SLICE; const flip = (i / N_SLICE) | 0;
    return mvFlip[flip * 18 + m] * N_SLICE + sliceTrans[slice * 18 + m];
  });
  const sliceTwist = buildPruning(N_SLICE * 2187, allMoves, (i, m) => {
    const slice = i % N_SLICE; const twist = (i / N_SLICE) | 0;
    return mvTwist[twist * 18 + m] * N_SLICE + sliceTrans[slice * 18 + m];
  });
  const sliceURF = buildPruning(N_SLICE2 * 20160 * 2, MOVES2, (i, m, k) => {
    const parity = i % 2; const s = ((i / 2) | 0) % N_SLICE2; const c = ((i / 2 / N_SLICE2) | 0);
    const np = parity ^ ((m % 3 === 1) ? 0 : 1);
    return (mvURF[c * 18 + m] * N_SLICE2 + fr2Trans[s * MOVES2.length + k]) * 2 + np;
  });
  const sliceURDF = buildPruning(N_SLICE2 * 20160 * 2, MOVES2, (i, m, k) => {
    const parity = i % 2; const s = ((i / 2) | 0) % N_SLICE2; const c = ((i / 2 / N_SLICE2) | 0);
    const np = parity ^ ((m % 3 === 1) ? 0 : 1);
    return (mvURDF[c * 18 + m] * N_SLICE2 + fr2Trans[s * MOVES2.length + k]) * 2 + np;
  });
  const flipTwist = new Uint8Array(2048 * 2187).fill(255);
  {
    const q = new Int32Array(2048 * 2187);
    flipTwist[0] = 0; q[0] = 0;
    let head = 0; let tail = 1;
    while (head < tail) {
      const cur = q[head++]; const d = flipTwist[cur];
      const tw = cur % 2187; const fl = (cur / 2187) | 0;
      const baseF = fl * 18; const baseT = tw * 18;
      for (let m = 0; m < 18; m++) {
        const nx = mvFlip[baseF + m] * 2187 + mvTwist[baseT + m];
        if (flipTwist[nx] === 255) { flipTwist[nx] = d + 1; q[tail++] = nx; }
      }
    }
  }
  const merge = new Int32Array(336 * 336).fill(-1);
  const epMerge = new Array(12);
  for (let i = 0; i < 20160; i++) {
    permDecode(i, 0, 5, 8, false, epMerge);
    merge[permEncode(epMerge, 0, 2, 8, false) * 336 + permEncode(epMerge, 3, 5, 8, false)] = i;
  }
  const maskSF = buildMasks(sliceFlip, mvFlip, sliceTrans, 495);
  const maskST = buildMasks(sliceTwist, mvTwist, sliceTrans, 495);
  const maskFT = buildMasks(flipTwist, mvFlip, mvTwist, 2187);
  T = { maskSF, maskST, maskFT, merge, mvTwist, mvFlip, mvFR, mvURF, mvURDF, mvURUL, mvUBDF, sliceTrans, fr2Trans, sliceFlip, sliceTwist, sliceURF, sliceURDF, flipTwist };
  return T;
}
function makeNext(order) {
  const second = new Set([3, 4, 5]);
  const next1 = [];
  const next2 = [];
  for (let last = 0; last < 7; last++) {
    const a = [];
    for (const f of order) {
      if (last === 6) { for (let p = 0; p < 3; p++) a.push(f * 3 + p); continue; }
      if (f === last) continue;
      if (second.has(last) && f === last - 3) continue;
      for (let p = 0; p < 3; p++) a.push(f * 3 + p);
    }
    next1.push(a);
    next2.push(MOVES2.filter((m) => last === 6 || (FACE_OF[m] !== last && !(second.has(last) && FACE_OF[m] === last - 3))));
  }
  return { next1, next2 };
}
const NEXT = makeNext([0, 1, 2, 3, 4, 5]);
const NEXT1 = NEXT.next1;
const NEXT2 = NEXT.next2;
let WASM = null;
function solveViewHybrid(cube, d1lo, d1hi, seedBest, seedSol, nodeCap, stats, target = 0, job = null) {
  const t = T;
  const { mvFR, mvURF, mvURDF, sliceURF, sliceURDF } = t;
  const flip0 = flipOf(cube.eo);
  const twist0 = twistOf(cube.co);
  const fr0 = permEncode(cube.ep, 8, 11, 12, true);
  const slice0 = (fr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urf0 = permEncode(cube.cp, 0, 5, 8, false);
  const urul0 = permEncode(cube.ep, 0, 2, 12, false);
  const ubdf0 = permEncode(cube.ep, 3, 5, 12, false);
  const path = WASM.pathU8;
  const ex = WASM.instance.exports;
  const weight = job ? 8 : 1;
  const endpointCost = job ? 256 : 0;
  if (job && job.state) {
    path.set(job.state.path); WASM.cursorU8.set(job.state.cursor);
  } else WASM.cursorU8.fill(0);
  let best = seedSol;
  let bestLen = seedBest;
  let stop = false;
  let hitTarget = false;
  let mind2_11 = 99;
  let e6_11 = 0;
  let p2nodes = 0;
  let p2limit = 0;
  let endpoints = 0;
  let mind2 = 99;
  let e6 = 0;

  function dist2min(urtodf, urf, fr, parity) {
    const a = sliceURDF[(urtodf * N_SLICE2 + fr) * 2 + parity];
    const b = sliceURF[(urf * N_SLICE2 + fr) * 2 + parity];
    return a > b ? a : b;
  }
  function d2over(urtodf, urf, fr, parity, left) {
    if (sliceURDF[(urtodf * N_SLICE2 + fr) * 2 + parity] > left) return true;
    if (sliceURF[(urf * N_SLICE2 + fr) * 2 + parity] > left) return true;
    return false;
  }
  function phase2(depth, left, urtodf, urf, fr, parity, last) {
    p2nodes++;
    if (p2nodes >= p2limit) { stop = true; return false; }
    if (left === 0) return urtodf === 0 && urf === 0 && fr === 0 && parity === 0;
    if (d2over(urtodf, urf, fr, parity, left)) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      const np = parity ^ ((m % 3 === 1) ? 0 : 1);
      if (phase2(depth + 1, left - 1, mvURDF[urtodf * 18 + m], mvURF[urf * 18 + m], mvFR[fr * 18 + m], np, FACE_OF[m])) return true;
      if (stop) return false;
    }
    return false;
  }
  const endpoint = (d1, urtodf, d2min, urf, fr, parity, last) => {
    endpoints = ex.endpoints.value;
    const p1now = Number(ex.nodes.value);
    p2limit = p2nodes + Math.max(0, Math.floor((nodeCap - p1now - weight * p2nodes - endpointCost * endpoints) / weight));
    if (stats && d1 === 12) {
      if (d2min < mind2) mind2 = d2min;
      if (d2min <= 6) e6++;
    }
    if (stats && d1 === 11) {
      if (d2min < mind2_11) mind2_11 = d2min;
      if (d2min <= 6) e6_11++;
    }
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urf, fr, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2; ex.bound.value = bestLen;
        if (target > 0 && bestLen <= target) hitTarget = true;
        ex.budget.value = BigInt(Math.max(p1now, nodeCap - weight * p2nodes - endpointCost * endpoints));
        return (hitTarget || stop) ? 1 : 0;
      }
      if (stop) { ex.budget.value = BigInt(p1now); return 1; }
    }
    ex.budget.value = BigInt(Math.max(p1now, nodeCap - weight * p2nodes - endpointCost * endpoints));
    return stop ? 1 : 0;
  };
  WASM.setEndpoint(endpoint);
  ex.bound.value = bestLen; ex.collect.value = stats ? 1 : 0;
  ex.endpointCost.value = BigInt(endpointCost);
  const wnodes = WASM.instance.exports.run(flip0, twist0, slice0, urf0, fr0, urul0, ubdf0, parity0, d1lo, d1hi, BigInt(nodeCap));
  endpoints = ex.endpoints.value;
  const p1nodes = Number(wnodes);
  const completed = ex.stopped.value === 0;
  if (job) job.state = completed || hitTarget ? null : {
    path: path.slice(), cursor: WASM.cursorU8.slice(),
  };
  return { best, bestLen, nodes: p1nodes + p2nodes, work: p1nodes + weight * p2nodes + endpointCost * endpoints, p1nodes, p2nodes, endpoints, mind2, e6, mind2_11, e6_11, completed, hitTarget };
}
function firstSolution(cube, nodeCap) {
  const r = solveView(cube, 0, 13, 23, null, nodeCap, null);
  return r.best;
}
const FACE_N = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const CORNER_POS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
const EDGE_POS = [[1, 1, 0], [0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, -1, 0], [0, -1, 1], [-1, -1, 0], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]];
const POS54 = new Array(54); const NORM54 = new Array(54);
for (let f = 0; f < 6; f++) { POS54[9 * f + 4] = FACE_N[f]; NORM54[9 * f + 4] = FACE_N[f]; }
for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) { const p = CORNER_FACELET[i][n]; POS54[p] = CORNER_POS[i]; NORM54[p] = FACE_N[(p / 9) | 0]; }
for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) { const p = EDGE_FACELET[i][n]; POS54[p] = EDGE_POS[i]; NORM54[p] = FACE_N[(p / 9) | 0]; }
const keyOf = (pos, n) => pos[0] + ',' + pos[1] + ',' + pos[2] + '|' + n[0] + ',' + n[1] + ',' + n[2];
const INDEX_BY_KEY = new Map();
for (let p = 0; p < 54; p++) INDEX_BY_KEY.set(keyOf(POS54[p], NORM54[p]), p);
function applyMat(M, v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; }
function rotationMaps(M) {
  const perm = new Array(54);
  for (let p = 0; p < 54; p++) perm[INDEX_BY_KEY.get(keyOf(applyMat(M, POS54[p]), applyMat(M, NORM54[p])))] = p;
  const letterMap = {};
  const moveMap = new Array(6);
  for (let a = 0; a < 6; a++) {
    const nb = applyMat(M, FACE_N[a]);
    const b = FACE_N.findIndex((n) => n[0] === nb[0] && n[1] === nb[1] && n[2] === nb[2]);
    letterMap[FACES[a]] = FACES[b];
    moveMap[b] = a;
  }
  return { perm, letterMap, moveMap };
}
function transformString(s, maps) {
  let out = '';
  for (let q = 0; q < 54; q++) out += maps.letterMap[s[maps.perm[q]]];
  return out;
}
function mapMoveBack(m, maps) { return maps.moveMap[(m / 3) | 0] * 3 + (m % 3); }
const AXIS_MAPS = [
  rotationMaps([[1, 0, 0], [0, 1, 0], [0, 0, 1]]),
  rotationMaps([[1, 0, 0], [0, 0, 1], [0, -1, 0]]),
  rotationMaps([[0, -1, 0], [1, 0, 0], [0, 0, 1]]),
];
const AXIS_NAMES = ['U', 'F', 'R'];
const VIEW_RANK = { 'Ufwd': 4, 'Uinv': 5, 'Ffwd': 0, 'Finv': 2, 'Rfwd': 1, 'Rinv': 3 };
process.umask(0o022);
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
WASM = await createWasmSolver();
WASM.writeTables(T);
WASM.writeStatics(NEXT1, FACE_OF, IN_MOVES2);
const solveView = solveViewHybrid;
const cubes = [];
const totals = { A: 0, A2: 0, B: 0, C: 0, fallback: 0 };
for (const id of readdirSync(I).sort()) {
  let s = null;
  try { s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim(); } catch {}
  const base = s === null ? null : faceletsToCube(s);
  cubes.push({ id, s: base ? s : null, sInv: base ? cubieToFacelets(invCubieState(base)) : null,
    best: null, bestLen: 99, views: [], bVisited: false });
}
function accept(c, v, r) {
  if (r.best === null || r.bestLen >= c.bestLen) return false;
  const mapped = r.best.map((m) => mapMoveBack(m, AXIS_MAPS[v.ai]));
  c.best = v.side === 0 ? mapped : invertSeq(mapped);
  c.bestLen = c.best.length; c.bestView = v.name;
  return true;
}
const prior = (a, b) => VIEW_RANK[a.name] - VIEW_RANK[b.name];
const cheap = (a, b) => (a.cost - b.cost) || prior(a, b);
function bView(c) {
  if (c.improvedA2) return c.views.find((v) => v.name === c.bestView);
  return c.views.slice().sort((a, b) => (a.mind2_11 - b.mind2_11) ||
    (b.e6_11 - a.e6_11) || prior(a, b) || (a.bestLen - b.bestLen))[0];
}
for (const c of cubes) {
  if (c.s === null) continue;
  for (let ai = 0; ai < 3; ai++) for (let side = 0; side < 2; side++) {
    const cube = faceletsToCube(transformString(side === 0 ? c.s : c.sInv, AXIS_MAPS[ai]));
    const r = solveView(cube, 0, 11, 23, null, 40000000, true);
    totals.A += r.nodes;
    const v = { name: AXIS_NAMES[ai] + (side === 0 ? 'fwd' : 'inv'), ai, side, cube,
      bestLen: r.bestLen, mind2_11: r.mind2_11, e6_11: r.e6_11, cost: r.p1nodes };
    c.views.push(v); accept(c, v, r);
  }
}
for (const c of cubes) {
  if (!c.best || c.bestLen < 19) continue;
  const vs = c.views.slice().sort((a, b) => (a.bestLen - b.bestLen) ||
    (b.e6_11 - a.e6_11) || (a.mind2_11 - b.mind2_11) || prior(a, b));
  for (const v of vs.slice(0, 4)) {
    const r = solveView(v.cube, 12, 12, c.bestLen, null, 40000000, false);
    totals.A2 += r.nodes;
    if (accept(c, v, r)) c.improvedA2 = true;
  }
}
for (const c of cubes) {
  if (c.s === null || c.best !== null) continue;
  const sol = firstSolution(faceletsToCube(c.s), 50000000);
  if (sol !== null) { c.best = sol; c.bestLen = sol.length; }
}
const cands = cubes.filter((c) => c.best !== null && c.bestLen >= 18);
cands.sort((a, b) => (b.bestLen - a.bestLen) ||
  (Number(!!b.improvedA2) - Number(!!a.improvedA2)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
for (const c of cands) {
  const cap = Math.min(80000000, 250000000 - totals.B);
  if (cap <= 0) break;
  const v = bView(c);
  if (!v) continue;
  const r = solveView(v.cube, 13, 13, c.bestLen, null, cap, false, c.bestLen - 1);
  totals.B += r.nodes; c.bVisited = true; c.bView = v.name;
  accept(c, v, r);
}
// C work includes P1 nodes, eight units per JS P2 node and 256 per endpoint.
// Each cube gets one 8M-work turn per round; a cursor resumes partial trees.
// No requirement that B finished: global B exhaustion must not exclude C.
const pool = 1000000000 + Math.max(0, 250000000 - totals.B);
const reserve = cubes.some((c) => c.bestLen >= 19 && !c.bVisited) ? 60000000 : 0;
const jobs = cubes.filter((c) => c.best && c.bestLen >= 19).map((c) => ({
  c, views: c.views.slice().sort(cheap), vi: 0, used: 0, state: null,
})).sort((a, b) => cheap(a.views[0], b.views[0]) || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
let progress = true;
while (progress && totals.C < pool - reserve) {
  progress = false;
  for (const j of jobs) {
    if (j.c.bestLen < 19 || j.vi === j.views.length) continue;
    const cap = Math.min(8000000, 40000000 - j.used, pool - reserve - totals.C);
    if (cap <= 0) continue;
    progress = true;
    const v = j.views[j.vi];
    const r = solveView(v.cube, 14, 14, j.c.bestLen, null, cap, false, j.c.bestLen - 1, j);
    totals.C += r.work; j.used += r.work; v.cWork = (v.cWork || 0) + r.work;
    accept(j.c, v, r);
    v.resumeC = j.state; v.cCompleted = r.completed;
    if (r.completed || r.hitTarget || j.used >= 40000000) {
      j.vi++; j.used = 0; j.state = null;
    }
  }
}
// Unvisited-B cubes receive residual work before any repeat of a B view.
const unvisited = cubes.filter((c) => c.best && c.bestLen >= 19 && !c.bVisited)
  .sort((a, b) => (b.bestLen - a.bestLen) || cheap(a.views.slice().sort(cheap)[0], b.views.slice().sort(cheap)[0]) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
for (let k = 0; k < unvisited.length; k++) {
  const c = unvisited[k];
  const remaining = pool - totals.C - totals.fallback;
  const cap = Math.min(80000000, Math.floor(remaining / (unvisited.length - k)));
  if (cap <= 0) break;
  const v = bView(c);
  const r = solveView(v.cube, 13, 13, c.bestLen, null, cap, false, c.bestLen - 1);
  totals.fallback += r.nodes; c.bVisited = true;
  accept(c, v, r);
}
// Preserve the first C sweep, then resume unfinished promising cubes, cheapest view first.
totals.D = 0;
const extraJobs = cubes.filter(c => c.best && c.bestLen >= 19).map(c => {
  const views = c.views.filter(v => !v.cCompleted).sort(cheap);
  return {c, views, vi:0, used:0, state:views[0]?.resumeC || null};
});
let extraProgress = true;
while (extraProgress && totals.D < 1000000000) {
  extraProgress = false;
  for (const j of extraJobs) {
    if (j.c.bestLen < 19 || j.vi >= j.views.length) continue;
    const cap = Math.min(8000000, 80000000-j.used, 1000000000-totals.D);
    if (cap <= 0) continue;
    extraProgress = true;
    const v = j.views[j.vi];
    const r = solveView(v.cube, 14, 14, j.c.bestLen, null, cap, false, j.c.bestLen-1, j);
    totals.D += r.work; j.used += r.work;
    accept(j.c, v, r);
    if (r.completed || r.hitTarget || j.used >= 80000000) {
      j.vi++; j.used=0; j.state=j.views[j.vi]?.resumeC || null;
    }
  }
}
// Share one additional B pool over alternate views; never read elapsed time.
totals.E = 0;
const bJobs = cubes.filter(c => c.best && c.bestLen >= 19).map(c => ({
  c, views:c.views.filter(v => v.name !== (c.bView || bView(c)?.name)).sort((a,b) =>
    (a.mind2_11-b.mind2_11) || (b.e6_11-a.e6_11) || cheap(a,b)),
  vi:0, used:0, state:null,
}));
let bProgress = true;
while (bProgress && totals.E < 600000000) {
  bProgress = false;
  for (const j of bJobs) {
    if (j.c.bestLen < 19 || j.vi >= j.views.length) continue;
    const cap = Math.min(8000000, 80000000-j.used, 600000000-totals.E);
    if (cap <= 0) continue;
    bProgress = true;
    const v = j.views[j.vi];
    const r = solveView(v.cube, 13, 13, j.c.bestLen, null, cap, false, j.c.bestLen-1, j);
    totals.E += r.work; j.used += r.work;
    accept(j.c, v, r);
    if (r.completed || r.hitTarget || j.used >= 80000000) {
      j.vi++; j.used=0; j.state=null;
    }
  }
}
for (const c of cubes) {
  mkdirSync(join(O, c.id), { recursive: true, mode: 0o755 });
  writeFileSync(join(O, c.id, 'solution.txt'), (c.best || []).map((m) => MOVE_NAMES[m]).join(' ') + '\n', { mode: 0o644 });
}
export { cubes, totals };

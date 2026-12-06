// Runtime-emitted v10b phase-1 kernel with resumable DFS cursors.
export const OFFS = {
  NEXTBITS: 72, NEXTINDEX: 368,
  MASKSF: 11782460, MASKST: 19892540, MASKFT: 28553060,
  MERGE: 9395516, P2E: 9847100, P2C: 10814780,
  CURSOR: 320, PATH: 0, NEXT1CNT: 64, NEXT1MOV: 128, FACEOF: 256, INMOVES2: 288,
  MVFLIP: 512, MVTWIST: 147968, SLICETRANS: 305432, MVFR: 323252,
  MVURF: 1178612, MVURUL: 2630132, MVUBDF: 2725172,
  SLICEFLIP: 2820212, SLICETWIST: 3833972, FLIPTWIST: 4916537,
};
export const MEM_PAGES = 1000;
export const N_SLICE = 495;
export const N_SLICE2 = 24;
function lebU(n) {
  const out = [];
  n = n >>> 0;
  do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; out.push(b); } while (n);
  return out;
}
function lebS(n) {
  const out = [];
  let more = true;
  while (more) {
    let b = n & 0x7f;
    n >>= 7;
    if ((n === 0 && (b & 0x40) === 0) || (n === -1 && (b & 0x40) !== 0)) more = false;
    else b |= 0x80;
    out.push(b);
  }
  return out;
}
function lebS64(n) {
  const out = [];
  let v = BigInt(n);
  for (;;) {
    let b = Number(v & 0x7fn);
    v >>= 7n;
    if ((v === 0n && (b & 0x40) === 0) || (v === -1n && (b & 0x40) !== 0)) { out.push(b); break; }
    out.push(b | 0x80);
  }
  return out;
}
function vec(items) {
  const body = [];
  for (const it of items) body.push(...it);
  return [...lebU(items.length), ...body];
}
function section(id, payload) { return [id, ...lebU(payload.length), ...payload]; }
function nameBytes(s) { const b = [...Buffer.from(s, 'utf8')]; return [...lebU(b.length), ...b]; }
class Asm {
  constructor() { this.b = []; this.labels = []; }
  u8(x) { this.b.push(x & 0xff); return this; }
  lebU(n) { for (const x of lebU(n)) this.b.push(x); return this; }
  lebS(n) { for (const x of lebS(n)) this.b.push(x); return this; }
  lebS64(n) { for (const x of lebS64(n)) this.b.push(x); return this; }
  op(x) { return this.u8(x); }
  i32c(n) { this.op(0x41); this.lebS(n); return this; }
  i64c(n) { this.op(0x42); this.lebS64(typeof n === 'bigint' ? n : BigInt(n)); return this; }
  lg(i) { this.op(0x20); this.lebU(i); return this; }
  ls(i) { this.op(0x21); this.lebU(i); return this; }
  gg(i) { this.op(0x23); this.lebU(i); return this; }
  gs(i) { this.op(0x24); this.lebU(i); return this; }
  call(f) { this.op(0x10); this.lebU(f); return this; }
  ret() { return this.op(0x0f); }
  drop() { return this.op(0x1a); }
  block() { this.op(0x02); this.u8(0x40); this.labels.push(1); return this; }
  loop() { this.op(0x03); this.u8(0x40); this.labels.push(1); return this; }
  if_() { this.op(0x04); this.u8(0x40); this.labels.push(1); return this; }
  ifI32() { this.op(0x04); this.u8(0x7f); this.labels.push(1); return this; }
  else_() { return this.op(0x05); }
  end() { this.op(0x0b); this.labels.pop(); return this; }
  br(d) { this.op(0x0c); this.lebU(d); return this; }
  brIf(d) { this.op(0x0d); this.lebU(d); return this; }
  load32(a = 2, o = 0) { this.op(0x28); this.lebU(a); this.lebU(o); return this; }
  load8u(a = 0, o = 0) { this.op(0x2d); this.lebU(a); this.lebU(o); return this; }
  load16u(a = 1, o = 0) { this.op(0x2f); this.lebU(a); this.lebU(o); return this; }
  store8(a = 0, o = 0) { this.op(0x3a); this.lebU(a); this.lebU(o); return this; }
  add32() { return this.op(0x6a); } sub32() { return this.op(0x6b); }
  mul32() { return this.op(0x6c); } remU32() { return this.op(0x70); }
  and32() { return this.op(0x71); } or32() { return this.op(0x72); }
  xor32() { return this.op(0x73); } shl32() { return this.op(0x74); }
  eqz32() { return this.op(0x45); } eq32() { return this.op(0x46); }
  ne32() { return this.op(0x47); } ltU32() { return this.op(0x49); }
  leU32() { return this.op(0x4d); } gtU32() { return this.op(0x4b); }
  geU32() { return this.op(0x4f); }
  ctz32() { return this.op(0x68); } extend32() { return this.op(0xad); } wrap64() { return this.op(0xa7); }
  sub64() { return this.op(0x7d); } ltU64() { return this.op(0x54); }
  add64() { return this.op(0x7c); } geU64() { return this.op(0x5a); }
}
const G = { nodes: 0, stop: 1, nodeCap: 2, urf0: 3, fr0: 4, urul0: 5, ubdf0: 6, parity0: 7, bound: 8, collect: 9, endpoints: 10, endpointCost: 11 };
function emitPhase1() {
  const a = new Asm();
  a.gg(G.nodes).i64c(1).add64().gs(G.nodes);
  a.gg(G.nodes).gg(G.nodeCap).geU64().if_().i32c(1).gs(G.stop).ret().end();
  a.lg(1).eqz32().if_();
  a.lg(2).eqz32().lg(3).eqz32().and32().lg(4).eqz32().and32().if_();
  a.lg(0).eqz32().if_().lg(0).call(2).else_();
  a.i32c(OFFS.INMOVES2).i32c(OFFS.PATH).lg(0).i32c(1).sub32().add32().load8u().add32().load8u().eqz32()
    .if_().lg(0).call(2).end();
  a.end().end().ret().end();
  a.i32c(0x3ffff).ls(12);
  function mask(dist, masks) {
    a.i32c(dist).lg(13).add32().load8u().ls(14);
    a.lg(14).lg(1).gtU32().if_().i32c(0).ls(12).else_();
    a.lg(14).lg(1).eq32().if_();
    a.lg(12).i32c(masks).lg(13).i32c(8).mul32().add32().load32().and32().ls(12);
    a.else_().lg(14).i32c(1).add32().lg(1).eq32().if_();
    a.lg(12).i32c(masks+4).lg(13).i32c(8).mul32().add32().load32().and32().ls(12);
    a.end().end().end();
  }
  a.lg(2).i32c(495).mul32().lg(4).add32().ls(13); mask(OFFS.SLICEFLIP, OFFS.MASKSF);
  a.lg(3).i32c(495).mul32().lg(4).add32().ls(13); mask(OFFS.SLICETWIST, OFFS.MASKST);
  a.lg(2).i32c(2187).mul32().lg(3).add32().ls(13); mask(OFFS.FLIPTWIST, OFFS.MASKFT);
  a.i32c(OFFS.CURSOR).lg(0).add32().load8u().ls(6);
  a.i32c(OFFS.NEXT1CNT).lg(5).add32().load8u().ls(16);
  a.lg(6).lg(16).geU32().if_().i32c(0).ls(12).else_();
  a.i32c(OFFS.NEXT1MOV).lg(5).i32c(18).mul32().add32().lg(6).add32().load8u().ls(7);
  a.lg(12).i32c(OFFS.NEXTBITS).lg(5).i32c(4).mul32().add32().load32().and32();
  a.i32c(-1).lg(7).shl32().and32().ls(12);
  a.end();
  function chargeGap() {
    a.lg(15).if_();
    a.gg(G.nodes).lg(15).extend32().add64().ls(17);
    a.lg(17).gg(G.nodeCap).geU64().if_();
    a.gg(G.nodeCap).gg(G.nodes).sub64().wrap64().ls(15);
    a.gg(G.nodes).gg(G.nodeCap).geU64().if_().i32c(1).ls(15).end();
    a.lg(6).lg(15).add32().i32c(1).sub32().ls(6);
    a.i32c(OFFS.CURSOR).lg(0).add32().lg(6).store8();
    a.i32c(OFFS.PATH).lg(0).add32();
    a.i32c(OFFS.NEXT1MOV).lg(5).i32c(18).mul32().add32().lg(6).add32().load8u().store8();
    a.gg(G.nodes).lg(15).extend32().add64().gs(G.nodes);
    a.i32c(1).gs(G.stop).ret();
    a.else_().lg(17).gs(G.nodes).end().end();
  }
  a.block().loop();
  a.lg(12).eqz32().brIf(1);
  a.lg(12).ctz32().ls(7);
  a.i32c(OFFS.NEXTINDEX).lg(5).i32c(18).mul32().add32().lg(7).add32().load8u().ls(14);
  a.lg(14).lg(6).sub32().ls(15); chargeGap();
  a.lg(14).ls(6);
  a.i32c(OFFS.CURSOR).lg(0).add32().lg(6).store8();
  a.i32c(OFFS.PATH).lg(0).add32().lg(7).store8();
  a.lg(1).i32c(1).sub32().ls(11);
  a.i32c(OFFS.MVFLIP).lg(2).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(8);
  a.i32c(OFFS.MVTWIST).lg(3).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(9);
  a.i32c(OFFS.SLICETRANS).lg(4).i32c(18).mul32().lg(7).add32().i32c(2).mul32().add32().load16u().ls(10);
  a.lg(0).i32c(1).add32().lg(11).lg(8).lg(9).lg(10);
  a.i32c(OFFS.FACEOF).lg(7).add32().load8u().call(1);
  a.gg(G.stop).if_().ret().end();
  a.lg(6).i32c(1).add32().ls(6);
  a.lg(12).lg(12).i32c(1).sub32().and32().ls(12);
  a.br(0);
  a.end().end();
  a.lg(16).lg(6).sub32().ls(15); chargeGap();
  a.i32c(OFFS.CURSOR).lg(0).add32().i32c(0).store8();
  return a.b;
}
function emitLeaf() {
  const a = new Asm();
  a.gg(G.urf0).ls(1); a.gg(G.fr0).ls(2); a.gg(G.urul0).ls(3); a.gg(G.ubdf0).ls(4); a.gg(G.parity0).ls(5);
  a.i32c(0).ls(6);
  a.block().loop();
  a.lg(6).lg(0).geU32().brIf(1);
  a.i32c(OFFS.PATH).lg(6).add32().load8u().ls(7);
  a.i32c(OFFS.MVURF).lg(1).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(1);
  a.i32c(OFFS.MVFR).lg(2).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(2);
  a.i32c(OFFS.MVURUL).lg(3).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(3);
  a.i32c(OFFS.MVUBDF).lg(4).i32c(18).mul32().lg(7).add32().i32c(4).mul32().add32().load32().ls(4);
  a.lg(5).lg(7).i32c(3).remU32().i32c(1).ne32().xor32().ls(5);
  a.lg(6).i32c(1).add32().ls(6);
  a.br(0);
  a.end().end();
  a.lg(0).eqz32().ifI32().i32c(6).else_()
    .i32c(OFFS.FACEOF).i32c(OFFS.PATH).lg(0).i32c(1).sub32().add32().load8u().add32().load8u()
    .end().ls(8);
  a.gg(G.endpoints).i32c(1).add32().gs(G.endpoints);
  a.gg(G.nodeCap).gg(G.endpointCost).gg(G.nodes).add64().ltU64().if_();
  a.gg(G.nodes).gs(G.nodeCap);
  a.else_().gg(G.nodeCap).gg(G.endpointCost).sub64().gs(G.nodeCap).end();
  a.i32c(OFFS.MERGE).lg(3).i32c(336).mul32().lg(4).add32().i32c(4).mul32().add32().load32().ls(9);
  a.i32c(OFFS.P2E).lg(9).i32c(24).mul32().lg(2).add32().i32c(2).mul32().lg(5).add32().add32().load8u().ls(10);
  a.i32c(OFFS.P2C).lg(1).i32c(24).mul32().lg(2).add32().i32c(2).mul32().lg(5).add32().add32().load8u().ls(11);
  a.lg(11).lg(10).gtU32().if_().lg(11).ls(10).end();
  a.gg(G.collect).eqz32().if_();
  a.lg(0).lg(10).add32().gg(G.bound).geU32().if_().ret().end();
  a.end();
  a.lg(0).lg(9).lg(10).lg(1).lg(2).lg(5).lg(8).call(0);
  a.if_().i32c(1).gs(G.stop).end();
  return a.b;
}
function emitRun() {
  const a = new Asm();
  a.i64c(0).gs(G.nodes); a.i32c(0).gs(G.stop); a.i32c(0).gs(G.endpoints);
  a.lg(10).gs(G.nodeCap);
  a.lg(3).gs(G.urf0); a.lg(4).gs(G.fr0); a.lg(5).gs(G.urul0); a.lg(6).gs(G.ubdf0); a.lg(7).gs(G.parity0);
  a.lg(8).ls(11);
  a.block().loop();
  a.lg(11).lg(9).gtU32().brIf(1);
  a.gg(G.stop).brIf(1);
  a.i32c(0).lg(11).lg(0).lg(1).lg(2).i32c(6).call(1);
  a.lg(11).i32c(1).add32().ls(11);
  a.br(0);
  a.end().end();
  a.gg(G.nodes);
  return a.b;
}
function funcBody(code, localGroups) {
  const locals = [...lebU(localGroups.length)];
  for (const [n, t] of localGroups) locals.push(...lebU(n), t);
  const body = [...locals, ...code, 0x0b];
  return [...lebU(body.length), ...body];
}
export { Asm, lebU, lebS, lebS64, vec, section, nameBytes, funcBody };
export function buildWasmModule(opts = {}) {
  const debug = !!opts.debug;
  const I32 = 0x7f, I64 = 0x7e;
  const types = [
    [0x60, ...lebU(7), I32, I32, I32, I32, I32, I32, I32, ...lebU(1), I32],
    [0x60, ...lebU(6), I32, I32, I32, I32, I32, I32, ...lebU(0)],
    [0x60, ...lebU(1), I32, ...lebU(0)],
    [0x60, ...lebU(11), I32, I32, I32, I32, I32, I32, I32, I32, I32, I32, I64, ...lebU(1), I64],
  ];
  const typeSec = section(1, vec(types));
  const importSec = section(2, vec([
    [...nameBytes('env'), ...nameBytes('endpoint'), 0x00, ...lebU(0)],
  ]));
  const funcSec = section(3, vec([[...lebU(1)], [...lebU(2)], [...lebU(3)]]));
  const memSec = section(5, vec([
    [0x01, ...lebU(MEM_PAGES), ...lebU(MEM_PAGES)],
  ]));
  const global = (valtype, mut, init) => [valtype, mut, ...init, 0x0b];
  const globalSec = section(6, vec([
    global(I64, 0x01, [0x42, ...lebS64(0n)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I64, 0x01, [0x42, ...lebS64(0n)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(99)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I32, 0x01, [0x41, ...lebS(0)]),
    global(I64, 0x01, [0x42, ...lebS64(0n)]),
  ]));
  const exportSec = section(7, vec([
    [...nameBytes('bound'), 0x03, ...lebU(G.bound)],
    [...nameBytes('collect'), 0x03, ...lebU(G.collect)],
    [...nameBytes('endpoints'), 0x03, ...lebU(G.endpoints)],
    [...nameBytes('endpointCost'), 0x03, ...lebU(G.endpointCost)],
    [...nameBytes('memory'), 0x02, ...lebU(0)],
    [...nameBytes('run'), 0x00, ...lebU(3)],
    [...nameBytes('nodes'), 0x03, ...lebU(0)],
    [...nameBytes('budget'), 0x03, ...lebU(2)],
    [...nameBytes('stopped'), 0x03, ...lebU(1)],
    ...(debug ? [
      [...nameBytes('p1'), 0x00, ...lebU(1)],
      [...nameBytes('leaf'), 0x00, ...lebU(2)],
      [...nameBytes('stop'), 0x03, ...lebU(1)],
      [...nameBytes('nodeCap'), 0x03, ...lebU(2)],
    ] : []),
  ]));
  const codeSec = section(10, vec([
    funcBody(emitPhase1(), [[11, I32], [1, I64]]),
    funcBody(emitLeaf(), [[11, I32]]),
    funcBody(emitRun(), [[1, I32]]),
  ]));
  const bytes = new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    ...typeSec, ...importSec, ...funcSec, ...memSec, ...globalSec, ...exportSec, ...codeSec,
  ]);
  return bytes;
}

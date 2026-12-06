import { buildWasmModule, OFFS, MEM_PAGES } from './emitter.mjs';
export async function createWasmSolver(opts = {}) {
  const bytes = buildWasmModule(opts);
  let endpointFn = () => 0;
  const { instance } = await WebAssembly.instantiate(bytes, {
    env: {
      endpoint: (d1, urul, ubdf, urf, fr, parity, last) =>
        endpointFn(d1, urul, ubdf, urf, fr, parity, last),
    },
  });
  const memory = instance.exports.memory;
  return {
    instance,
    memory,
    bytes: bytes.length,
    cursorU8: new Uint8Array(memory.buffer, OFFS.CURSOR, 40),
    pathU8: new Int8Array(memory.buffer, OFFS.PATH, 64),
    setEndpoint(fn) { endpointFn = fn; },
    writeTables(T) {
      new Uint32Array(memory.buffer, OFFS.MASKSF, T.maskSF.length).set(T.maskSF);
      new Uint32Array(memory.buffer, OFFS.MASKST, T.maskST.length).set(T.maskST);
      new Uint32Array(memory.buffer, OFFS.MASKFT, T.maskFT.length).set(T.maskFT);
      new Int32Array(memory.buffer, OFFS.MERGE, 336 * 336).set(T.merge);
      new Uint8Array(memory.buffer, OFFS.P2E, 20160 * 48).set(T.sliceURDF);
      new Uint8Array(memory.buffer, OFFS.P2C, 20160 * 48).set(T.sliceURF);
      new Int32Array(memory.buffer, OFFS.MVFLIP, 2048 * 18).set(T.mvFlip);
      new Int32Array(memory.buffer, OFFS.MVTWIST, 2187 * 18).set(T.mvTwist);
      new Int16Array(memory.buffer, OFFS.SLICETRANS, 495 * 18).set(T.sliceTrans);
      new Int32Array(memory.buffer, OFFS.MVFR, 11880 * 18).set(T.mvFR);
      new Int32Array(memory.buffer, OFFS.MVURF, 20160 * 18).set(T.mvURF);
      new Int32Array(memory.buffer, OFFS.MVURUL, 1320 * 18).set(T.mvURUL);
      new Int32Array(memory.buffer, OFFS.MVUBDF, 1320 * 18).set(T.mvUBDF);
      new Uint8Array(memory.buffer, OFFS.SLICEFLIP, 495 * 2048).set(T.sliceFlip);
      new Uint8Array(memory.buffer, OFFS.SLICETWIST, 495 * 2187).set(T.sliceTwist);
      new Uint8Array(memory.buffer, OFFS.FLIPTWIST, 2048 * 2187).set(T.flipTwist);
    },
    writeStatics(next1, faceOf, inMoves2) {
      const bits = new Uint32Array(memory.buffer, OFFS.NEXTBITS, 7);
      const index = new Uint8Array(memory.buffer, OFFS.NEXTINDEX, 7 * 18);
      for (let last = 0; last < 7; last++) for (let k = 0; k < next1[last].length; k++) {
        bits[last] |= 1 << next1[last][k]; index[last * 18 + next1[last][k]] = k;
      }
      const cnt = new Uint8Array(memory.buffer, OFFS.NEXT1CNT, 7);
      const mov = new Uint8Array(memory.buffer, OFFS.NEXT1MOV, 7 * 18);
      for (let last = 0; last < 7; last++) {
        cnt[last] = next1[last].length;
        for (let k = 0; k < next1[last].length; k++) mov[last * 18 + k] = next1[last][k];
      }
      new Uint8Array(memory.buffer, OFFS.FACEOF, 18).set(faceOf);
      new Uint8Array(memory.buffer, OFFS.INMOVES2, 18).set(inMoves2);
    },
  };
}

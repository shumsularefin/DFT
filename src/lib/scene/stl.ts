// Binary STL for 3D printing (D-165): an 80-byte header, the triangle count as a little-endian uint32, then for
// each triangle its unit normal and three vertices as 12 little-endian float32 and a uint16 attribute (0), 50 bytes
// each. The vertices go counter-clockwise seen from outside (the right-hand rule gives the outward normal). STL has
// no units; slicers read them as millimetres, so Å are scaled by a chosen number of mm per Å.
// @source S-193 (3D Systems, StereoLithography Interface Specification: the binary STL layout and the
// right-hand rule)

/** The size in bytes of a binary STL of n triangles. */
export const stlBytes = (n: number) => 84 + 50 * n;

/**
 * Binary STL of the triangles in `positions` (nine numbers per triangle: three vertices), each coordinate times
 * `scale`. The header is plain ASCII and never starts with "solid", so that no reader takes the file for ASCII STL.
 */
export function writeBinaryStl(positions: ArrayLike<number>, scale = 1, header = ''): ArrayBuffer {
  const n = Math.floor(positions.length / 9);
  const buf = new ArrayBuffer(stlBytes(n));
  const dv = new DataView(buf);
  const text = (/^solid/i.test(header) ? `model ${header}` : header).slice(0, 80);
  for (let i = 0; i < text.length; i++) dv.setUint8(i, text.charCodeAt(i) & 0x7f);
  dv.setUint32(80, n, true);
  let o = 84;
  const put = (x: number) => {
    dv.setFloat32(o, x, true);
    o += 4;
  };
  for (let t = 0; t < n; t++) {
    const p = (k: number) => positions[9 * t + k]! * scale;
    const ax = p(0),
      ay = p(1),
      az = p(2);
    const ux = p(3) - ax,
      uy = p(4) - ay,
      uz = p(5) - az;
    const vx = p(6) - ax,
      vy = p(7) - ay,
      vz = p(8) - az;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    put(len ? nx / len : 0);
    put(len ? ny / len : 0);
    put(len ? nz / len : 0);
    for (let k = 0; k < 9; k++) put(p(k));
    dv.setUint16(o, 0, true);
    o += 2;
  }
  return buf;
}

/** The triangles of a binary STL: count, normals and vertices (three numbers per normal, nine per triangle). */
export function readBinaryStl(buf: ArrayBuffer): {
  n: number;
  normals: Float32Array;
  positions: Float32Array;
} {
  const dv = new DataView(buf);
  if (buf.byteLength < 84) throw new RangeError('Too short for a binary STL.');
  const n = dv.getUint32(80, true);
  if (buf.byteLength !== stlBytes(n))
    throw new RangeError(`A binary STL of ${n} triangles has ${stlBytes(n)} bytes.`);
  const normals = new Float32Array(3 * n);
  const positions = new Float32Array(9 * n);
  for (let t = 0; t < n; t++) {
    const o = 84 + 50 * t;
    for (let k = 0; k < 3; k++) normals[3 * t + k] = dv.getFloat32(o + 4 * k, true);
    for (let k = 0; k < 9; k++) positions[9 * t + k] = dv.getFloat32(o + 12 + 4 * k, true);
  }
  return { n, normals, positions };
}

/** Volume enclosed by a closed, outward-wound triangle mesh (divergence theorem); negative if wound inward. */
export function meshVolume(positions: ArrayLike<number>): number {
  let v = 0;
  for (let t = 0; t + 8 < positions.length; t += 9) {
    const a = [positions[t]!, positions[t + 1]!, positions[t + 2]!];
    const b = [positions[t + 3]!, positions[t + 4]!, positions[t + 5]!];
    const c = [positions[t + 6]!, positions[t + 7]!, positions[t + 8]!];
    v +=
      (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) +
        a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) +
        a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
      6;
  }
  return v;
}

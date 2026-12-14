/**
 * FEAT-16: the type and pixel size of a PNG or JPEG from its first bytes (the PNG header, or the JPEG frame
 * marker), without decoding it. Null when the bytes are neither, or the size isn't in what was read.
 */
export interface ImageSize {
  type: "image/png" | "image/jpeg";
  width: number;
  height: number;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function imageSize(b: Uint8Array): ImageSize | null {
  if (b.length >= 24 && PNG_MAGIC.every((v, i) => b[i] === v)) {
    // IHDR must be the first chunk.
    if (String.fromCharCode(b[12], b[13], b[14], b[15]) !== "IHDR") return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const width = dv.getUint32(16);
    const height = dv.getUint32(20);
    return width > 0 && height > 0 ? { type: "image/png", width, height } : null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) {
        i += 1;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2) return null;
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) {
        const height = (b[i + 5] << 8) | b[i + 6];
        const width = (b[i + 7] << 8) | b[i + 8];
        return width > 0 && height > 0 ? { type: "image/jpeg", width, height } : null;
      }
      if (marker === 0xda || marker === 0xd9) return null;
      i += 2 + len;
    }
  }
  return null;
}

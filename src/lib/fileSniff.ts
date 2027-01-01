/** FEAT-31: whether a file's first bytes are of the kind its name says. Pure. */
const at = (b: Uint8Array, i: number, want: readonly number[]) => want.every((v, k) => b[i + k] === v);
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/** Enough of the file to tell. */
export const SNIFF_BYTES = 4096;

export function looksLike(mime: string, head: Uint8Array): boolean {
  switch (mime) {
    case "image/jpeg":
      return at(head, 0, [0xff, 0xd8, 0xff]);
    case "image/png":
      return at(head, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif":
      return at(head, 0, text("GIF8"));
    case "image/webp":
      return at(head, 0, text("RIFF")) && at(head, 8, text("WEBP"));
    case "application/pdf": {
      // Some writers put a few bytes before it.
      const sign = text("%PDF-");
      for (let i = 0; i <= Math.min(head.length - sign.length, 1024); i++) if (at(head, i, sign)) return true;
      return false;
    }
    case "text/plain":
    case "text/csv":
      return at(head, 0, [0xff, 0xfe]) || at(head, 0, [0xfe, 0xff]) || !head.subarray(0, SNIFF_BYTES).includes(0);
    case "application/msword":
    case "application/vnd.ms-excel":
    case "application/vnd.ms-powerpoint":
      return at(head, 0, OLE);
    default:
      return mime.startsWith("application/vnd.openxmlformats-officedocument.") && at(head, 0, ZIP);
  }
}

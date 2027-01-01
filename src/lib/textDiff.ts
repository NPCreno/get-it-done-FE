/** FEAT-30 Compare: the words of two texts, each marked when the other text doesn't have it there. */
export interface DiffPart {
  text: string;
  changed: boolean;
}
/** Above this many words on both sides the middle is marked as changed as a whole. */
const MAX_CELLS = 4_000_000;

const words = (s: string) => s.match(/\n|[^\S\n]+|[^\s]+/g) ?? [];

function push(out: DiffPart[], text: string, changed: boolean): void {
  const last = out[out.length - 1];
  if (last && last.changed === changed) last.text += text;
  else out.push({ text, changed });
}

export function diffWords(a: string, b: string): [DiffPart[], DiffPart[]] {
  const x = words(a);
  const y = words(b);
  let from = 0;
  while (from < x.length && from < y.length && x[from] === y[from]) from++;
  let tail = 0;
  while (tail < x.length - from && tail < y.length - from && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
  const n = x.length - from - tail;
  const m = y.length - from - tail;
  const left: DiffPart[] = [];
  const right: DiffPart[] = [];
  const both = (t: string) => {
    push(left, t, false);
    push(right, t, false);
  };
  for (let i = 0; i < from; i++) both(x[i]);
  let i = 0;
  let j = 0;
  if (n * m <= MAX_CELLS) {
    // lcs[i][j]: the longest run of words in common from i and j on.
    const w = m + 1;
    const lcs = new Uint16Array((n + 1) * w);
    for (let p = n - 1; p >= 0; p--)
      for (let q = m - 1; q >= 0; q--)
        lcs[p * w + q] = x[from + p] === y[from + q] ? lcs[(p + 1) * w + q + 1] + 1 : Math.max(lcs[(p + 1) * w + q], lcs[p * w + q + 1]);
    while (i < n && j < m) {
      if (x[from + i] === y[from + j]) {
        both(x[from + i]);
        i++;
        j++;
      } else if (lcs[(i + 1) * w + j] >= lcs[i * w + j + 1]) push(left, x[from + i++], true);
      else push(right, y[from + j++], true);
    }
  }
  while (i < n) push(left, x[from + i++], true);
  while (j < m) push(right, y[from + j++], true);
  for (let k = x.length - tail; k < x.length; k++) both(x[k]);
  return [left, right];
}

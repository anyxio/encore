// Sequence diff on words (longest common subsequence) for the practice modes:
// dictation compares what the user typed with the sentence, the collocation
// mode compares a correct phrase with its ✗ counter-example. Pure, generic.

export interface DiffOp<T> {
  /** same = matched pair; sub = wrong word; del = expected but missing; ins = extra. */
  type: "same" | "sub" | "del" | "ins";
  a?: T;
  b?: T;
}

/** LCS diff: non-matching stretches come out as one run of sub / del / ins ops. */
export function diffSeq<T>(a: readonly T[], b: readonly T[], eq: (x: T, y: T) => boolean): DiffOp<T>[] {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const lp = new Uint16Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lp[i * w + j] = eq(a[i], b[j]) ? lp[(i + 1) * w + j + 1] + 1 : Math.max(lp[(i + 1) * w + j], lp[i * w + j + 1]);
    }
  }
  const ops: DiffOp<T>[] = [];
  let runA: T[] = [];
  let runB: T[] = [];
  const flush = () => {
    const k = Math.min(runA.length, runB.length);
    for (let x = 0; x < k; x++) ops.push({ type: "sub", a: runA[x], b: runB[x] });
    for (let x = k; x < runA.length; x++) ops.push({ type: "del", a: runA[x] });
    for (let x = k; x < runB.length; x++) ops.push({ type: "ins", b: runB[x] });
    runA = [];
    runB = [];
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (eq(a[i], b[j])) {
      flush();
      ops.push({ type: "same", a: a[i], b: b[j] });
      i++;
      j++;
    } else if (lp[(i + 1) * w + j] >= lp[i * w + j + 1]) runA.push(a[i++]);
    else runB.push(b[j++]);
  }
  while (i < n) runA.push(a[i++]);
  while (j < m) runB.push(b[j++]);
  flush();
  return ops;
}

/** Maximal stretches between matched pairs: each is the raw material of one "hunk". */
export function diffRuns<T>(ops: readonly DiffOp<T>[]): DiffOp<T>[][] {
  const runs: DiffOp<T>[][] = [];
  let cur: DiffOp<T>[] = [];
  for (const op of ops) {
    if (op.type === "same") {
      if (cur.length) runs.push(cur);
      cur = [];
    } else cur.push(op);
  }
  if (cur.length) runs.push(cur);
  return runs;
}

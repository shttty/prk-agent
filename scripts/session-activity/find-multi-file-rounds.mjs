/** Sibling branches may extend the same write prefix; never combine their writes. */
export function findMultiFileRounds(heads, scope) {
  const rounds = [];
  for (const head of heads) {
    const paths = new Set();
    const writes = [];
    for (let write = head; write; write = write.previous) {
      paths.add(write.path);
      writes.push(write.loc);
    }
    if (paths.size > 1) rounds.push({ ...scope, turn: head.turn ?? null, fileCount: paths.size, writes: writes.reverse() });
  }
  return rounds;
}

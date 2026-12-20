// Small pure helper for the run history, so it can be tested with Node.

// The hands change to store with a run: the number from compare(), or null
// when there was nothing to compare with.
export function fromBaseline(change) {
  if (!change || change.hands === null || change.hands === undefined) return null;
  return Number.isFinite(change.hands) ? change.hands : null;
}

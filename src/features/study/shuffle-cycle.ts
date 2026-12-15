export type ShuffleCycleState = {
  signature: string;
  remaining: string[];
  lastOrder: string[];
};

export function emptyShuffleCycle(): ShuffleCycleState {
  return { signature: "", remaining: [], lastOrder: [] };
}

function sameOrder(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function shuffledCycleOrder(keys: readonly string[], previousOrder: readonly string[] = [], avoidFirst?: string, random: () => number = Math.random) {
  const order = [...keys];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }

  if (order.length > 1 && sameOrder(order, previousOrder)) {
    [order[0], order[1]] = [order[1], order[0]];
  }

  if (avoidFirst && order.length > 1 && order[0] === avoidFirst) {
    const replacement = order.findIndex((key, index) => index > 0 && key !== avoidFirst);
    if (replacement > 0) [order[0], order[replacement]] = [order[replacement], order[0]];
  }

  return order;
}

/**
 * Preserve coverage within an active pass when the selected pool changes.
 * Keep previously visited cards visited, discard removed cards, and insert
 * newly eligible cards in random order among the remaining cards.
 */
export function reconcileShuffleCycle(
  keys: readonly string[],
  state: ShuffleCycleState,
  currentKey: string,
  random: () => number = Math.random,
): ShuffleCycleState {
  const uniqueKeys = [...new Set(keys)];
  if (!uniqueKeys.length) return emptyShuffleCycle();
  const signature = [...uniqueKeys].sort().join("|");
  const keySet = new Set(uniqueKeys);
  const oldRemaining = new Set(state.remaining);
  if (signature === state.signature && !oldRemaining.has(currentKey)) return state;
  const visited = state.lastOrder.filter(key => keySet.has(key) && !oldRemaining.has(key));
  if (keySet.has(currentKey) && !visited.includes(currentKey)) visited.push(currentKey);
  const visitedSet = new Set(visited);
  const remaining = shuffledCycleOrder(uniqueKeys.filter(key => !visitedSet.has(key)), [], undefined, random);
  return { signature, remaining, lastOrder: [...visited, ...remaining] };
}

export function nextShuffleKey(
  keys: readonly string[],
  state: ShuffleCycleState,
  options: { avoidKey?: string; random?: () => number } = {},
): { key: string | null; state: ShuffleCycleState } {
  const uniqueKeys = [...new Set(keys)];
  if (!uniqueKeys.length) return { key: null, state: emptyShuffleCycle() };

  const signature = [...uniqueKeys].sort().join("|");
  const keySet = new Set(uniqueKeys);
  const active = state.signature && state.signature !== signature
    ? reconcileShuffleCycle(uniqueKeys, state, options.avoidKey ?? "", options.random ?? Math.random)
    : state;
  let remaining = active.signature === signature ? active.remaining.filter((key) => keySet.has(key)) : [];
  let lastOrder = active.signature === signature ? active.lastOrder.filter((key) => keySet.has(key)) : [];

  if (!remaining.length) {
    const order = shuffledCycleOrder(uniqueKeys, lastOrder, options.avoidKey, options.random ?? Math.random);
    lastOrder = order;
    remaining = [...order];
  }

  if (options.avoidKey && remaining.length > 1 && remaining[0] === options.avoidKey) {
    const replacement = remaining.findIndex((key) => key !== options.avoidKey);
    if (replacement > 0) [remaining[0], remaining[replacement]] = [remaining[replacement], remaining[0]];
  }

  const key = remaining.shift() ?? null;
  return { key, state: { signature, remaining, lastOrder } };
}

const windowMs = 30_000;

export function validCompletion(value, collectedAt) {
  return value != null && typeof value.id === 'string' && /^[a-f0-9]{16}$/.test(value.id) &&
    Number.isSafeInteger(value.at) && value.at <= collectedAt &&
    collectedAt - value.at <= windowMs;
}

export function createCompletionTracker() {
  const latestByAgent = new Map();
  let baseline = null;

  function observe(agents, collectedAt) {
    const isFirstSnapshot = baseline == null;
    if (isFirstSnapshot) baseline = collectedAt;
    const completed = [];
    for (const agent of agents) {
      const receipt = agent.completion;
      if (!validCompletion(receipt, collectedAt)) continue;
      const previous = latestByAgent.get(agent.identity);
      if (previous && (previous.id === receipt.id || previous.at > receipt.at ||
          (previous.at === receipt.at && previous.id >= receipt.id))) continue;
      latestByAgent.set(agent.identity, receipt);
      if (!isFirstSnapshot && receipt.at > baseline) completed.push(agent);
    }
    return completed;
  }

  function reset() {
    baseline = null;
    latestByAgent.clear();
  }

  return {observe, reset};
}

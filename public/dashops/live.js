import {AGENTS} from './config.js';
import {validCompletion} from './completions.js';

const knownSeats = new Map(AGENTS.map(agent => [agent.name, agent]));
const states = new Set(['work', 'review', 'approval', 'idle']);
const fallbackColor = '#b49bff';
const pollMs = 2000;
const team = 'CREA-SP';
export const unknownProject = 'Projeto não identificado';
const unavailable = 'OpenBot indisponível';

function validSnapshot(data) {
  return data?.source === 'openbot' && data.status === 'available' &&
    Number.isFinite(data.collectedAt) && Array.isArray(data.agents) &&
    data.agents.length <= 200 && new Set(data.agents.map(agent => agent?.id)).size === data.agents.length &&
    data.agents.every(agent => agent && typeof agent.id === 'string' &&
      ['name', 'role', 'project', 'task'].every(key => typeof agent[key] === 'string') &&
      [agent.subject, agent.workProject].every(label => label == null || typeof label === 'string') &&
      (agent.completion == null || validCompletion(agent.completion, data.collectedAt)) &&
      (agent.needsApproval === undefined || typeof agent.needsApproval === 'boolean') &&
      states.has(agent.status) && (agent.lastActivityAt === null || Number.isFinite(agent.lastActivityAt)));
}

// The HTTP date comes from the same server that validates snapshot freshness.
export function createFeedClock() {
  let serverTime;
  let receivedAt;
  return {
    observe(dateHeader) {
      const time = dateHeader ? Date.parse(dateHeader) : NaN;
      if (!Number.isFinite(time)) return;
      serverTime = time;
      receivedAt = performance.now();
    },
    now() {
      return serverTime === undefined ? Date.now() : serverTime + performance.now() - receivedAt;
    },
  };
}

export function connectOpenBot({onSnapshot, onUnavailable, clock}) {
  async function refresh() {
    const controller = new AbortController();
    const deadline = window.setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch('/api/ops/dashops', {cache:'no-store', signal:controller.signal});
      clock.observe(response.headers.get('Date'));
      if (!response.ok) throw new Error('OpenBot status unavailable');
      const data = await response.json();
      if (!validSnapshot(data)) throw new Error('Invalid OpenBot status');
      onSnapshot(data);
    } catch {
      onUnavailable(unavailable);
    } finally {
      window.clearTimeout(deadline);
      window.setTimeout(refresh, pollMs);
    }
  }
  void refresh();
}

function bySeatHasIdentity(seatMap,identity){
  return Array.from(seatMap.values()).some(agent=>agent.id===identity);
}

export function updateOffice(state, snapshot) {
  const bySeat = new Map();
  const extra = [];
  for (const agent of snapshot.agents) {
    if (agent.project !== team) continue;
    const seat = knownSeats.get(agent.name);
    if (seat && !bySeat.has(seat.id)) bySeat.set(seat.id, agent);
    else extra.push(agent);
  }
  const overflow = state.agents.filter(agent=>agent.isOverflow);
  for (const seat of overflow) {
    const retained=extra.find(agent=>agent.id===seat.identity);
    if(retained)bySeat.set(seat.id,retained);
  }
  for(const seat of overflow){
    if(bySeat.has(seat.id))continue;
    const available=extra.find(agent=>!bySeatHasIdentity(bySeat,agent.id));
    if(available)bySeat.set(seat.id,available);
  }
  for (const sceneAgent of state.agents) {
    const observed = bySeat.get(sceneAgent.id);
    Object.assign(sceneAgent, observed ? {
      status:observed.status, task:observed.task, name:observed.name,
      role:observed.role, project:observed.project, lastActivityAt:observed.lastActivityAt,
      identity:observed.id, observed:true, subject:observed.subject, workProject:observed.workProject,
      needsApproval:observed.needsApproval===true, handoff:observed.handoff, collaboration:observed.collaboration,
      completion:observed.completion,
    } : {status:'idle', task:'', observed:false});
  }
  return [
    ...state.agents.filter(agent => agent.observed),
    ...extra.filter(agent=>!bySeatHasIdentity(bySeat,agent.id)).map(agent => ({...agent, identity:agent.id, color:fallbackColor, activity:'desk'})),
  ];
}

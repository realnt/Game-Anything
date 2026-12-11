const choice = {
  'trial-evidence': 'cap-trial',
  'project-evidence': 'project-log',
  'project-reasoning': 'no-rebuild',
  'storage-rule': 'classroom-notice'
};

export function reset() {}

export function act({observation, legal}) {
  const ids = new Set(legal.map(a => a.id));
  for (const id of ['advance','retry','check','press']) if (ids.has(id)) return id;
  const target = 'choose-' + choice[observation.phase];
  return ids.has(target) ? target : legal[0]?.id;
}

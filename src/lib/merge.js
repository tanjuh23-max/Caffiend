// Combines this device with the backup. Newest edit wins, and a deletion on any device stays deleted.
export function mergeData(local, remote) {
  const { _deleted = [], ...remoteSettings } = remote?.settings ?? {};
  const deleted = [...new Set([...(local.deleted ?? []), ..._deleted])];
  const gone = new Set(deleted);
  const byId = new Map();
  for (const e of [...(remote?.entries ?? []), ...(local.entries ?? [])]) {
    if (!e?.id || gone.has(e.id) || Number.isNaN(Date.parse(e.timestamp))) continue;
    const seen = byId.get(e.id);
    if (!seen || (e.updated ?? 0) >= (seen.updated ?? 0)) byId.set(e.id, e);
  }
  const useRemote = (remoteSettings.updated ?? 0) > (local.settings?.updated ?? 0) || (!local.settings?.updated && Object.keys(remoteSettings).length > 0);
  return {
    entries: [...byId.values()].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    deleted,
    settings: useRemote ? { ...local.settings, ...remoteSettings } : local.settings,
  };
}

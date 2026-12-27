// Onde as salas ficam guardadas. Mesma interface para a nuvem e para testes.

export function blobStore(getStore) {
  // Consistência forte: quem reconecta sempre lê a última jogada.
  const open = () => getStore({ name: "salas", consistency: "strong" });
  const written = (r) => (r.modified ? { etag: r.etag } : null);
  return {
    async get(code) {
      const found = await open().getWithMetadata(code, { type: "json" });
      return found && { data: found.data, etag: found.etag };
    },
    create: async (code, room) => written(await open().setJSON(code, room, { onlyIfNew: true })),
    replace: async (code, room, etag) => written(await open().setJSON(code, room, { onlyIfMatch: etag })),
    async removeOlderThan(limit, inUse) {
      const store = open();
      const { blobs } = await store.list();
      for (const { key } of blobs) {
        const room = await store.get(key, { type: "json" });
        if (room && room.updatedAt < limit && !inUse(key)) await store.delete(key);
      }
    },
  };
}

export function memoryStore() {
  const map = new Map();
  let version = 0;
  const put = (code, room) => {
    const etag = `v${++version}`;
    map.set(code, { json: JSON.stringify(room), etag });
    return { etag };
  };
  return {
    async get(code) {
      const found = map.get(code);
      return found ? { data: JSON.parse(found.json), etag: found.etag } : null;
    },
    create: async (code, room) => (map.has(code) ? null : put(code, room)),
    replace: async (code, room, etag) => (map.get(code)?.etag === etag ? put(code, room) : null),
    async removeOlderThan(limit, inUse) {
      for (const [code, { json }] of map) if (JSON.parse(json).updatedAt < limit && !inUse(code)) map.delete(code);
    },
  };
}

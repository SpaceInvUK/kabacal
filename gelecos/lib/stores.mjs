// Onde ficam as salas e os perfis. Mesma interface para a nuvem e para testes.

export function blobStore(getStore) {
  // Consistência forte: quem reconecta sempre lê a última jogada.
  const table = (name) => {
    const open = () => getStore({ name, consistency: "strong" });
    const written = (r) => (r.modified ? { etag: r.etag } : null);
    return {
      open,
      async get(key) {
        const found = await open().getWithMetadata(key, { type: "json" });
        return found && { data: found.data, etag: found.etag };
      },
      create: async (key, data) => written(await open().setJSON(key, data, { onlyIfNew: true })),
      replace: async (key, data, etag) => written(await open().setJSON(key, data, { onlyIfMatch: etag })),
    };
  };
  const rooms = table("salas");
  return {
    ...rooms,
    profiles: table("perfis"),
    async removeOlderThan(limit, inUse) {
      const store = rooms.open();
      const { blobs } = await store.list();
      for (const { key } of blobs) {
        const room = await store.get(key, { type: "json" });
        if (room && room.updatedAt < limit && !inUse(key)) await store.delete(key);
      }
    },
  };
}

export function memoryStore() {
  const table = () => {
    const map = new Map();
    let version = 0;
    const put = (key, data) => {
      const etag = `v${++version}`;
      map.set(key, { json: JSON.stringify(data), etag });
      return { etag };
    };
    return {
      map,
      async get(key) {
        const found = map.get(key);
        return found ? { data: JSON.parse(found.json), etag: found.etag } : null;
      },
      create: async (key, data) => (map.has(key) ? null : put(key, data)),
      replace: async (key, data, etag) => (map.get(key)?.etag === etag ? put(key, data) : null),
    };
  };
  const rooms = table();
  return {
    ...rooms,
    profiles: table(),
    async removeOlderThan(limit, inUse) {
      for (const [key, { json }] of rooms.map) if (JSON.parse(json).updatedAt < limit && !inUse(key)) rooms.map.delete(key);
    },
  };
}

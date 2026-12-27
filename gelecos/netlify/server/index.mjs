// Ponto de entrada do Netlify Server (WebSocket + estado das salas).
import { getStore } from "@netlify/blobs";
import { onShutdown } from "@netlify/server";
import { createGameServer } from "../../lib/http.mjs";
import { Rooms } from "../../lib/rooms.mjs";
import { blobStore } from "../../lib/stores.mjs";

const rooms = new Rooms(blobStore(getStore));
onShutdown(() => rooms.shutdown());

createGameServer(rooms).listen(process.env.PORT);

export const config = { path: ["/ws", "/api/*"] };

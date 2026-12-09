export { Room } from "./room.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/([A-Z0-9_-]{1,12})$/i);
    if (!match) return new Response("POOL CHAMPIONS multiplayer server is running.", { headers: { "content-type": "text/plain" } });
    const roomId = env.ROOM.idFromName(match[1].toUpperCase());
    return env.ROOM.get(roomId).fetch(request);
  }
};
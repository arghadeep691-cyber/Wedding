const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const rooms = new Map();
const MAX_GUESTS = 10;

function roomFor(id) {
  if (!rooms.has(id)) rooms.set(id, {
    players: new Map(), chairs: new Map(),
    event: { brideReady: false, groomReady: false, walkStart: 0, walkDone: false,
      brideCeremonyYes: false, groomCeremonyYes: false, ceremonyStarted: false }
  });
  return rooms.get(id);
}
function snapshot(room) {
  return { type: 'state', players: [...room.players.values()], chairs: [...room.chairs.entries()], event: room.event };
}
function send(ws, data) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }
function broadcast(room, data) { const msg = JSON.stringify(data); for (const p of room.players.values()) if (p.ws.readyState === WebSocket.OPEN) p.ws.send(msg); }
function publicPlayer(p) { const { ws, ...safe } = p; return safe; }
function publish(room) { broadcast(room, { type: 'state', players: [...room.players.values()].map(publicPlayer), chairs: [...room.chairs.entries()], event: room.event }); }
function cleanRoom(room) { if (!room.players.size) { for (const [id, value] of rooms) if (value === room) rooms.delete(id); } }

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const full = path.resolve(ROOT, file);
  if (!full.startsWith(ROOT + path.sep) && full !== path.join(ROOT, 'index.html')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(full);
    const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css' : 'text/plain; charset=utf-8';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data);
  });
});
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

wss.on('connection', ws => {
  let room = null, player = null;
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === 'join') {
      if (player) return;
      const roomId = String(msg.room || 'liya-deep-wedding').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'liya-deep-wedding';
      const role = ['guest', 'bride', 'groom'].includes(msg.role) ? msg.role : 'guest';
      room = roomFor(roomId);
      const guests = [...room.players.values()].filter(p => p.role === 'guest').length;
      if (role === 'guest' && guests >= MAX_GUESTS) return send(ws, { type: 'error', message: 'This wedding hall is full (maximum 10 guests).' });
      if (role !== 'guest' && [...room.players.values()].some(p => p.role === role)) return send(ws, { type: 'error', message: `The ${role} role is already occupied.` });
      player = { id: Math.random().toString(36).slice(2) + Date.now().toString(36), name: String(msg.name || 'Guest').slice(0,18), role,
        x: role === 'bride' ? -0.55 : role === 'groom' ? 0.55 : 4.2,
        z: role === 'bride' ? 10.8 : role === 'groom' ? 11.7 : 7, yaw: 0, seated: false, seat: null, ws };
      room.players.set(player.id, player);
      send(ws, { type: 'joined', id: player.id, role, room: roomId }); publish(room); return;
    }
    if (!player || !room) return;
    if (msg.type === 'move') {
      if (player.role !== 'guest' || room.event.walkStart) return;
      player.x = clamp(Number(msg.x), -14, 14); player.z = clamp(Number(msg.z), -14, 12); player.yaw = clamp(Number(msg.yaw), -100, 100);
      player.seated = !!msg.seated; player.seat = Number.isInteger(msg.seat) ? msg.seat : null;
      publish(room); return;
    }
    if (msg.type === 'sit') {
      if (player.role !== 'guest') return;
      const seat = Number(msg.seat);
      if (!Number.isInteger(seat) || seat < 0 || seat >= 24) return;
      if (room.chairs.has(seat) && room.chairs.get(seat) !== player.id) return send(ws, { type: 'error', message: 'That chair is already taken.' });
      for (const [s, id] of room.chairs) if (id === player.id) room.chairs.delete(s);
      room.chairs.set(seat, player.id); player.seat = seat; player.seated = true;
      const side = seat % 2 === 0 ? -1 : 1, row = Math.floor(seat / 6), col = Math.floor((seat % 6) / 2);
      player.x = side * (3.1 + col * 1.65); player.z = 7 - row * 4.4 + .15; publish(room); return;
    }
    if (msg.type === 'stand') {
      for (const [s, id] of room.chairs) if (id === player.id) room.chairs.delete(s);
      player.seat = null; player.seated = false; player.z += .8; publish(room); return;
    }
    if (msg.type === 'cheer') { broadcast(room, { type: 'cheer', name: player.name }); return; }
    if (msg.type === 'readyWalk' && player.role !== 'guest') {
      room.event[player.role + 'Ready'] = true;
      if (room.event.brideReady && room.event.groomReady && !room.event.walkStart) room.event.walkStart = Date.now() + 1800;
      publish(room); return;
    }
    if (msg.type === 'ceremonyVote' && player.role !== 'guest' && room.event.walkDone && !room.event.ceremonyStarted) {
      const key = player.role === 'bride' ? 'brideCeremonyYes' : 'groomCeremonyYes';
      if (msg.yes === false) { room.event.brideCeremonyYes = false; room.event.groomCeremonyYes = false; }
      else room.event[key] = true;
      if (room.event.brideCeremonyYes && room.event.groomCeremonyYes) room.event.ceremonyStarted = true;
      publish(room); return;
    }
  });
  ws.on('close', () => {
    if (!player || !room) return;
    room.players.delete(player.id);
    for (const [s, id] of room.chairs) if (id === player.id) room.chairs.delete(s);
    if (player.role === 'bride') { room.event.brideReady = false; room.event.brideCeremonyYes = false; }
    if (player.role === 'groom') { room.event.groomReady = false; room.event.groomCeremonyYes = false; }
    publish(room); cleanRoom(room);
  });
});
function clamp(n, min, max) { return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : 0; }
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.event.walkStart && !room.event.walkDone && Date.now() >= room.event.walkStart + 12500) { room.event.walkDone = true; publish(room); }
  }
}, 250);
server.listen(PORT, '0.0.0.0', () => console.log(`Liya & Deep wedding server listening on ${PORT}`));

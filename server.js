const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const { PeerServer } = require('peer');

const PORT = process.env.PORT || 9000;

const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    const filePath = path.join(__dirname, 'index.html');
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Ошибка загрузки index.html');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end();
  }
});

// PeerJS на том же сервере
const peerServer = PeerServer({
  server: server,
  path: '/myapp',
  allow_discovery: true,
});

// WebSocket для списка пользователей
const wss = new WebSocket.Server({ server });
let clients = new Map();
let nextId = 1;

wss.on('connection', (ws) => {
  const id = nextId++;
  clients.set(id, { ws, name: null, peerId: null });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type === 'register' && msg.name && msg.peerId) {
        clients.get(id).name = msg.name;
        clients.get(id).peerId = msg.peerId;
        broadcastList();
      }
    } catch(e) {}
  });

  ws.on('close', () => {
    clients.delete(id);
    broadcastList();
  });

  ws.send(JSON.stringify({ type: 'list', users: getUsersArray() }));
});

function getUsersArray() {
  const arr = [];
  clients.forEach((client) => {
    if (client.peerId) arr.push({ name: client.name, peerId: client.peerId });
  });
  return arr;
}

function broadcastList() {
  const data = JSON.stringify({ type: 'list', users: getUsersArray() });
  clients.forEach((client) => {
    if (client.ws.readyState === WebSocket.OPEN) client.ws.send(data);
  });
}

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
});
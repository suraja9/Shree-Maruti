import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import os from 'os';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json());

// In-memory starter items so GET/POST/DELETE can be tested immediately
let nextId = 3;
const items = [
  { id: 1, title: 'Default Server Connected', createdAt: new Date().toISOString() },
  { id: 2, title: 'Ready for Expo Go & APK build', createdAt: new Date().toISOString() },
];

function getLanAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    message: 'Default Node.js backend is running',
    endpoints: ['/api/health', '/api/items'],
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'default-node-backend',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/items', (_req, res) => {
  res.json({ ok: true, items });
});

app.post('/api/items', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    return res.status(400).json({ ok: false, error: 'Title is required' });
  }

  const item = {
    id: nextId++,
    title,
    createdAt: new Date().toISOString(),
  };
  items.unshift(item);
  return res.status(201).json({ ok: true, item });
});

app.delete('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ ok: false, error: 'Item not found' });
  }

  const [removed] = items.splice(index, 1);
  return res.json({ ok: true, removed });
});

app.listen(PORT, HOST, () => {
  const lanIps = getLanAddresses();
  console.log(`Server listening on http://localhost:${PORT}`);
  for (const ip of lanIps) {
    console.log(`LAN URL (for Expo Go on phone): http://${ip}:${PORT}`);
  }
});

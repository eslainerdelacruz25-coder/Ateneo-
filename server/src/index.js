import { createApp } from './app.js';
import { createDatabase } from './db/database.js';
import { seedIfEmpty } from './db/seed.js';

const PORT = Number(process.env.PORT) || 3001;

const db = createDatabase();
seedIfEmpty(db);

const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(`API de Gestión de Biblioteca escuchando en http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

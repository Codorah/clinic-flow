// Serveur local : API Express + Vite (dev) ou fichiers statiques (prod hors Vercel).
// Sur Vercel, ce fichier n'est pas utilisé : l'API tourne via api/index.ts.
import 'dotenv/config';
import path from 'path';
import express from 'express';
import app from './server/app.js';

async function start() {
  const PORT = Number(process.env.PORT || 3001);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`ClinicFlow → http://localhost:${PORT}`));
}

start();

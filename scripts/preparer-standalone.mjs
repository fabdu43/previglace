// Copie les fichiers statiques à côté du serveur autonome (.next/standalone), pour le lancer tel quel sur le serveur.
import { cpSync, existsSync } from 'node:fs';

if (existsSync('.next/standalone')) {
  cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
  if (existsSync('public')) cpSync('public', '.next/standalone/public', { recursive: true });
  console.log('Serveur autonome prêt : node .next/standalone/server.js');
}

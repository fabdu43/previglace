#!/usr/bin/env bash
# Fabrique dist/previglace-o2switch.zip : le site déjà compilé, prêt à décompresser
# dans le dossier personnel o2switch (pas de npm install ni de build sur le serveur).
#
# Contenu du zip (dossier previglace/) :
#   serveur/        le serveur Next.js autonome (fichier de démarrage : serveur/server.js)
#   db/             schema.sql et migrations, à importer dans phpMyAdmin
#   package.json    minimal, sans dépendances (cPanel aime en voir un)
# Le serveur est dans un sous-dossier car « Setup Node.js App » refuse un vrai dossier
# node_modules à la racine de l'application.
set -euo pipefail
cd "$(dirname "$0")/.."
DEPLOYMENT_ID="v$(git rev-parse --short HEAD)" npm run build
rm -rf dist && mkdir -p dist/previglace
cp -r .next/standalone dist/previglace/serveur
cp -r db dist/previglace/db
cat > dist/previglace/package.json <<'JSON'
{ "name": "previglace", "private": true, "main": "serveur/server.js", "scripts": { "start": "node serveur/server.js" } }
JSON
(cd dist && zip -qr previglace-o2switch.zip previglace)
echo "Paquet prêt : dist/previglace-o2switch.zip ($(du -h dist/previglace-o2switch.zip | cut -f1))"

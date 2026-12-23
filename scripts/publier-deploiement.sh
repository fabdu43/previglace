#!/usr/bin/env bash
# Pousse le site compilé (contenu de dist/previglace, fabriqué par `npm run paquet`) sur la branche
# « deploiement » du dépôt. o2switch (cPanel > Git Version Control) clone cette branche dans ~/previglace :
# mise à jour = « Update from Remote » puis Restart dans Setup Node.js App.
# Option --sans-build : publier le dist/ existant sans recompiler.
set -euo pipefail
cd "$(dirname "$0")/.."
[ "${1:-}" = "--sans-build" ] || bash scripts/paquet-o2switch.sh
[ -f dist/previglace/serveur/server.js ] || { echo "dist/previglace manquant : lancer npm run paquet"; exit 1; }
if find dist/previglace -name '.env*' | grep -q .; then echo "Fichier .env trouvé dans le paquet : arrêt."; exit 1; fi

DEPOT=$(git remote get-url origin)
SOURCE=$(git rev-parse --short HEAD)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
git clone -q --depth 1 --branch deploiement "$DEPOT" "$TMP/d" 2>/dev/null || { git init -q "$TMP/d"; git -C "$TMP/d" checkout -q -b deploiement; git -C "$TMP/d" remote add origin "$DEPOT"; }
find "$TMP/d" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -a dist/previglace/. "$TMP/d/"
# Rien n'est ignoré sur cette branche : le serveur a besoin de .next et de node_modules.
printf '# Branche de déploiement : site compilé depuis main (%s). Ne pas modifier à la main.\n' "$SOURCE" > "$TMP/d/LISEZMOI-DEPLOIEMENT.txt"
cd "$TMP/d"
git add -A -f
git -c user.name="$(git -C "$OLDPWD" config user.name || echo PréviGlace)" -c user.email="$(git -C "$OLDPWD" config user.email || echo noreply@previglace.fr)" \
  commit -q -m "Site compilé depuis main $SOURCE" || { echo "Rien de nouveau à publier."; exit 0; }
git push -q origin deploiement
echo "Branche deploiement à jour (site compilé depuis $SOURCE)."

#!/bin/zsh -li
# Double-click to open Comics Reader. Builds it first when needed.
cd "${0:A:h}" || exit 1

if ! command -v node >/dev/null; then
  echo "Comics Reader needs Node.js. Install it from https://nodejs.org, then try again."
  exit 1
fi

if [[ ! -d node_modules ]]; then
  npm install || exit 1
fi

if [[ ! -f dist/index.html || -n "$(find src public scripts index.html vite.config.js package.json -newer dist/index.html -print -quit)" ]]; then
  npm run build || exit 1
fi

exec node scripts/serve.mjs --open

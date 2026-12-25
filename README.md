name: deploy
on: [push, workflow_dispatch]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: unzip -q WORLD-DOMINION-PHASE09*.zip -d tmp && mv "$(dirname "$(find tmp -name package.json | head -1)")" app
      - run: npm ci
        working-directory: app
      - run: node scripts/fetch-demographics.mjs
        working-directory: app
        continue-on-error: true
      - run: npm test && npm run typecheck && npx vite build --base=./
        working-directory: app
      - uses: actions/upload-pages-artifact@v3
        with:
          path: app/dist
      - uses: actions/deploy-pages@v4

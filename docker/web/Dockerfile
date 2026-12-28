# syntax=docker/dockerfile:1

# Cursive's browser build (pnpm build:web), served at the root of cursive.<domain> by Caddy.
# CI pushes this image to ghcr.io; the services' Compose stack runs it behind
# its own Caddy, on the app's own host. Build from the repository root:
#   docker build -f apps/cursive/docker/web/Dockerfile .

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
# Node 25 and later ship without Corepack: install the pnpm that package.json names.
RUN --mount=type=bind,source=package.json,target=/tmp/package.json \
  npm install --global "$(node -p "require('/tmp/package.json').packageManager")" \
  && rm -rf /root/.npm
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
# Every workspace package Cursive depends on, dev tools included, needs its manifest here.
COPY packages/tsconfig packages/tsconfig
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/editor/package.json packages/editor/
COPY packages/diagrams/package.json packages/diagrams/
COPY packages/small-app/package.json packages/small-app/
COPY packages/automata/package.json packages/automata/
COPY packages/automata-editor/package.json packages/automata-editor/
COPY packages/logic/package.json packages/logic/
COPY packages/logic-editor/package.json packages/logic-editor/
COPY packages/formula/package.json packages/formula/
COPY packages/formula-sheet/package.json packages/formula-sheet/
COPY packages/plots/package.json packages/plots/
COPY packages/chart/package.json packages/chart/
COPY packages/chart-editor/package.json packages/chart-editor/
COPY packages/molecule/package.json packages/molecule/
COPY packages/molecule-editor/package.json packages/molecule-editor/
COPY packages/symbols/package.json packages/symbols/
COPY packages/argdown/package.json packages/argdown/
COPY packages/passages/package.json packages/passages/
COPY packages/i18n/package.json packages/i18n/
COPY packages/words/package.json packages/words/
COPY packages/search/package.json packages/search/
COPY packages/updates/package.json packages/updates/
COPY packages/settings/package.json packages/settings/
COPY packages/menu/package.json packages/menu/
COPY packages/features/package.json packages/features/
COPY packages/writing/package.json packages/writing/
COPY packages/illustrations/package.json packages/illustrations/
COPY packages/account-menu/package.json packages/account-menu/
COPY packages/monitoring/package.json packages/monitoring/
COPY packages/collab/package.json packages/collab/
COPY packages/assistant/package.json packages/assistant/
COPY packages/mobile/package.json packages/mobile/
COPY apps/cursive/package.json apps/cursive/
RUN pnpm install --frozen-lockfile --ignore-scripts --filter @scholarkit/cursive...
COPY packages/contracts packages/contracts
COPY packages/editor packages/editor
COPY packages/diagrams packages/diagrams
COPY packages/small-app packages/small-app
COPY packages/automata packages/automata
COPY packages/automata-editor packages/automata-editor
COPY packages/logic packages/logic
COPY packages/logic-editor packages/logic-editor
COPY packages/formula packages/formula
COPY packages/formula-sheet packages/formula-sheet
COPY packages/plots packages/plots
COPY packages/chart packages/chart
COPY packages/chart-editor packages/chart-editor
COPY packages/molecule packages/molecule
COPY packages/molecule-editor packages/molecule-editor
COPY packages/symbols packages/symbols
COPY packages/argdown packages/argdown
COPY packages/passages packages/passages
COPY packages/i18n packages/i18n
COPY packages/words packages/words
COPY packages/search packages/search
COPY packages/updates packages/updates
COPY packages/settings packages/settings
COPY packages/menu packages/menu
COPY packages/features packages/features
COPY packages/writing packages/writing
COPY packages/illustrations packages/illustrations
COPY packages/account-menu packages/account-menu
COPY packages/monitoring packages/monitoring
COPY packages/collab packages/collab
COPY packages/assistant packages/assistant
COPY packages/mobile packages/mobile
COPY apps/cursive apps/cursive
# The editor imports @scholarkit/words, @scholarkit/search, @scholarkit/argdown and
# @scholarkit/passages from their build output (dist/).
RUN pnpm --filter @scholarkit/words --filter @scholarkit/search --filter @scholarkit/argdown --filter @scholarkit/passages build
# Error reports (src/lib/monitoring.ts); without it the build sends none.
ARG VITE_SENTRY_DSN=""
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
# Source maps go to Sentry when the build gets the sentry_auth_token secret, and stay out of
# the image either way.
ARG SENTRY_ORG=""
ARG SENTRY_PROJECT=""
# The account's types come from contracts, which builds to dist/ first.
RUN pnpm --filter @scholarkit/contracts build
RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN \
    pnpm --filter @scholarkit/cursive build:web

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
COPY apps/cursive/docker/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/cursive/dist-web /srv
EXPOSE 80

# syntax=docker/dockerfile:1
# The site of the journey stack: the working tree of this repository with the kit's working tree
# in place of the pinned release, so a kit fix is tested before it is released. Everything else
# follows the site's own Dockerfile. Named contexts: `content` (the run's copy of posts/) and
# `kit` (packages/kit of the divelog worktree, already built).
FROM node:26.15.1-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS builder
WORKDIR /app
RUN apt-get update && \
    apt-get install -y --no-install-recommends git ca-certificates && \
    rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN pnpm install --frozen-lockfile
COPY --from=kit package.json /tmp/kit/package.json
RUN node -e "const read = (file) => JSON.stringify(Object.entries(require(file).dependencies).sort()); \
  if (read('/tmp/kit/package.json') !== read('/app/node_modules/@divelog/kit/package.json')) { \
    console.error('the kit worktree has other dependencies than the release the site pins'); process.exit(1); }"
RUN rm -rf node_modules/@divelog/kit/dist
COPY --from=kit package.json node_modules/@divelog/kit/package.json
COPY --from=kit dist node_modules/@divelog/kit/dist
COPY . .
COPY --from=content / /content/
ENV CONTENT_DIR=/content
RUN pnpm build
RUN pnpm prune --prod --config.confirmModulesPurge=false

FROM node:26.15.1-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS runtime
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 sveltekit
COPY --from=builder --chown=sveltekit:nodejs /app/build ./build
COPY --from=builder --chown=sveltekit:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=sveltekit:nodejs /app/package.json ./package.json
USER sveltekit
EXPOSE 3000
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
HEALTHCHECK --interval=5s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://localhost:3000/health').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"
CMD ["node", "build"]

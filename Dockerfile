FROM oven/bun:1.4-alpine AS runner

WORKDIR /app

# Copy worker definition and install dependencies deterministically
COPY workers/caller-worker/package.json workers/caller-worker/bun.lock ./
RUN bun install --frozen-lockfile

# Copy worker source code
COPY workers/caller-worker/ ./

ENV NODE_ENV=production
ENV III_URL=ws://engine:49134

CMD ["bun", "run", "src/worker.ts"]
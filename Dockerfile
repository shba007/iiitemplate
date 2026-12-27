FROM oven/bun:1.4-alpine AS runner

WORKDIR /app

# Copy worker definition and install dependencies deterministically
COPY --chown=bun:bun workers/caller-worker/package.json workers/caller-worker/bun.lock ./
RUN bun install --frozen-lockfile

# Copy worker source code
COPY --chown=bun:bun workers/caller-worker/ ./

USER bun

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "const host = process.env.III_URL ? new URL(process.env.III_URL).hostname : '127.0.0.1'; fetch(`http://${host}:3111/health`).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["bun", "run", "src/worker.ts"]

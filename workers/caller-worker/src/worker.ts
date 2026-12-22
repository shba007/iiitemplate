import { Logger } from '@iii-dev/helpers/observability'
import { registerWorker } from 'iii-sdk'
import { z } from 'zod'

const engineUrl = process.env.III_URL ?? 'ws://127.0.0.1:49134'
const worker = registerWorker(engineUrl, {
  workerName: 'caller-worker',
})
const logger = new Logger()

const addPayloadSchema = z.object({
  a: z.number().finite(),
  b: z.number().finite(),
})

// ==========================================
// 1. Health Check
// ==========================================
worker.registerFunction('api::health', async () => {
  return {
    status_code: 200,
    headers: { 'Content-Type': 'application/json' },
    body: {
      status: 'OK',
      timestamp: new Date().toISOString(),
      node: process.env.HOSTNAME || 'local-node',
      uptime: process.uptime(),
    },
  }
})

worker.observe(
  {
    function_id: 'http::on-request',
    args: {
      method: 'GET',
      path: '/health',
    },
  },
  'api::health'
)

// ==========================================
// 2. Math Add Endpoint & Function
// ==========================================
worker.registerFunction('math::add', async (payload: { a: number; b: number }) => {
  logger.info('Executing math::add', payload)
  const { a, b } = addPayloadSchema.parse(payload)
  return {
    a,
    b,
    result: a + b,
  }
})

worker.registerFunction('http::add_two_numbers', async (event: { body?: { a?: unknown; b?: unknown } }) => {
  const parsed = addPayloadSchema.safeParse(event?.body)
  if (!parsed.success) {
    return {
      status_code: 400,
      headers: { 'Content-Type': 'application/json' },
      body: { error: 'Payload must contain finite numbers "a" and "b"' },
    }
  }

  const { a, b } = parsed.data
  const mathResult = await worker.call({
    function_id: 'math::add',
    payload: { a, b },
  })

  return {
    status_code: 200,
    headers: { 'Content-Type': 'application/json' },
    body: mathResult,
  }
})

worker.observe(
  {
    function_id: 'http::on-request',
    args: {
      method: 'POST',
      path: '/math/add',
    },
  },
  'http::add_two_numbers'
)

logger.info('Caller worker initialized', { engineUrl })
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { buildServer } from '../server.js'

// Calls the tools through a real MCP client, so the SDK validates the input with the zod schemas.
describe('tool input validation', () => {
  let client: Client
  const api = { get: vi.fn(), post: vi.fn(), put: vi.fn() }

  beforeEach(async () => {
    api.get.mockReset().mockResolvedValue({ ok: true })
    api.post.mockReset().mockResolvedValue({ ok: true })
    api.put.mockReset().mockResolvedValue({ ok: true })
    const server = buildServer(api as never)
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await server.connect(serverSide)
    client = new Client({ name: 'test', version: '0.0.0' })
    await client.connect(clientSide)
  })

  afterEach(async () => {
    await client.close()
  })

  function text(result: Awaited<ReturnType<Client['callTool']>>): string {
    return (result.content as { type: string; text: string }[]).map((c) => c.text).join('\n')
  }

  it('lists every tool with a JSON schema that requires the GUID fields', async () => {
    const { tools } = await client.listTools()
    expect(tools).toHaveLength(14)
    const getTask = tools.find((t) => t.name === 'get_task')
    expect(getTask?.inputSchema.required).toEqual(['taskExternalId'])
  })

  it('accepts any GUID shape the API issues, including non-RFC seeded ids', async () => {
    for (const id of ['3fa85f64-5717-4562-b3fc-2c963f66afa6', '00000000-0000-0000-0000-000000000001']) {
      const result = await client.callTool({ name: 'get_task', arguments: { taskExternalId: id } })
      expect(result.isError).toBeFalsy()
    }
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('rejects a malformed id with a readable message and never calls the API', async () => {
    const result = await client.callTool({ name: 'get_task', arguments: { taskExternalId: 'not-a-guid' } })
    expect(result.isError).toBe(true)
    expect(text(result)).toMatch(/taskExternalId/)
    expect(text(result)).toMatch(/Invalid GUID/i)
    expect(api.get).not.toHaveBeenCalled()
  })

  it('rejects a missing required field, a wrong enum and a non-positive amount', async () => {
    const missing = await client.callTool({ name: 'get_task', arguments: {} })
    expect(missing.isError).toBe(true)
    expect(text(missing)).toMatch(/taskExternalId/)

    const badStatus = await client.callTool({
      name: 'update_task_status',
      arguments: { taskExternalId: '3fa85f64-5717-4562-b3fc-2c963f66afa6', status: 'finished' }
    })
    expect(badStatus.isError).toBe(true)
    expect(text(badStatus)).toMatch(/status/)

    const badAmount = await client.callTool({
      name: 'create_cost',
      arguments: {
        mainTaskExternalId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        name: 'Cement',
        amount: -5,
        currency: 'pln'
      }
    })
    expect(badAmount.isError).toBe(true)
    expect(text(badAmount)).toMatch(/amount/)

    expect(api.put).not.toHaveBeenCalled()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('rejects a page size over the limit', async () => {
    const result = await client.callTool({ name: 'list_tasks', arguments: { pageSize: 500 } })
    expect(result.isError).toBe(true)
    expect(text(result)).toMatch(/pageSize/)
    expect(api.get).not.toHaveBeenCalled()
  })
})

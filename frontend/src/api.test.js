import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readEvents } from './api.js'

test('reads events even when split at every byte', async () => {
  const events = [{ type: 'text', text: 'Total ₹343\n\nOkay? 🎉' }, { type: 'done' }]
  const bytes = new TextEncoder().encode(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''))

  for (const size of [1, 7, bytes.length]) {
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size))
        controller.close()
      }
    })
    assert.deepEqual(await Array.fromAsync(readEvents(stream)), events)
  }
})

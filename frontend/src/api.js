function errorText(detail) {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map(({ loc, msg }) => `${loc.at(-1)}: ${msg}`).join('. ')
  return 'Could not reach Twiggy. Please try again.'
}

export async function request(path, { method = 'GET', token, body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` })
    },
    body: body && JSON.stringify(body)
  })
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}))
    throw Object.assign(new Error(errorText(detail)), { status: response.status })
  }
  return response
}

/** Yields each event of the chat stream. An event can arrive split across several chunks. */
export async function* readEvents(stream) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += value
    const events = buffer.split('\n\n')
    buffer = events.pop()
    for (const event of events) yield JSON.parse(event.slice('data: '.length))
  }
}

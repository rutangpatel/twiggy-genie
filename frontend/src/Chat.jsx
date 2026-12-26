import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { readEvents } from './api.js'
import Icon from './Icon.jsx'
import { Dishes, Receipt, Tracker } from './Generated.jsx'
import { refusalReason, viewFor } from './views.js'

const TOOLS = {
  search_restaurants: 'Search restaurants',
  get_menu: 'Read menu',
  add_to_cart: 'Add to cart',
  view_cart: 'Check cart',
  update_cart: 'Change quantity',
  remove_from_cart: 'Remove from cart',
  clear_cart: 'Empty cart',
  preview_order: 'Preview order',
  place_order: 'Place order',
  track_order: 'Track order',
  cancel_order: 'Cancel order',
  save_preferences: 'Save preference'
}
const CHANGES_CART = ['add_to_cart', 'update_cart', 'remove_from_cart', 'clear_cart', 'place_order']
const EXAMPLES = [
  'Order something spicy under ₹300 that arrives in 30 minutes',
  'What are some good desserts under ₹150?',
  'Where is my last order?'
]

function applyEvent(items, event) {
  if (event.type === 'tool_call') return [...items, { ...event, kind: 'tool' }]
  if (event.type === 'tool_result') {
    return items.map((item) => (item.id === event.id ? { ...item, ok: event.ok, result: event.result } : item))
  }
  if (event.type === 'error') return [...items, { kind: 'error', text: event.text }]
  if (event.type !== 'text') return items
  const last = items.at(-1)
  return last.kind === 'genie'
    ? [...items.slice(0, -1), { ...last, text: last.text + event.text }]
    : [...items, { kind: 'genie', text: event.text }]
}

export default function Chat({ chatId, call, busy, setBusy, cart, onCartChange }) {
  const [items, setItems] = useState([])
  const log = useRef(null)
  const follow = useRef(true)
  const abort = useRef(null)

  useEffect(() => {
    if (follow.current) log.current.scrollTop = log.current.scrollHeight
  }, [items, busy])

  useEffect(() => () => abort.current?.abort(), [])

  async function send(prompt) {
    if (busy || !prompt.trim()) return
    const controller = abort.current = new AbortController()
    follow.current = true
    setBusy(true)
    setItems((items) => [...items, { kind: 'user', text: prompt }])
    try {
      const response = await call('/chat', {
        method: 'POST', body: { chat_id: chatId, prompt }, signal: controller.signal
      })
      let finished = false
      for await (const event of readEvents(response.body)) {
        setItems((items) => applyEvent(items, event))
        if (event.type === 'tool_result' && event.ok && CHANGES_CART.includes(event.name)) onCartChange()
        finished ||= event.type === 'done' || event.type === 'error'
      }
      if (!finished) throw new Error('The reply was cut off. Please try again.')
    } catch (error) {
      if (!controller.signal.aborted) setItems((items) => [...items, { kind: 'error', text: error.message }])
    }
    setBusy(false)
  }

  function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    send(form.elements.prompt.value)
    form.reset()
  }

  function submitOnEnter(event) {
    if (event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    // Enter also confirms a word in Hindi or Japanese keyboards; 229 covers Safari
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.currentTarget.form.requestSubmit()
  }

  const lastMessage = items.findLastIndex((item) => item.kind === 'user')

  return (
    <main className="chat">
      <div
        className="log" ref={log} role="log" aria-label="Conversation" aria-busy={busy} tabIndex={0}
        onScroll={({ currentTarget: el }) => { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60 }}
      >
        <div className="log-inner">
          {!items.length && (
            <div className="empty">
              <div className="block">
                <h2>What would you<br />like to eat?</h2>
                <p>Genie searches nearby restaurants, builds your cart and asks before ordering.</p>
              </div>
              <ul>
                {EXAMPLES.map((example, index) => (
                  <li key={example} style={{ '--i': index }}><button onClick={() => send(example)}>{example}</button></li>
                ))}
              </ul>
            </div>
          )}
          {items.map((item, index) => {
            if (item.kind === 'user') return <p key={index} className="user">{item.text}</p>
            if (item.kind === 'error') return <p key={index} className="form-error" role="alert">{item.text}</p>
            if (item.kind === 'genie') return <div key={index} className="genie"><Markdown>{item.text}</Markdown></div>
            const view = viewFor(items, index, busy)
            const result = view && JSON.parse(item.result)
            return (
              <div key={index} className="step">
                <ToolCall {...item} running={busy && item.ok === undefined} />
                {view === 'dishes' && <Dishes result={result} cart={cart} call={call} busy={busy} onCartChange={onCartChange} />}
                {view === 'receipt' && <Receipt result={result} cart={cart} open={!busy && index > lastMessage} send={send} />}
                {view === 'tracker' && <Tracker key={result.order_id} result={result} call={call} />}
              </div>
            )
          })}
          {busy && <p className="working"><i aria-hidden="true" />Genie is working</p>}
        </div>
      </div>

      <form className="composer" onSubmit={submit}>
        <label className="sr-only" htmlFor="prompt">Message Genie</label>
        <div className="query">
          <textarea id="prompt" name="prompt" rows={1} maxLength={2000} required placeholder="Message Genie" onKeyDown={submitOnEnter} />
          <button className="primary icon-button" disabled={busy} aria-label={busy ? 'Sending' : 'Send'}>
            {busy ? <span className="loader" /> : <Icon name="send" />}
          </button>
        </div>
      </form>
    </main>
  )
}

function ToolCall({ name, args, ok, result, running }) {
  const inputs = Object.entries(args).filter(([, value]) => value !== null)
  const status = running ? 'Running' : ok ? 'Done' : ok === false ? 'Refused' : 'Stopped'
  return (
    <details className={running ? 'tool running' : 'tool'}>
      <summary>
        <span>{TOOLS[name] ?? name}</span>
        <code>{inputs.map(([key, value]) => `${key}=${value}`).join(' ')}</code>
        <span className={`status ${status.toLowerCase()}`}>{status}</span>
        {ok === false && <span className="reason">{refusalReason(result)}</span>}
      </summary>
      <pre tabIndex={0}>{result ?? 'No result yet'}</pre>
    </details>
  )
}

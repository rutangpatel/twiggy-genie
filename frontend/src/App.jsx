import { useCallback, useEffect, useState } from 'react'
import { request } from './api.js'
import Auth from './Auth.jsx'
import Cart from './Cart.jsx'
import Chat from './Chat.jsx'
import Icon from './Icon.jsx'

export default function App() {
  // The session cookie is HttpOnly, so only the API can say whether someone is signed in
  const [session, setSession] = useState('checking')
  const [cart, setCart] = useState([])
  const [cartError, setCartError] = useState('')

  const endSession = useCallback(() => {
    setSession('out')
    setCart([])
  }, [])

  const refreshCart = useCallback(async () => {
    try {
      setCart(await (await request('/cart')).json())
      setCartError('')
    } catch (error) {
      if (error.status === 401) return endSession()
      setCartError(error.message)
    }
    setSession('in')
  }, [endSession])

  useEffect(() => {
    localStorage.removeItem('token') // earlier versions kept the token here
    refreshCart()
  }, [refreshCart])

  const call = useCallback(async (path, options) => {
    try {
      return await request(path, options)
    } catch (error) {
      if (error.status === 401) endSession()
      throw error
    }
  }, [endSession])

  async function signOut() {
    try {
      await request('/auth/logout', { method: 'POST' })
      endSession()
    } catch (error) {
      alert(`You are still signed in. ${error.message}`)
    }
  }

  if (session === 'checking') return null
  if (session === 'out') return <Auth onSignedIn={refreshCart} />
  return <Workspace {...{ call, signOut, cart, cartError, setCartError, refreshCart }} />
}

function Workspace({ call, signOut, cart, cartError, setCartError, refreshCart }) {
  // shortcut: a reload starts a new chat, because the API has no route to load old messages
  const [chatId, setChatId] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const count = cart.reduce((sum, item) => sum + item.quantity, 0)
  const filled = count > 0

  useEffect(() => {
    // On a phone the cart covers the chat, so there it opens only when tapped
    setCartOpen(filled && matchMedia('(min-width: 56rem)').matches)
  }, [filled])

  return (
    <div className="workspace">
      <header className="topbar">
        <h1 className="brand"><img src="/favicon.svg" alt="" width="24" height="24" />Twiggy</h1>
        <button className="ghost icon-button" disabled={busy} onClick={() => setChatId(crypto.randomUUID())} aria-label="New chat" title="New chat">
          <Icon name="plus" />
        </button>
        <button
          className="ghost icon-button" title="Cart" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
          aria-expanded={cartOpen} aria-controls="cart" onClick={() => setCartOpen(!cartOpen)}
        >
          <Icon name="cart" />
          {filled && <span className="count" key={count}>{count}</span>}
        </button>
        <button className="ghost icon-button" popoverTarget="profile-menu" aria-label="Profile" title="Profile"><Icon name="profile" /></button>
        <div id="profile-menu" popover="auto"><button onClick={signOut}>Sign out</button></div>
      </header>
      <Chat key={chatId} chatId={chatId} call={call} busy={busy} setBusy={setBusy} cart={cart} onCartChange={refreshCart} />
      <Cart open={cartOpen} items={cart} error={cartError} setError={setCartError} call={call} busy={busy} onChange={refreshCart} />
    </div>
  )
}

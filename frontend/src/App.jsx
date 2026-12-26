import { useCallback, useEffect, useState } from 'react'
import { request } from './api.js'
import Auth from './Auth.jsx'
import Cart from './Cart.jsx'
import Chat from './Chat.jsx'
import Icon from './Icon.jsx'

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token'))

  function signIn(newToken) {
    localStorage.setItem('token', newToken)
    setToken(newToken)
  }

  const signOut = useCallback(() => {
    localStorage.removeItem('token')
    setToken(null)
  }, [])

  return token ? <Workspace token={token} signOut={signOut} /> : <Auth onToken={signIn} />
}

function Workspace({ token, signOut }) {
  // shortcut: a reload starts a new chat, because the API has no route to load old messages
  const [chatId, setChatId] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [cart, setCart] = useState([])
  const [cartError, setCartError] = useState('')

  const call = useCallback(async (path, options) => {
    try {
      return await request(path, { ...options, token })
    } catch (error) {
      if (error.status === 401) signOut()
      throw error
    }
  }, [token, signOut])

  const refreshCart = useCallback(async () => {
    try {
      setCart(await (await call('/cart')).json())
      setCartError('')
    } catch (error) {
      setCartError(error.message)
    }
  }, [call])

  useEffect(() => { refreshCart() }, [refreshCart])

  return (
    <div className="workspace">
      <header className="topbar">
        <h1 className="brand"><img src="/favicon.svg" alt="" width="24" height="24" />Twiggy</h1>
        <button className="ghost" disabled={busy} onClick={() => setChatId(crypto.randomUUID())}>New chat</button>
        <button className="ghost icon-button" popoverTarget="profile-menu" aria-label="Profile"><Icon name="profile" /></button>
        <div id="profile-menu" popover="auto"><button onClick={signOut}>Sign out</button></div>
      </header>
      <Chat key={chatId} chatId={chatId} call={call} busy={busy} setBusy={setBusy} cart={cart} onCartChange={refreshCart} />
      <Cart items={cart} error={cartError} setError={setCartError} call={call} busy={busy} onChange={refreshCart} />
    </div>
  )
}

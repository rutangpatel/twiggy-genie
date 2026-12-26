import { useEffect, useState } from 'react'
import { dishesOf, matchesCart } from './views.js'

const SORTS = {
  'Top rated': (a, b) => b.rating - a.rating,
  Cheapest: (a, b) => a.price - b.price,
  Fastest: (a, b) => time(a) - time(b)
}
const VEG_LABELS = { veg: 'Vegetarian', egg: 'Contains egg', nonveg: 'Non-vegetarian' }
const STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
const STAGE_LABELS = ['Placed', 'Accepted', 'Cooking', 'On the way', 'Delivered']
const FIRST = 6

// A search knows the full delivery time, a menu only the cooking time
const time = (dish) => dish.eta_minutes ?? dish.prep_minutes

export function Dishes({ result, cart, call, busy, onCartChange }) {
  const [sort, setSort] = useState('Top rated')
  const [showAll, setShowAll] = useState(false)
  const [adding, setAdding] = useState(null)
  const [error, setError] = useState('')
  const dishes = dishesOf(result).toSorted(SORTS[sort])
  if (!dishes.length) return null

  async function add(dish) {
    setAdding(dish.dish_id)
    setError('')
    try {
      await call('/cart', { method: 'POST', body: { dish_id: dish.dish_id, quantity: 1 } })
      await onCartChange()
    } catch (error) {
      setError(error.message)
    }
    setAdding(null)
  }

  return (
    <section className="dishes" aria-label="Dishes">
      <div className="dishes-head">
        <h3 className="label">{dishes.length} {dishes.length === 1 ? 'dish' : 'dishes'}</h3>
        <div className="segments" role="group" aria-label="Sort dishes">
          {Object.keys(SORTS).map((name) => (
            <button key={name} aria-pressed={sort === name} onClick={() => setSort(name)}>{name}</button>
          ))}
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <ul key={sort}>
        {dishes.slice(0, showAll ? undefined : FIRST).map((dish, index) => {
          const quantity = cart.find((item) => item.dish_id === dish.dish_id)?.quantity
          return (
            <li key={dish.dish_id} className={dish.unsuitable_reason ? 'unsuitable' : undefined} style={{ '--i': index % FIRST }}>
              <h4>
                {dish.veg_type && <span className={`diet ${dish.veg_type}`} role="img" aria-label={VEG_LABELS[dish.veg_type]} />}
                {dish.name}
              </h4>
              {dish.restaurant && <p className="muted">{dish.restaurant}</p>}
              <dl>
                <div><dt>{dish.eta_minutes ? 'Arrives' : 'Cooks in'}</dt><dd>{time(dish)} min</dd></div>
                <div><dt>Rating</dt><dd>{dish.rating.toFixed(1)}</dd></div>
                <div>
                  <dt>Spice</dt>
                  <dd className="spice" role="img" aria-label={`${dish.spice_level} of 5`}>
                    {[1, 2, 3, 4, 5].map((level) => <i key={level} className={level <= dish.spice_level ? 'on' : undefined} />)}
                  </dd>
                </div>
              </dl>
              {dish.unsuitable_reason
                ? <p className="reason">{dish.unsuitable_reason}</p>
                : (
                  <div className="buy">
                    <strong>₹{dish.price}</strong>
                    <button disabled={busy || adding !== null} onClick={() => add(dish)} aria-label={`Add ${dish.name}`}>
                      {adding === dish.dish_id ? 'Adding' : quantity ? `Add · ${quantity} in cart` : 'Add'}
                    </button>
                  </div>
                )}
            </li>
          )
        })}
      </ul>
      {dishes.length > FIRST && (
        <button className="more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show all ${dishes.length}`}
        </button>
      )}
    </section>
  )
}

export function Receipt({ result, cart, open, send }) {
  const { dishes, total, eta_minutes, budget, over_budget } = result
  const current = matchesCart(result, cart)
  return (
    <section className="receipt" aria-label="Order preview">
      <header>
        <h3>{dishes[0].restaurant_name}</h3>
        <p><strong>{eta_minutes}</strong> min</p>
      </header>
      <ul>
        {dishes.map((dish, index) => (
          <li key={dish.dish_id} style={{ '--i': index }}>
            <span>{dish.quantity} × {dish.name}</span>
            <span>₹{dish.quantity * dish.price}</span>
          </li>
        ))}
      </ul>
      <p className="total"><span>Total</span><span>₹{total}</span></p>
      {over_budget && <p className="over">₹{total - budget} above your usual ₹{budget}</p>}
      {open && (current
        ? <button className="cta" onClick={() => send('Yes, place this order.')}>Place order</button>
        : (
          <>
            <p className="over">Your cart changed after this preview.</p>
            <button className="cta" onClick={() => send('Preview my order again.')}>Update preview</button>
          </>
        ))}
    </section>
  )
}

export function Tracker({ result, call }) {
  const [order, setOrder] = useState(result)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const { order_id, status, eta_minutes } = order
  const stage = STAGES.indexOf(status)
  const finished = status === 'DELIVERED' || status === 'CANCELLED'

  useEffect(() => {
    if (finished) return
    let timer
    let stopped = false
    async function poll() {
      try {
        const latest = await (await call(`/order/${order_id}`)).json()
        if (stopped) return
        setOrder(latest)
        setError('')
      } catch {
        if (stopped) return
        setError('Could not refresh the status. Trying again.')
      }
      timer = setTimeout(poll, 3000)
    }
    poll()
    return () => { stopped = true; clearTimeout(timer) }
  }, [order_id, finished, call])

  async function cancel() {
    if (!confirm(`Cancel order #${order_id}?`)) return
    setCancelling(true)
    try {
      const cancelled = await (await call(`/order/${order_id}/cancel`, { method: 'POST' })).json()
      setOrder((order) => ({ ...order, ...cancelled }))
      setError('')
    } catch (error) {
      setError(error.message)
    }
    setCancelling(false)
  }

  return (
    <section className={`tracker ${status.toLowerCase()}`} aria-label={`Order ${order_id}`}>
      <header>
        <h3>Order #{order_id}</h3>
        {eta_minutes && status !== 'CANCELLED' && <p className="muted">{eta_minutes} min from ordering</p>}
      </header>
      <p className="now" role="status" key={status}>{status === 'CANCELLED' ? 'Cancelled' : STAGE_LABELS[stage]}</p>
      {status !== 'CANCELLED' && (
        <>
          <div className="track"><i style={{ scale: `${stage / (STAGES.length - 1)} 1` }} /></div>
          <ol>
            {STAGE_LABELS.map((label, index) => (
              <li key={label} className={index <= stage ? 'reached' : undefined} aria-current={index === stage ? 'step' : undefined}>{label}</li>
            ))}
          </ol>
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {stage >= 0 && stage < 3 && <button disabled={cancelling} onClick={cancel}>Cancel order</button>}
    </section>
  )
}

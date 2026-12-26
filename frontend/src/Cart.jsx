import { useState } from 'react'

export default function Cart({ open, items, error, setError, call, busy, onChange }) {
  const [saving, setSaving] = useState(false)
  const restaurants = Map.groupBy(items, (item) => item.restaurant_name)

  async function setQuantity({ dish_id }, quantity) {
    setSaving(true)
    setError('')
    try {
      if (quantity === 0) await call(`/cart/${dish_id}`, { method: 'DELETE' })
      else await call('/cart', { method: 'PATCH', body: { dish_id, quantity } })
      await onChange()
    } catch (error) {
      setError(error.message)
    }
    setSaving(false)
  }

  return (
    <aside id="cart" className="cart" aria-label="Cart" inert={!open}>
      <div className="cart-body">
        <h2>Cart</h2>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!items.length && !error && <p className="muted">Nothing here yet. Dishes show up as Genie adds them.</p>}
        {[...restaurants].map(([restaurant, dishes]) => (
          <section key={restaurant}>
            <h3 className="label">{restaurant}</h3>
            <ul>
              {dishes.map((dish) => (
                <li key={dish.dish_id}>
                  <span>{dish.dish_name}</span>
                  <span className="stepper">
                    <button
                      aria-label={dish.quantity === 1 ? `Remove ${dish.dish_name}` : `One less ${dish.dish_name}`}
                      disabled={busy || saving} onClick={() => setQuantity(dish, dish.quantity - 1)}
                    >−</button>
                    <output key={dish.quantity}>{dish.quantity}</output>
                    <button
                      aria-label={`One more ${dish.dish_name}`}
                      disabled={busy || saving} onClick={() => setQuantity(dish, dish.quantity + 1)}
                    >+</button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {items.length > 0 && <p className="muted">Ask Genie to order when you’re ready. You’ll see the total first.</p>}
      </div>
    </aside>
  )
}

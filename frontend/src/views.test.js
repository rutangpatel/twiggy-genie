import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dishesOf, matchesCart, refusalReason, viewFor } from './views.js'

const tool = (name, ok = true) => ({ kind: 'tool', name, ok })
const text = { kind: 'genie', text: 'Here you go' }

test('shows dishes only when the search was the answer', () => {
  assert.equal(viewFor([tool('search_restaurants'), text], 0, true), 'dishes')
  assert.equal(viewFor([tool('search_restaurants')], 0, false), 'dishes')
  assert.equal(viewFor([tool('search_restaurants')], 0, true), null)
  assert.equal(viewFor([tool('search_restaurants'), tool('add_to_cart')], 0, true), null)
})

test('shows only the latest receipt and tracker, and nothing for refusals', () => {
  const items = [tool('preview_order'), tool('preview_order'), tool('preview_order', false), tool('place_order'), tool('track_order')]
  assert.deepEqual(items.map((_, i) => viewFor(items, i, false)), [null, 'receipt', null, null, 'tracker'])
})

test('reads dishes, refusals and stale receipts', () => {
  assert.deepEqual(dishesOf({ restaurants: [{ name: 'A', dishes: [{ dish_id: 'D1' }] }] }), [{ dish_id: 'D1', restaurant: 'A' }])
  assert.equal(refusalReason('Error. Response: {"detail":"Dish contains your allergens peanut"}'), 'Dish contains your allergens peanut')
  assert.equal(refusalReason('Not placed. Wait for a yes.'), 'Not placed. Wait for a yes.')
  const dish = { dish_id: 'D1', restaurant_id: 'R1', quantity: 2 }
  assert.equal(matchesCart({ dishes: [dish] }, [dish, { dish_id: 'D9', restaurant_id: 'R2', quantity: 1 }]), true)
  assert.equal(matchesCart({ dishes: [dish] }, [{ ...dish, quantity: 1 }]), false)
})

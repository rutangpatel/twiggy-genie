const ORDER_TOOLS = ['place_order', 'track_order', 'cancel_order']
const DISH_TOOLS = ['search_restaurants', 'get_menu']

/** Which interface to generate for a tool result, or null to show only its row. */
export function viewFor(items, index, busy) {
  const item = items[index]
  if (item.kind !== 'tool' || !item.ok) return null
  if (item.name === 'preview_order') {
    return items.findLastIndex((other) => other.ok && other.name === 'preview_order') === index ? 'receipt' : null
  }
  if (ORDER_TOOLS.includes(item.name)) {
    return items.findLastIndex((other) => other.ok && ORDER_TOOLS.includes(other.name)) === index ? 'tracker' : null
  }
  if (DISH_TOOLS.includes(item.name)) {
    // A search followed by another tool was only a step on the way, so the dishes would be noise
    const next = items[index + 1]
    return (next ? next.kind !== 'tool' : !busy) ? 'dishes' : null
  }
  return null
}

/** Both tools as one list: search groups dishes by restaurant, a menu is already flat. */
export function dishesOf(result) {
  if (Array.isArray(result)) return result
  return result.restaurants.flatMap(({ name, dishes }) => dishes.map((dish) => ({ ...dish, restaurant: name })))
}

/** "Error calling add_to_cart. Status code: 409. Response: {"detail":"..."}" -> the detail */
export function refusalReason(result) {
  try {
    return String(JSON.parse(result.slice(result.indexOf('{'))).detail)
  } catch {
    return result
  }
}

/** False once the cart no longer holds exactly what the receipt shows. */
export function matchesCart(preview, cart) {
  const inCart = cart.filter((item) => item.restaurant_id === preview.dishes[0].restaurant_id)
  return inCart.length === preview.dishes.length && preview.dishes.every((dish) =>
    inCart.some((item) => item.dish_id === dish.dish_id && item.quantity === dish.quantity))
}

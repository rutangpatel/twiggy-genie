const PATHS = {
  plus: 'M12 5v14M5 12h14',
  send: 'M12 20V4M5 11l7-7 7 7',
  cart: 'M3 9h18l-2 11H5L3 9ZM8 9l3-6M16 9l-3-6',
  profile: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2'
}

/** Decorative: the button or heading around it must carry the name. */
export default function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
}

import { useState } from 'react'
import { request } from './api.js'

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai']
const DIETS = { veg: 'Vegetarian', nonveg: 'Non-vegetarian', eggetarian: 'Eggetarian', jain: 'Jain' }
const ALLERGENS = {
  peanut: 'Peanut', tree_nut: 'Tree nut', dairy: 'Dairy', gluten: 'Gluten', egg: 'Egg', soy: 'Soy', shellfish: 'Shellfish'
}

export default function Auth({ onToken }) {
  const [isSignup, setIsSignup] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form)
    if (isSignup) {
      body.allergens = form.getAll('allergens')
      body.budget = Number(body.budget)
    }
    setBusy(true)
    setError('')
    try {
      const response = await request(isSignup ? '/auth/signup' : '/auth/login', { method: 'POST', body })
      onToken((await response.json()).token)
    } catch (error) {
      setError(error.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <div className="block">
        <p className="brand"><img src="/favicon.svg" alt="" width="24" height="24" />Twiggy</p>
        <p className="pitch">Say what you’re craving. Genie orders it.</p>
        <p className="quote">“Something spicy under ₹300, no peanuts, here in 30 minutes.”</p>
      </div>
      <div className="auth-box">
        <h1>{isSignup ? 'Create your account' : 'Sign in'}</h1>
        <p className="muted">
          {isSignup
            ? 'Genie uses your diet and allergies to leave out dishes you can’t eat.'
            : 'Tell Genie what you feel like eating and it finds and orders it.'}
        </p>

        <form key={isSignup} onSubmit={submit}>
          {isSignup && (
            <label>Name<input name="name" autoComplete="name" required /></label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="username" spellCheck="false" required />
            <span className="field-error">Enter an email address like you@example.com.</span>
          </label>
          <label>
            Password
            {isSignup && <span className="hint">At least 8 characters</span>}
            <input
              name="password" type="password" required
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              minLength={isSignup ? 8 : undefined} maxLength={128}
            />
            {isSignup && <span className="field-error">Use at least 8 characters.</span>}
          </label>

          {isSignup && (
            <>
              <label>Delivery address<input name="address" autoComplete="street-address" required /></label>
              <div className="row">
                <label>City<select name="city">{CITIES.map((city) => <option key={city}>{city}</option>)}</select></label>
                <label>
                  Usual budget (₹)
                  <input name="budget" type="number" min="1" step="1" defaultValue="500" autoComplete="off" required />
                </label>
              </div>
              <label>
                Diet
                <select name="diet">
                  {Object.entries(DIETS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <fieldset>
                <legend>Allergies</legend>
                <div className="checks">
                  {Object.entries(ALLERGENS).map(([value, label]) => (
                    <label key={value}><input type="checkbox" name="allergens" value={value} />{label}</label>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          <p className="form-error" role="alert">{error}</p>
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="muted">
          {isSignup ? 'Already have an account?' : 'New to Twiggy?'}{' '}
          <button className="link" onClick={() => { setIsSignup(!isSignup); setError('') }}>
            {isSignup ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </main>
  )
}

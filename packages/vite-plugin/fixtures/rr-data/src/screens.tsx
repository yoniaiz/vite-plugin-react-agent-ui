export function Home() {
  return (
    <>
      <h1>Home</h1>
      <p>Start here.</p>
    </>
  )
}

export function Notifications() {
  return (
    <>
      <h1>Notifications</h1>
      <section aria-label="Email">
        <h2>Email</h2>
        <label>
          <input type="checkbox" defaultChecked /> Weekly digest
        </label>
        <label>
          <input type="checkbox" /> Deploy failures
        </label>
      </section>
      <section aria-label="Slack">
        <h2>Slack</h2>
        <label>
          <input type="checkbox" /> Weekly digest
        </label>
      </section>
    </>
  )
}

export function Login() {
  return (
    <>
      <h1>Sign in</h1>
      <label>
        Email <input />
      </label>
    </>
  )
}

export function Admin() {
  return (
    <>
      <h1>Admin</h1>
      <button>Delete everything</button>
    </>
  )
}

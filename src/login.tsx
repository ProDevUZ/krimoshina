import { api, ErrorBox, I, Logo, message, mount } from './ui.js'
function Login() {
  const [busy, pending] = React.useState(false),
    [error, fail] = React.useState('')
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    pending(true)
    fail('')
    try {
      await api('login', Object.fromEntries(new FormData(e.currentTarget)))
      location.replace('/admin')
    } catch (err) {
      fail(message(err))
      pending(false)
    }
  }
  return (
    <main className="login">
      <section>
        <Logo />
        <h1>관리자 로그인</h1>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label>
              아이디
              <input required name="username" autoComplete="username" />
            </label>
            <label>
              비밀번호
              <input type="password" required name="password" autoComplete="current-password" />
            </label>
          </fieldset>
          <ErrorBox message={error} />
          <button disabled={busy} className="btn wide">
            <I name="LockKeyhole" size={18} />
            {busy ? '로그인 중…' : '로그인'}
          </button>
        </form>
        <a href="/" className="back">
          <I name="ArrowLeft" size={16} />
          스토어로 돌아가기
        </a>
      </section>
    </main>
  )
}
mount(<Login />)

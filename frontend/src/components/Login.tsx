import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, UserRole } from '../api';

interface LoginProps {
  onLogin: (session: { email: string; username: string; role: UserRole }) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function isValidEmail(value: string) {
    return /^[A-Za-z0-9]+@(gmail\.com|email\.com)$/.test(value);
  }

  function isValidUsername(value: string) {
    return /^[A-Za-z0-9_]{3,20}$/.test(value);
  }

  function isStrongPassword(value: string) {
    return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(value);
  }

  const passwordChecklist = useMemo(() => {
    return [
      { label: 'At least 8 characters', ok: password.length >= 8 },
      { label: 'Uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
      { label: 'Lowercase letter (a-z)', ok: /[a-z]/.test(password) },
      { label: 'Number (0-9)', ok: /\d/.test(password) },
      { label: 'Special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(password) },
    ];
  }, [password]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (!isValidEmail(email)) {
      setError('Use valid email format only: letters/numbers before @ and domain must be @gmail.com or @email.com.');
      setLoading(false);
      return;
    }

    if (mode === 'signup') {
      if (!isValidUsername(username)) {
        setError('Username must be 3-20 characters: letters, numbers, underscore.');
        setLoading(false);
        return;
      }
      if (!isStrongPassword(password)) {
        setError('Password must include uppercase, lowercase, number, special character, and minimum 8 characters.');
        setLoading(false);
        return;
      }
      try {
        await api.signup({ email, username, password, role });
        setSuccess('Signup successful. Please login now.');
        setMode('login');
        setPassword('');
        setLoading(false);
        return;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Signup failed.');
        setLoading(false);
        return;
      }
    }

    try {
      const data = await api.login({ email, password });
      onLogin({ email: data.session.email, username: data.session.username, role: data.session.role });
      navigate(data.session.role === 'teacher' ? '/' : '/student');
      setLoading(false);
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
      setLoading(false);
    }
  }

  return (
    <section className="card login-card">
      <div className="page-header">
        <div>
          <p className="eyebrow">Secure access</p>
          <h1 className="page-heading">{mode === 'login' ? 'Welcome back' : 'Create account'}</h1>
          <p className="page-copy">Login or signup to access the AI Exam Paper Generator dashboard.</p>
          <small>Allowed email domains: @gmail.com or @email.com</small>
        </div>
      </div>
      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field-card">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="yash07@gmail.com"
          />
        </div>
        {mode === 'signup' && (
          <div className="field-card">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="yash07"
            />
          </div>
        )}
        <div className="field-card">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Example@123"
          />
        </div>
        {mode === 'signup' && (
          <div className="field-card" style={{ gridColumn: '1 / -1' }}>
            <strong>Password rules</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {passwordChecklist.map((item) => (
                <li key={item.label} style={{ color: item.ok ? '#166534' : '#b45309' }}>
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        )}
        {mode === 'signup' && (
          <div className="field-card">
            <label htmlFor="role">Account role</label>
            <select id="role" value={role} onChange={(event) => setRole(event.target.value as UserRole)}>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
        )}
        {error && <p className="error-text">{error}</p>}
        {success && <p style={{ color: '#166534', margin: 0 }}>{success}</p>}
        <button type="submit" className="primary" disabled={loading}>
          {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Sign up'}
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="secondary"
            disabled={loading}
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError('');
              setSuccess('');
            }}
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
          {mode === 'login' && (
            <button
              type="button"
              className="link-button"
              disabled={loading}
              onClick={() => {
                setMode('signup');
                setError('');
                setSuccess('');
              }}
              style={{ fontSize: 12, opacity: 0.9 }}
            >
              Create Account
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

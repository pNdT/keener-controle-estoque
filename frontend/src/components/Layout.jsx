import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-badge">K</span>
            <div>
              <strong>Keener</strong>
              <small>Controle de Estoque</small>
            </div>
          </div>

          <nav className="nav-links" aria-label="Navegação principal">
            <NavLink
              to="/produtos"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              Produtos
            </NavLink>
            <NavLink
              to="/estoque"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              Estoque
            </NavLink>
          </nav>

          <div className="user-bar">
            <div className="user-info">
              <span className="user-name">{user?.name}</span>
              <span className="user-email">{user?.email}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

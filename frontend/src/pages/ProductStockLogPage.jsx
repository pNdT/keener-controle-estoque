import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export default function ProductStockLogPage() {
  const { productId } = useParams();

  const [product, setProduct] = useState(null);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({
    paginaAtual: 1,
    limite: 15,
    totalItens: 0,
    totalPaginas: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/stocks/product/${productId}`, {
        params: { page, limit: 15 },
      });
      setProduct(data.produto);
      setMovements(data.dados);
      setPagination(data.paginacao);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [productId, page]);

  useEffect(() => {
    loadLog();
  }, [loadLog]);

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1>Histórico do Produto</h1>
          {product && (
            <p className="muted">
              <strong>{product.name}</strong> — SKU <code>{product.sku}</code> — Saldo atual:{' '}
              <strong>{product.quantity} un.</strong>
            </p>
          )}
        </div>
        <div className="row-actions">
          <Link to="/produtos" className="btn btn-secondary">
            Voltar aos produtos
          </Link>
          <Link to="/estoque" className="btn btn-primary">
            Nova movimentação
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="empty-state">Carregando histórico...</p>
        ) : movements.length === 0 ? (
          <p className="empty-state">Este produto ainda não possui movimentações de estoque.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Ação</th>
                  <th>Quantidade</th>
                  <th>Data e hora</th>
                  <th>Usuário responsável</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((mov) => (
                  <tr key={mov.id}>
                    <td>#{mov.id}</td>
                    <td>
                      <span
                        className={
                          mov.type === 'ENTRADA' ? 'badge badge-ok' : 'badge badge-out'
                        }
                      >
                        {mov.type}
                      </span>
                    </td>
                    <td>{mov.quantity} un.</td>
                    <td>{formatDateTime(mov.createdAt)}</td>
                    <td>
                      {mov.user?.name}{' '}
                      <span className="muted">({mov.user?.email})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination-bar">
          <span className="muted">
            Página {pagination.paginaAtual} de {pagination.totalPaginas} ({pagination.totalItens} registros)
          </span>
          <div className="pagination-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.paginaAtual <= 1 || loading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.paginaAtual >= pagination.totalPaginas || loading}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Próxima
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

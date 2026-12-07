import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export default function StocksPage() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({
    paginaAtual: 1,
    limite: 10,
    totalItens: 0,
    totalPaginas: 1,
  });

  const [productId, setProductId] = useState('');
  const [type, setType] = useState('ENTRADA');
  const [quantity, setQuantity] = useState('1');

  const [filterProductId, setFilterProductId] = useState('');
  const [filterType, setFilterType] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiRequest('/products', { params: { page: 1, limit: 100 } });
      setProducts(data.dados);
      setProductId((prev) => {
        if (prev && data.dados.some((p) => String(p.id) === String(prev))) return prev;
        return data.dados[0] ? String(data.dados[0].id) : '';
      });
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/stocks', {
        params: {
          productId: filterProductId || undefined,
          type: filterType || undefined,
          page,
          limit: 10,
        },
      });
      setMovements(data.dados);
      setPagination(data.paginacao);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterProductId, filterType, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements]);

  const selectedProduct = products.find((p) => String(p.id) === String(productId));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const parsedQty = Number(quantity);
    if (!productId) {
      setError('Selecione um produto.');
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      setError('A quantidade deve ser um número inteiro maior que zero.');
      return;
    }
    if (type === 'SAIDA' && selectedProduct && parsedQty > selectedProduct.quantity) {
      setError(
        `Saldo insuficiente em estoque para "${selectedProduct.name}". Disponível: ${selectedProduct.quantity}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest('/stocks', {
        method: 'POST',
        body: {
          productId: Number(productId),
          type,
          quantity: parsedQty,
        },
      });
      setSuccessMsg(
        `${data.mensagem} Novo saldo de "${data.produto.name}": ${data.produto.quantity} un.`
      );
      setQuantity('1');
      await Promise.all([loadProducts(), loadMovements()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1>Movimentações de Estoque</h1>
          <p className="muted">Registre entradas e saídas e consulte o log auditável por produto</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div className="card form-card">
        <h2>Nova movimentação</h2>
        <form onSubmit={handleSubmit} className="stock-form-grid">
          <label className="field">
            <span>Produto</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              required
            >
              {products.length === 0 ? (
                <option value="">Nenhum produto cadastrado</option>
              ) : (
                products.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.name} ({prod.sku}) — Saldo: {prod.quantity}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="field">
            <span>Tipo de ação</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="ENTRADA">ENTRADA (+ estoque)</option>
              <option value="SAIDA">SAÍDA (- estoque)</option>
            </select>
          </label>

          <label className="field">
            <span>Quantidade</span>
            <input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </label>

          <div className="stock-submit-col">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !productId}
            >
              {submitting ? 'Registrando...' : 'Registrar'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="filters-header">
          <h2>Histórico de movimentações</h2>
          <div className="filters-row">
            <select
              value={filterProductId}
              onChange={(e) => {
                setFilterProductId(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrar por produto"
            >
              <option value="">Todos os produtos</option>
              {products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name} ({prod.sku})
                </option>
              ))}
            </select>

            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrar por tipo"
            >
              <option value="">Todos os tipos</option>
              <option value="ENTRADA">ENTRADA</option>
              <option value="SAIDA">SAÍDA</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="empty-state">Carregando movimentações...</p>
        ) : movements.length === 0 ? (
          <p className="empty-state">Nenhuma movimentação registrada.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Produto</th>
                  <th>Tipo</th>
                  <th>Quantidade</th>
                  <th>Data e hora</th>
                  <th>Usuário responsável</th>
                  <th>Log</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((mov) => (
                  <tr key={mov.id}>
                    <td>#{mov.id}</td>
                    <td>
                      <strong>{mov.product?.name}</strong>{' '}
                      <code className="muted">{mov.product?.sku}</code>
                    </td>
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
                    <td>
                      <Link
                        to={`/estoque/produto/${mov.productId}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Ver produto
                      </Link>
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

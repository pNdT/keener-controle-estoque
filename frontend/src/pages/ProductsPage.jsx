import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDateTime } from '../utils/formatters';

const EMPTY_FORM = {
  name: '',
  sku: '',
  description: '',
  price: '',
  quantity: '0',
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    paginaAtual: 1,
    limite: 8,
    totalItens: 0,
    totalPaginas: 1,
  });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [editingProduct, setEditingProduct] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/products', {
        params: { search: searchQuery, page, limit: 8 },
      });
      setProducts(data.dados);
      setPagination(data.paginacao);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  }

  function openCreateModal() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowForm(true);
  }

  function openEditModal(product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      description: product.description ?? '',
      price: String(product.price),
      quantity: String(product.quantity),
    });
    setFormError('');
    setShowForm(true);
  }

  function closeModal() {
    setShowForm(false);
    setEditingProduct(null);
    setFormError('');
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    const parsedPrice = Number(form.price);
    const parsedQty = Number(form.quantity);

    if (!form.name.trim() || !form.sku.trim()) {
      setFormError('Nome e SKU são obrigatórios.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('O preço deve ser maior que zero.');
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      setFormError('A quantidade deve ser um número inteiro maior ou igual a zero.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        description: form.description.trim() || null,
        price: parsedPrice,
        quantity: parsedQty,
      };

      if (editingProduct) {
        await apiRequest(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: payload,
        });
        setSuccessMsg('Produto atualizado com sucesso.');
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: payload,
        });
        setSuccessMsg('Produto cadastrado com sucesso.');
      }

      closeModal();
      await loadProducts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(product) {
    setError('');
    setSuccessMsg('');

    const confirmed = window.confirm(
      `Deseja realmente excluir o produto "${product.name}" (SKU: ${product.sku})?`
    );
    if (!confirmed) return;

    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
      setSuccessMsg('Produto excluído com sucesso.');
      if (products.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await loadProducts();
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1>Produtos</h1>
          <p className="muted">Cadastre, edite, pesquise e acompanhe o catálogo da Keener</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + Novo produto
        </button>
      </div>

      <form onSubmit={handleSearchSubmit} className="search-bar">
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Buscar por nome ou SKU..."
          aria-label="Buscar por nome ou SKU"
        />
        <button type="submit" className="btn btn-secondary">
          Buscar
        </button>
        {searchQuery && (
          <button type="button" className="btn btn-ghost" onClick={handleClearSearch}>
            Limpar
          </button>
        )}
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div className="card">
        {loading ? (
          <p className="empty-state">Carregando produtos...</p>
        ) : products.length === 0 ? (
          <p className="empty-state">Nenhum produto encontrado.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nome</th>
                  <th>SKU</th>
                  <th>Descrição</th>
                  <th>Preço</th>
                  <th>Quantidade</th>
                  <th>Atualizado em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>#{product.id}</td>
                    <td>
                      <strong>{product.name}</strong>
                    </td>
                    <td>
                      <code>{product.sku}</code>
                    </td>
                    <td className="desc-cell">{product.description || <span className="muted">—</span>}</td>
                    <td>{formatCurrency(product.price)}</td>
                    <td>
                      <span className={product.quantity === 0 ? 'badge badge-warn' : 'badge badge-ok'}>
                        {product.quantity} un.
                      </span>
                    </td>
                    <td>{formatDateTime(product.updatedAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(product)}
                        >
                          Editar
                        </button>
                        <Link
                          to={`/estoque/produto/${product.id}`}
                          className="btn btn-ghost btn-sm"
                        >
                          Histórico
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteProduct(product)}
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination-bar">
          <span className="muted">
            Página {pagination.paginaAtual} de {pagination.totalPaginas} (
            {pagination.totalItens === 1 ? '1 item' : `${pagination.totalItens} itens`})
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

      {showForm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h2>{editingProduct ? 'Editar produto' : 'Cadastrar produto'}</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeModal}>
                ✕
              </button>
            </div>

            {formError && <div className="alert alert-error">{formError}</div>}

            <form onSubmit={handleSaveProduct} className="form-stack">
              <label className="field">
                <span>Nome *</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>

              <label className="field">
                <span>SKU *</span>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  required
                />
              </label>

              <label className="field">
                <span>Descrição (opcional)</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <div className="grid-2">
                <label className="field">
                  <span>Preço (R$) *</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                </label>

                <label className="field">
                  <span>Quantidade *</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    required
                  />
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editingProduct ? 'Salvar alterações' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

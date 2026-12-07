const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

async function run() {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  let createdUserId = null;
  let createdProductId = null;
  let createdProductNoStockId = null;

  try {
    console.log('=== Revisão Completa: Testes End-to-End Backend <-> MySQL ===\n');

    // 1. Health check com banco conectado + cabeçalhos de segurança e rate limit
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.banco, 'conectado');
    assert.ok(healthRes.headers.get('content-security-policy'), 'CSP header deve estar presente');
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(healthRes.headers.get('ratelimit-policy'), 'RateLimit header deve estar presente');
    console.log('[OK] GET /api/health -> banco conectado, CSP e RateLimit ativos');

    // 2. Rotas protegidas sem token e com token inválido devem retornar 401
    for (const path of ['/products', '/stocks', '/auth/me']) {
      const noAuth = await fetch(`${baseUrl}${path}`);
      assert.equal(noAuth.status, 401, `${path} sem token deve retornar 401`);
      const badAuth = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: 'Bearer token.invalido.aqui' },
      });
      assert.equal(badAuth.status, 401, `${path} com token inválido deve retornar 401`);
    }
    console.log('[OK] Proteção JWT (sem token e token inválido -> 401)');

    // 3. Cadastro de usuário + bloqueio de e-mail duplicado + login inválido
    const testEmail = `teste.${Date.now()}@keener.com.br`;
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Usuário Teste', email: testEmail, password: 'SenhaSegura@123' }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.ok(regJson.token);
    assert.equal(regJson.usuario.passwordHash, undefined);
    createdUserId = regJson.usuario.id;

    const dupEmailRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Dup', email: testEmail.toUpperCase(), password: 'SenhaSegura@123' }),
    });
    assert.equal(dupEmailRes.status, 409);

    const wrongPassRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'SenhaErrada' }),
    });
    assert.equal(wrongPassRes.status, 401);
    console.log('[OK] Cadastro, bloqueio de e-mail duplicado (409) e senha incorreta (401)');

    // 4. Login + /auth/me + /auth/logout
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'SenhaSegura@123' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const meRes = await fetch(`${baseUrl}/auth/me`, { headers: authHeaders });
    assert.equal(meRes.status, 200);
    assert.equal((await meRes.json()).usuario.email, testEmail);

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, { method: 'POST', headers: authHeaders });
    assert.equal(logoutRes.status, 200);
    console.log('[OK] Login, GET /auth/me e POST /auth/logout');

    // 5. Busca por nome, busca por SKU e paginação
    const searchBySku = await fetch(`${baseUrl}/products?search=KEE-CAM&page=1&limit=5`, { headers: authHeaders });
    assert.equal(searchBySku.status, 200);
    assert.equal((await searchBySku.json()).dados.length, 1);

    const searchByName = await fetch(`${baseUrl}/products?search=Camiseta&page=1&limit=5`, { headers: authHeaders });
    assert.equal(searchByName.status, 200);
    assert.equal((await searchByName.json()).dados.length >= 1, true);

    const page1 = await fetch(`${baseUrl}/products?page=1&limit=2`, { headers: authHeaders });
    const page2 = await fetch(`${baseUrl}/products?page=2&limit=2`, { headers: authHeaders });
    const p1Json = await page1.json();
    const p2Json = await page2.json();
    assert.equal(p1Json.dados.length, 2);
    assert.equal(p2Json.dados.length, 2);
    assert.notEqual(p1Json.dados[0].id, p2Json.dados[0].id);
    console.log('[OK] Busca por nome/SKU e paginação');

    // 6. Validações de produto (preço <= 0, qtd < 0, SKU duplicado)
    const zeroPriceRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Inválido', sku: 'INV-001', price: 0, quantity: 1 }),
    });
    assert.equal(zeroPriceRes.status, 400);

    const negQtyRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Inválido', sku: 'INV-002', price: 10, quantity: -1 }),
    });
    assert.equal(negQtyRes.status, 400);

    const dupSkuRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Dup', sku: 'KEE-CAM-001', price: 10, quantity: 1 }),
    });
    assert.equal(dupSkuRes.status, 409);

    const xssProdRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: '<script>alert(1)</script>',
        sku: 'XSS-001',
        price: 10,
        quantity: 1,
      }),
    });
    assert.equal(xssProdRes.status, 400);

    const honeypotRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bot Spam',
        email: `bot.${Date.now()}@spam.com`,
        password: 'Password123',
        website: 'http://spam.example.com',
      }),
    });
    assert.equal(honeypotRes.status, 400);
    console.log('[OK] Validações de preço > 0, quantidade >= 0, SKU único, anti-XSS e honeypot');

    // 7. Criar, editar todos os campos e consultar produto
    const uniqueSku = `TEST-JAQ-${Date.now()}`;
    const createProdRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Jaqueta Corta-Vento Teste',
        sku: uniqueSku,
        description: 'Produto temporário de teste',
        price: 199.9,
        quantity: 10,
      }),
    });
    assert.equal(createProdRes.status, 201);
    const createdProd = (await createProdRes.json()).dados;
    createdProductId = createdProd.id;

    const updateProdRes = await fetch(`${baseUrl}/products/${createdProductId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Jaqueta Corta-Vento Editada',
        sku: `${uniqueSku}-ED`,
        description: '',
        price: 219.9,
        quantity: 10,
      }),
    });
    assert.equal(updateProdRes.status, 200);
    const updatedProd = (await updateProdRes.json()).dados;
    assert.equal(updatedProd.name, 'Jaqueta Corta-Vento Editada');
    assert.equal(updatedProd.description, null);

    const dupUpdateSkuRes = await fetch(`${baseUrl}/products/${createdProductId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ sku: 'KEE-CAM-001' }),
    });
    assert.equal(dupUpdateSkuRes.status, 409);
    console.log('[OK] Criação, edição completa e bloqueio de SKU duplicado na edição');

    // 8. Estoque: ENTRADA, SAIDA, bloqueio acima do saldo (422), validação (400), filtros e log por produto
    const badStockRes = await fetch(`${baseUrl}/stocks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ productId: createdProductId, type: 'INVALIDO', quantity: 0 }),
    });
    assert.equal(badStockRes.status, 400);

    const entradaRes = await fetch(`${baseUrl}/stocks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ productId: createdProductId, type: 'ENTRADA', quantity: 5 }),
    });
    assert.equal(entradaRes.status, 201);
    assert.equal((await entradaRes.json()).produto.quantity, 15);

    const saidaRes = await fetch(`${baseUrl}/stocks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ productId: createdProductId, type: 'SAIDA', quantity: 4 }),
    });
    assert.equal(saidaRes.status, 201);
    assert.equal((await saidaRes.json()).produto.quantity, 11);

    const overSaidaRes = await fetch(`${baseUrl}/stocks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ productId: createdProductId, type: 'SAIDA', quantity: 99 }),
    });
    assert.equal(overSaidaRes.status, 422);

    const allStocksRes = await fetch(`${baseUrl}/stocks?productId=${createdProductId}&type=ENTRADA`, {
      headers: authHeaders,
    });
    assert.equal(allStocksRes.status, 200);
    assert.equal((await allStocksRes.json()).dados.length, 2);

    const logRes = await fetch(`${baseUrl}/stocks/product/${createdProductId}`, { headers: authHeaders });
    assert.equal(logRes.status, 200);
    const logJson = await logRes.json();
    assert.equal(logJson.dados.length, 3);
    assert.ok(logJson.dados[0].createdAt);
    assert.equal(logJson.dados[0].user.id, createdUserId);

    const notFoundLogRes = await fetch(`${baseUrl}/stocks/product/999999`, { headers: authHeaders });
    assert.equal(notFoundLogRes.status, 404);
    console.log('[OK] Movimentações ENTRADA/SAIDA, bloqueio 422, filtros e log por produto');

    // 9. Exclusão bloqueada quando há histórico (409) e permitida sem histórico (200)
    const delWithHistoryRes = await fetch(`${baseUrl}/products/${createdProductId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delWithHistoryRes.status, 409);

    const noStockProdRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Produto Sem Estoque',
        sku: `TEST-DEL-${Date.now()}`,
        price: 25.0,
        quantity: 0,
      }),
    });
    assert.equal(noStockProdRes.status, 201);
    createdProductNoStockId = (await noStockProdRes.json()).dados.id;

    const delRes = await fetch(`${baseUrl}/products/${createdProductNoStockId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delRes.status, 200);
    createdProductNoStockId = null;
    console.log('[OK] Exclusão protegida com histórico (409) e permitida sem histórico (200)');

    console.log('\n=== REVISÃO COMPLETA: TODOS OS TESTES PASSARAM SEM FALHAS! ===');
  } finally {
    if (createdProductNoStockId) {
      await prisma.product.deleteMany({ where: { id: createdProductNoStockId } });
    }
    if (createdProductId) {
      await prisma.stock.deleteMany({ where: { productId: createdProductId } });
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    if (createdUserId) {
      await prisma.user.deleteMany({ where: { id: createdUserId } });
    }
    await prisma.$disconnect();
    server.close();
  }
}

run().catch((err) => {
  console.error('\nERRO NO TESTE DO BACKEND:', err);
  process.exit(1);
});

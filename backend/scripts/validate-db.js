const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function expectError(label, fn) {
  let failed = false;
  try {
    await fn();
  } catch (err) {
    failed = true;
    console.log(`[OK] ${label} -> bloqueado conforme esperado (${err.code || err.message.split('\n')[0]})`);
  }
  assert.equal(failed, true, `FALHA: ${label} deveria ter sido rejeitado pelo banco!`);
}

async function main() {
  console.log('=== Etapa 6: Teste e Validação do Banco de Dados (inventory_management) ===\n');

  // 1. Validar configurações do schema no MySQL
  const [schemaInfo] = await prisma.$queryRaw`
    SELECT
      SCHEMA_NAME AS dbName,
      DEFAULT_CHARACTER_SET_NAME AS charset,
      DEFAULT_COLLATION_NAME AS collation,
      @@global.time_zone AS globalTz,
      @@session.time_zone AS sessionTz,
      @@default_storage_engine AS engine
    FROM information_schema.SCHEMATA
    WHERE SCHEMA_NAME = 'inventory_management'
  `;

  assert.equal(schemaInfo.dbName, 'inventory_management');
  assert.equal(schemaInfo.charset, 'utf8mb4');
  assert.equal(schemaInfo.collation, 'utf8mb4_0900_ai_ci');
  assert.equal(schemaInfo.globalTz, '+00:00');
  assert.equal(schemaInfo.engine, 'InnoDB');
  console.log('[OK] Banco inventory_management: InnoDB, utf8mb4, utf8mb4_0900_ai_ci, UTC (+00:00).');

  // 2. Validar Engine e Collation das 3 tabelas
  const tables = await prisma.$queryRaw`
    SELECT TABLE_NAME AS tableName, ENGINE AS engine, TABLE_COLLATION AS collation
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = 'inventory_management'
      AND TABLE_NAME IN ('users', 'products', 'stock')
    ORDER BY TABLE_NAME
  `;
  assert.equal(tables.length, 3);
  for (const tbl of tables) {
    assert.equal(tbl.engine, 'InnoDB', `Tabela ${tbl.tableName} deve usar InnoDB`);
    assert.equal(tbl.collation, 'utf8mb4_0900_ai_ci', `Tabela ${tbl.tableName} deve usar utf8mb4_0900_ai_ci`);
  }
  console.log('[OK] Tabelas users, products e stock usando InnoDB e utf8mb4_0900_ai_ci.');

  // 3. Validar tipos de colunas críticos (INT UNSIGNED, DATETIME(3), DECIMAL(12,2))
  const columns = await prisma.$queryRaw`
    SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName, COLUMN_TYPE AS columnType
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'inventory_management'
      AND TABLE_NAME IN ('users', 'products', 'stock')
  `;
  const colMap = new Map(columns.map((c) => [`${c.tableName}.${c.columnName}`, c.columnType.toLowerCase()]));

  for (const key of ['users.id', 'products.id', 'products.quantity', 'stock.id', 'stock.product_id', 'stock.user_id', 'stock.quantity']) {
    assert.equal(colMap.get(key), 'int unsigned', `${key} deve ser int unsigned`);
  }
  for (const key of ['users.created_at', 'users.updated_at', 'products.created_at', 'products.updated_at', 'stock.created_at']) {
    assert.equal(colMap.get(key), 'datetime(3)', `${key} deve ser datetime(3)`);
  }
  assert.equal(colMap.get('products.price'), 'decimal(12,2)', 'products.price deve ser decimal(12,2)');
  assert.equal(colMap.get('stock.type'), "enum('entrada','saida')", "stock.type deve ser enum('ENTRADA','SAIDA')");
  console.log('[OK] Tipos de colunas validados (int unsigned, datetime(3), decimal(12,2), enum).');

  // 4. Validar dados do seed e hashes bcrypt
  const users = await prisma.user.findMany();
  assert.equal(users.length >= 2, true, 'Deve haver ao menos 2 usuários no seed');
  for (const u of users) {
    assert.match(u.passwordHash, /^\$2[aby]\$\d{2}\$/, `Senha de ${u.email} deve estar em hash bcrypt`);
  }
  const admin = users.find((u) => u.email === 'admin@keener.com.br');
  assert.ok(admin, 'Usuário admin@keener.com.br deve existir');
  assert.equal(await bcrypt.compare('Keener@2026!', admin.passwordHash), true);
  console.log('[OK] Usuários do seed validados com hash bcrypt.');

  // 5. Validar consistência matemática entre products.quantity e log da tabela stock
  const products = await prisma.product.findMany({
    include: { stockMovements: true },
  });
  assert.equal(products.length >= 5, true, 'Deve haver ao menos 5 produtos no seed');
  for (const prod of products) {
    const expectedQty = prod.stockMovements.reduce((acc, m) => {
      return m.type === 'ENTRADA' ? acc + m.quantity : acc - m.quantity;
    }, 0);
    assert.equal(
      prod.quantity,
      expectedQty,
      `Saldo do produto ${prod.sku} (${prod.quantity}) diverge do log de estoque (${expectedQty})`
    );
  }
  console.log('[OK] Saldos de todos os produtos batem 100% com o log da tabela stock.');

  // 6. Testar restrições de integridade no MySQL (unicidade, CHECK e FK)
  await expectError('E-mail duplicado exato', () =>
    prisma.user.create({
      data: { name: 'Dup', email: 'admin@keener.com.br', passwordHash: 'x' },
    })
  );

  await expectError('E-mail duplicado case-insensitive', () =>
    prisma.user.create({
      data: { name: 'Dup2', email: 'ADMIN@KEENER.COM.BR', passwordHash: 'x' },
    })
  );

  await expectError('SKU duplicado', () =>
    prisma.product.create({
      data: { name: 'Dup SKU', sku: 'KEE-CAM-001', price: '10.00', quantity: 1 },
    })
  );

  await expectError('Preço igual a zero (CHECK price > 0)', () =>
    prisma.product.create({
      data: { name: 'Preço Zero', sku: 'TEST-ZERO-001', price: '0.00', quantity: 1 },
    })
  );

  await expectError('Preço negativo (CHECK price > 0)', () =>
    prisma.product.create({
      data: { name: 'Preço Negativo', sku: 'TEST-NEG-001', price: '-5.00', quantity: 1 },
    })
  );

  await expectError('Quantidade negativa em produto (INT UNSIGNED / CHECK)', () =>
    prisma.$executeRawUnsafe(
      `INSERT INTO products (name, sku, price, quantity, created_at, updated_at) VALUES ('Neg', 'TEST-QTD-NEG', 10.00, -1, NOW(3), NOW(3))`
    )
  );

  await expectError('Movimentação de estoque com quantidade zero (CHECK quantity > 0)', () =>
    prisma.stock.create({
      data: { productId: products[0].id, userId: admin.id, type: 'ENTRADA', quantity: 0 },
    })
  );

  await expectError('Movimentação com productId inexistente (FK)', () =>
    prisma.stock.create({
      data: { productId: 999999, userId: admin.id, type: 'ENTRADA', quantity: 1 },
    })
  );

  await expectError('Movimentação com userId inexistente (FK)', () =>
    prisma.stock.create({
      data: { productId: products[0].id, userId: 999999, type: 'ENTRADA', quantity: 1 },
    })
  );

  await expectError('Exclusão de produto com histórico (ON DELETE RESTRICT)', () =>
    prisma.product.delete({ where: { id: products[0].id } })
  );

  await expectError('Exclusão de usuário com histórico (ON DELETE RESTRICT)', () =>
    prisma.user.delete({ where: { id: admin.id } })
  );

  console.log('\n=== TODAS AS VALIDAÇÕES DO BANCO DE DADOS PASSARAM COM SUCESSO! ===');
}

main()
  .catch((err) => {
    console.error('\nERRO NA VALIDAÇÃO DO BANCO:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

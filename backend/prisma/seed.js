const { PrismaClient, StockMovementType } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

async function main() {
  console.log('Iniciando seed do banco de dados inventory_management...');

  const adminPasswordHash = await bcrypt.hash('Keener@2026!', SALT_ROUNDS);
  const operatorPasswordHash = await bcrypt.hash('Estoque@2026!', SALT_ROUNDS);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@keener.com.br' },
    update: {},
    create: {
      name: 'Administrador Keener',
      email: 'admin@keener.com.br',
      passwordHash: adminPasswordHash,
    },
  });

  const operatorUser = await prisma.user.upsert({
    where: { email: 'operador@keener.com.br' },
    update: {},
    create: {
      name: 'Operador de Estoque',
      email: 'operador@keener.com.br',
      passwordHash: operatorPasswordHash,
    },
  });

  const productsSeed = [
    {
      name: 'Camiseta Básica Algodão Branca',
      sku: 'KEE-CAM-001',
      description: 'Camiseta unissex 100% algodão fio 30.1 penteado.',
      price: '59.90',
      movements: [
        { type: StockMovementType.ENTRADA, quantity: 50, userId: adminUser.id },
        { type: StockMovementType.SAIDA, quantity: 12, userId: operatorUser.id },
      ],
    },
    {
      name: 'Calça Jeans Slim Azul',
      sku: 'KEE-CAL-002',
      description: 'Calça jeans masculina modelagem slim com elastano.',
      price: '149.90',
      movements: [
        { type: StockMovementType.ENTRADA, quantity: 30, userId: adminUser.id },
        { type: StockMovementType.SAIDA, quantity: 5, userId: operatorUser.id },
      ],
    },
    {
      name: 'Tênis Casual Urbano Preto',
      sku: 'KEE-TEN-003',
      description: 'Tênis casual em couro sintético com solado emborrachado.',
      price: '229.00',
      movements: [
        { type: StockMovementType.ENTRADA, quantity: 20, userId: adminUser.id },
        { type: StockMovementType.SAIDA, quantity: 4, userId: operatorUser.id },
      ],
    },
    {
      name: 'Mochila Executiva Impermeável',
      sku: 'KEE-MOC-004',
      description: 'Mochila para notebook de até 15,6 polegadas com zíper reforçado.',
      price: '189.50',
      movements: [
        { type: StockMovementType.ENTRADA, quantity: 15, userId: adminUser.id },
      ],
    },
    {
      name: 'Boné Aba Curva Sarja',
      sku: 'KEE-BON-005',
      description: null,
      price: '45.00',
      movements: [
        { type: StockMovementType.ENTRADA, quantity: 40, userId: operatorUser.id },
        { type: StockMovementType.SAIDA, quantity: 40, userId: operatorUser.id },
      ],
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const item of productsSeed) {
      const existingProduct = await tx.product.findUnique({
        where: { sku: item.sku },
      });

      if (existingProduct) {
        continue;
      }

      const finalQuantity = item.movements.reduce((total, mov) => {
        return mov.type === StockMovementType.ENTRADA
          ? total + mov.quantity
          : total - mov.quantity;
      }, 0);

      const createdProduct = await tx.product.create({
        data: {
          name: item.name,
          sku: item.sku,
          description: item.description,
          price: item.price,
          quantity: finalQuantity,
        },
      });

      await tx.stock.createMany({
        data: item.movements.map((mov) => ({
          productId: createdProduct.id,
          userId: mov.userId,
          type: mov.type,
          quantity: mov.quantity,
        })),
      });
    }
  });

  console.log('Seed concluído com sucesso!');
}

main()
  .catch((error) => {
    console.error('Erro ao executar seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

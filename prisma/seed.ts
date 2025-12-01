import { hash } from 'bcrypt';
import { invoices, customers, revenue, users } from '../app/lib/placeholder-data';
import { PrismaClient } from '../app/generated/prisma/client';

const prisma = new PrismaClient();

async function main() {    
 
  for (let i=0; i < users.length; i++)
    users[i].password = await hash(users[i].password, 10);

  await prisma.$connect();
  const [delUsers,insUsers,
	 delCustomers,insCustomers,
	 delInvoices,insInvoices,
	 delRevenue,insRevenue] = await prisma.$transaction([
    prisma.users.deleteMany({}),
    prisma.users.createMany({
      data: users,
      skipDuplicates: true,
    }),
    prisma.customers.deleteMany({}),
    prisma.customers.createMany({
      data: customers,
      skipDuplicates: true,
    }),
    prisma.invoices.deleteMany({}),
    prisma.invoices.createMany({
      data: invoices,
      skipDuplicates: true,
    }),
    prisma.revenue.deleteMany({}),
    prisma.revenue.createMany({
      data: revenue,
      skipDuplicates: true,
    }),
  ]);
  //await prisma.$disconnect();
  
  console.log('Users deleted:',delUsers.count, 'and inserted:',insUsers.count);  
  console.log('Customers deleted:',delCustomers.count, 'and inserted:',insCustomers.count);
  console.log('Invoices deleted:',delInvoices.count, 'and inserted:', insInvoices.count);  
  console.log('Revenue deleted:',delRevenue.count, 'and inserted:', insRevenue.count);  
}


main()
  .then(async () => {    
    console.log('Database seeded successfully!');
  })
  .catch(async (e) => {
    console.error(e);    
    process.exit(1);
  })
  .finally(async () => {
   await prisma.$disconnect();
   console.log('Prisma client disconnected!');
  })

import prisma from '@/lib/prisma';

import {
  RawCount,
  CustomerField,
  CustomersTableType,
  FormattedCustomersTable,
  InvoiceForm,
  InvoicesTable,
  LatestInvoiceRaw,
  LatestInvoice,
  User,
  Revenue,
} from './definitions';
import { formatCurrency } from './utils';

export async function fetchRevenue() {
  try {
    await prisma.$connect();
    const result = await prisma.revenue.findMany();    
    await prisma.$disconnect();       
    return result as Revenue[];    
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch revenue data.');
  }
}

export async function fetchLatestInvoices() {
  try {
    await prisma.$connect();
    const invoices = await prisma.$queryRaw<LatestInvoiceRaw[]>`select i.amount, c.name, c.image_url, c.email, i.id 
						from invoices i, customers c 
						where i.customer_id = c.id 
						order by i.date desc limit 5;`;
    await prisma.$disconnect();
    
    const latestInvoices = invoices.map((invoice) => ({    
      ...invoice,
      amount: formatCurrency(invoice.amount),    //DM amount / 100 and change from number to String
    }));        
    return latestInvoices as LatestInvoice[];
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch the latest invoices.');
  }
}

export async function fetchCardData() {
  try {        
    await prisma.$connect();
    const [numberOfInvoices,numberOfCustomers,countPaid,countPending] = await prisma.$transaction([
      prisma.invoices.count(),
      prisma.customers.count(),
      prisma.invoices.aggregate({
        where: {
          status: 'paid',
        },
        _sum: {
          amount: true,
        },
      }),
      prisma.invoices.aggregate({
        where: {
          status: 'pending',
        },
        _sum: {
          amount: true,
        },
      }),
    ]);
    await prisma.$disconnect();      
                
    //await client.connect();
    //const invoiceCountPromise = await client.query(`select count(*) from invoices`);
    //const customerCountPromise = await client.query(`select count(*) from customers`);     
    //await client.end();    
    //const data = await Promise.all([
    //  invoiceCountPromise,
    //  customerCountPromise,        
    //]);
    //const numberOfInvoices = Number(data[0].rows[0].count ?? '0');
    //const numberOfCustomers = Number(data[1].rows[0].count ?? '0');
         
    const totalPaidInvoices = formatCurrency(countPaid._sum.amount ?? 0);
    const totalPendingInvoices = formatCurrency(countPending._sum.amount ?? 0);     
     
    return {
      numberOfCustomers,
      numberOfInvoices,
      totalPaidInvoices,
      totalPendingInvoices,
    };
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch card data.');
  }
}

const ITEMS_PER_PAGE = 6;
export async function fetchFilteredInvoices(
  query: string,
  currentPage: number,
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;
  try { 
    await prisma.$connect();
    const invoicesRaw = await prisma.$queryRaw<InvoicesTable[]>`select i.id, i.customer_id,
                                                c.name, c.email, c.image_url, i.date, i.amount, i.status
                                                from invoices i, customers c
                                                where i.customer_id = c.id
                                                and (c.name ilike ${`%${query}%`}
						or c.email ilike ${`%${query}%`}
                                                or i.amount::text ilike ${`%${query}%`}
						or i.date::text ilike ${`%${query}%`}
						or i.status ilike ${`%${query}%`})	
                                                order by i.date desc
						limit ${ITEMS_PER_PAGE} offset ${offset}`;
    await prisma.$disconnect();    

    return invoicesRaw as InvoicesTable[];    
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoices.');
  }
}

export async function fetchInvoicesPages(query: string) {  
  try {
    await prisma.$connect();
    const countRaw = await prisma.$queryRaw<RawCount[]>`select count (*)
                                                from invoices i, customers c
                                                where i.customer_id = c.id
                                                and (c.name ilike ${`%${query}%`} 
						or c.email ilike ${`%${query}%`}
						or i.amount::text ilike ${`%${query}%`}
						or i.date::text ilike ${`%${query}%`}
						or i.status::text ilike ${`%${query}%`});`;
    await prisma.$disconnect();    

    const totalPages = Math.ceil(Number(countRaw[0].count) / ITEMS_PER_PAGE);    
    return totalPages as number;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch total number of invoices.');
  }
}

export async function fetchInvoiceById(id: string) {
  try {    
    await prisma.$connect;    
    const invoice = await prisma.invoices.findUnique({
      select:{
        id: true,
        customer_id: true,
        amount: true,
        status: true,
      }, 
      where: {
        id: id,
      },
    });
    await prisma.$disconnect;
    if (invoice)
       invoice.amount /= 100; //Convert amount from cents to dollars           
    return invoice as InvoiceForm;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoice.');
  }
}

export async function fetchCustomers() {
  try {    
    await prisma.$connect;
    const customers = await prisma.customers.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
    await prisma.$disconnect;
    return customers as CustomerField[];
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch all customers.');
  }
}

export async function fetchFilteredCustomers(query: string) {
  try {    
    await prisma.$connect();
    const customersRaw = await prisma.$queryRaw<CustomersTableType[]>`select c.id, c.name, c.email, c.image_url,
						count (i.id) as total_invoices,
						sum(case when i.status = 'pending' then i.amount else 0 end) as total_pending,
						sum(case when i.status = 'paid' then i.amount else 0 end) as total_paid		
                                                from invoices i, customers c
                                                where c.id = i.customer_id
						and (c.name ilike ${`%${query}%`} or c.email ilike ${`%${query}%`})	
						group by c.id, c.name, c.email, c.image_url	
                                                order by c.name asc;`;
    await prisma.$disconnect();

    const customers = customersRaw.map((customer) => ({
      ...customer,
      total_invoices: Number(customer.total_invoices),	
      total_pending: formatCurrency(Number(customer.total_pending)),
      total_paid: formatCurrency(Number(customer.total_paid)),
    }));     

    return customers as FormattedCustomersTable[];
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch customer table.');
  }
}

export async function getUser(email: string) {
  try {        
    await prisma.$connect;    
    const user = await prisma.users.findUnique({
      where: {        
        email: email,
      },
    });
    await prisma.$disconnect;
    console.log('user=',user);
    return user as User;
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}

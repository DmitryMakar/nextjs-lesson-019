import Form from '@/app/ui/invoices/edit-form';
import Breadcrumbs from '@/app/ui/invoices/breadcrumbs';
import { fetchInvoiceById, fetchCustomers } from '@/app/lib/data';
import { notFound } from 'next/navigation'

import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Edit Invoice',
};
 
export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const id = params.id;                              //DM get invoice id from the page paraams
  const [invoice, customers] = await Promise.all([   //DM fetch the invoice and customers in parallel
    fetchInvoiceById(id),                            //DM Fetch the invoice # id       
    fetchCustomers(),                                //DM Fetch customer names for the dropdown list
  ]);

  if (!invoice) {
    notFound();
  }

  return (
    <main>
      <Breadcrumbs
        breadcrumbs={[
          { label: 'Invoices', href: '/dashboard/invoices' },
          {
            label: 'Edit Invoice',
            href: `/dashboard/invoices/${id}/edit`,
            active: true,
          },
        ]}
      />
      <Form invoice={invoice} customers={customers} />
    </main>
  );
}

'use server';

import { signIn } from '@/auth';
import { AuthError } from 'next-auth';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import prisma from '@/lib/prisma';

const FormSchema = z.object({         //DM Zod data validation object
  id: z.string(),
  customerId: z.string({
    invalid_type_error: 'Please select a customer.',
  }),
  amount: z.coerce
    .number()
    .gt(0, { message: 'Please enter an amount greater than $0.' }), //DM Change it from String to number >0
  status: z.enum(['pending', 'paid'], {
    invalid_type_error: 'Please select an invoice status.',
  }),
  date: z.string(),
});

const CreateInvoice = FormSchema.omit({ id: true, date: true }); //DM id and date omitted
const UpdateInvoice = FormSchema.omit({ id: true, date: true }); //DM id and date omitted 

export type State = {
  errors?: {
    customerId?: string[];
    amount?: string[];
    status?: string[];
  };
  message?: string | null;
};



export async function createInvoice(prevState: State, formData: FormData) {
  
  // Validate form fields using Zod
  const validatedFields = CreateInvoice.safeParse({  
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });

  // If form validation fails, return errors early. Otherwise, continue.
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Create Invoice.',
    };
  }
    
  // Prepare data for insertion into the database
  const { customerId, amount, status } = validatedFields.data;
  const amountInCents = amount * 100;                   //DM Calculate the  amount in cents 
  //const date = new Date().toISOString().split('T')[0];  //DM Invoice date as YYYY-MM-DD
  const date = new Date().toISOString();    
  
  //insert data into the DB
  try {         
    await prisma.$connect();
    await prisma.invoices.create({
      data: {
        customer_id: customerId,
        amount: amountInCents,
        status: status,
        date: date,
      },
    });
    await prisma.$disconnect();     
        
  } catch (error) {    
    return {
      message: 'Database Error:'+ error +': Failed to Create Invoice',
    };
  }
  //clear the cache and redirect the user
  revalidatePath('/dashboard/invoices'); //DM  DB updated, thus the path revalidated to fetch fresh data from server
  redirect('/dashboard/invoices');       //DM redirect the user back to the invoices page from the form
}



export async function updateInvoice(id: string, prevState: State, formData: FormData) {
  const validatedFields = UpdateInvoice.safeParse({  
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });
 
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Update Invoice.',
    };
  }

  console.log('validatedFields:', validatedFields) 

  const { customerId, amount, status } = validatedFields.data;
  const amountInCents = amount * 100;
 
  try {
    await prisma.$connect();
    await prisma.invoices.update({
      where: {
        id: id, 
      },
      data: {
        customer_id: customerId,
        amount: amountInCents,
        status: status,        
      },
    });
    await prisma.$disconnect(); 
        
  } catch (error) {    
    console.error(error);
  } 
  revalidatePath('/dashboard/invoices');
  redirect('/dashboard/invoices');
}



export async function deleteInvoice(id: string) { 
  try {
    await prisma.$connect();
    await prisma.invoices.delete({
      where: {
        id: id,
      },
    });
    await prisma.$disconnect();     
        
  } catch (error) {
    console.error('Database Error:', error);    
  }  
  revalidatePath('/dashboard/invoices'); //DM initiate a new server request and re-render the invoice table
  redirect('/dashboard/invoices');
}




export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    await signIn('credentials', formData);
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case 'CredentialsSignin':
          return 'Invalid credentials.';
        default:
          return 'Something went wrong.';
      }
    }
    throw error;
  }
}

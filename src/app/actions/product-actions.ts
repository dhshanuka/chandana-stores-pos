'use server';

import prisma from '@/lib/db';
import { productSchema } from '@/lib/schemas';
import { revalidatePath } from 'next/cache';

export async function getProducts() {
  try {
    return await prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
    });
  } catch (error) {
    console.error('Failed to fetch products:', error);
    throw new Error('Failed to fetch products');
  }
}

export async function createProduct(formData: any) {
  const result = productSchema.safeParse(formData);
  if (!result.success) {
    return { success: false, errors: result.error.flatten().fieldErrors };
  }

  try {
    const product = await prisma.product.create({
      data: result.data,
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true, product };
  } catch (error) {
    console.error('Failed to create product:', error);
    return { success: false, error: 'Database error. Failed to create product.' };
  }
}

export async function updateProduct(id: string, formData: any) {
  const result = productSchema.safeParse(formData);
  if (!result.success) {
    return { success: false, errors: result.error.flatten().fieldErrors };
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data: result.data,
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true, product };
  } catch (error) {
    console.error('Failed to update product:', error);
    return { success: false, error: 'Database error. Failed to update product.' };
  }
}

export async function deleteProduct(id: string) {
  try {
    await prisma.product.delete({
      where: { id },
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete product:', error);
    return { success: false, error: 'Database error. Failed to delete product.' };
  }
}

export async function checkoutCart(items: { id: string; type: 'product' | 'service'; quantity: number }[]) {
  try {
    // Process items in a transaction to ensure atomic stock decrementing
    await prisma.$transaction(async (tx) => {
      for (const item of items) {
        if (item.type === 'product') {
          const product = await tx.product.findUnique({
            where: { id: item.id },
          });

          if (!product) {
            throw new Error(`Product not found`);
          }

          if (product.stock_quantity < item.quantity) {
            throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock_quantity}, Requested: ${item.quantity}`);
          }

          await tx.product.update({
            where: { id: item.id },
            data: {
              stock_quantity: product.stock_quantity - item.quantity,
            },
          });
        }
      }
    });

    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true };
  } catch (error: any) {
    console.error('Checkout failed:', error);
    return { success: false, error: error.message || 'Checkout failed' };
  }
}

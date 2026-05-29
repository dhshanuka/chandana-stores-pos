'use server';

import prisma from '@/lib/db';
import { serviceSchema } from '@/lib/schemas';
import { revalidatePath } from 'next/cache';

export async function getServices() {
  try {
    return await prisma.service.findMany({
      orderBy: { createdAt: 'desc' },
    });
  } catch (error) {
    console.error('Failed to fetch services:', error);
    throw new Error('Failed to fetch services');
  }
}

export async function createService(formData: any) {
  const result = serviceSchema.safeParse(formData);
  if (!result.success) {
    return { success: false, errors: result.error.flatten().fieldErrors };
  }

  try {
    const service = await prisma.service.create({
      data: result.data,
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true, service };
  } catch (error) {
    console.error('Failed to create service:', error);
    return { success: false, error: 'Database error. Failed to create service.' };
  }
}

export async function updateService(id: string, formData: any) {
  const result = serviceSchema.safeParse(formData);
  if (!result.success) {
    return { success: false, errors: result.error.flatten().fieldErrors };
  }

  try {
    const service = await prisma.service.update({
      where: { id },
      data: result.data,
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true, service };
  } catch (error) {
    console.error('Failed to update service:', error);
    return { success: false, error: 'Database error. Failed to update service.' };
  }
}

export async function deleteService(id: string) {
  try {
    await prisma.service.delete({
      where: { id },
    });
    revalidatePath('/');
    revalidatePath('/admin');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete service:', error);
    return { success: false, error: 'Database error. Failed to delete service.' };
  }
}

'use server';

import { cookies } from 'next/headers';

export async function verifyAdminPIN(pin: string) {
  const correctPIN = process.env.ADMIN_PIN || '1234';
  if (pin === correctPIN) {
    // Set a secure cookie for 1 day
    const cookieStore = await cookies();
    cookieStore.set('admin_authenticated', 'true', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24, // 1 day
      path: '/',
    });
    return { success: true };
  }
  return { success: false, error: 'Incorrect Admin PIN code.' };
}

export async function logoutAdmin() {
  const cookieStore = await cookies();
  cookieStore.delete('admin_authenticated');
  return { success: true };
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  return cookieStore.get('admin_authenticated')?.value === 'true';
}

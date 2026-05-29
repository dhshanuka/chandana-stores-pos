import { isAdminAuthenticated } from '@/app/actions/admin-actions';
import prisma from '@/lib/db';
import AdminDashboardClient from '@/components/admin/AdminDashboardClient';
import AdminPinScreen from '@/components/admin/AdminPinScreen';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return <AdminPinScreen />;
  }

  // Fetch all products and services
  const products = await prisma.product.findMany({
    orderBy: { name: 'asc' },
  });

  const services = await prisma.service.findMany({
    orderBy: { name: 'asc' },
  });

  return (
    <AdminDashboardClient initialProducts={products} initialServices={services} />
  );
}

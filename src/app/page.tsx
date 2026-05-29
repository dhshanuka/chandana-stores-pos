import prisma from '@/lib/db';
import POSWorkspace from '@/components/pos/POSWorkspace';

// Force dynamic rendering to query live database updates
export const dynamic = 'force-dynamic';

export default async function Home() {
  const products = await prisma.product.findMany({
    orderBy: { name: 'asc' },
  });

  const services = await prisma.service.findMany({
    orderBy: { name: 'asc' },
  });

  return (
    <POSWorkspace initialProducts={products} initialServices={services} />
  );
}

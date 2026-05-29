import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import path from 'path';

const prismaClientSingleton = () => {
  // Force resolving dev.db to the prisma directory
  // This matches where Prisma CLI pushes schemas and guarantees both connect to the same file.
  const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');
  const url = `file:${dbPath}`;
  
  const adapter = new PrismaLibSql({ url });
  
  return new PrismaClient({ adapter });
};

declare global {
  var prisma: undefined | ReturnType<typeof prismaClientSingleton>;
}

const prisma = globalThis.prisma ?? prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== 'production') globalThis.prisma = prisma;

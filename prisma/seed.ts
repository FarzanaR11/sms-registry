/** CLI entry: `npm run db:seed`. The data itself lives in src/lib/demo/seed.ts (shared with the in-app reset). */
import { PrismaClient } from "@prisma/client";
import { seedDemo } from "../src/lib/demo/seed";

const prisma = new PrismaClient();

seedDemo(prisma, console.log)
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

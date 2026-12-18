import { PrismaClient } from "@prisma/client";
import { runOverdueTaskDetection } from "../src/lib/overdue-detector";

const prisma = new PrismaClient();

async function main() {
  const result = await runOverdueTaskDetection(prisma);
  console.log(
    JSON.stringify({
      status: "ok",
      ...result,
    }),
  );
}

main()
  .catch((error) => {
    console.error("Failed to run overdue task detection:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

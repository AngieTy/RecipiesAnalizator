import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Faza rdzenia działa bez auth — wszystkie przepisy należą do jednego seedowanego
// użytkownika (id=1). Gdy wejdzie JWT, ten seed zostaje, a userId zacznie pochodzić
// z tokenu (patrz backend/src/auth.ts → CURRENT_USER_ID).
async function main() {
  const user = await prisma.user.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, email: "angelikatyburska@gmail.com", name: "Angelika" },
  });
  console.log("Seeded default user:", user);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });

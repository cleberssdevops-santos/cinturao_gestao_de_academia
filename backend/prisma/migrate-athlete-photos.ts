import { PrismaClient } from '@prisma/client';
import { IMAGE_MIME_TYPES, saveDataUrl } from '../src/utils/uploads';

const prisma = new PrismaClient();

async function main() {
  const athletes = await prisma.athlete.findMany({
    where: { photoUrl: { startsWith: 'data:' } },
    select: { id: true, photoUrl: true },
  });

  let migrated = 0;
  let skipped = 0;

  for (const athlete of athletes) {
    const result = saveDataUrl(athlete.photoUrl as string, 'athletes', IMAGE_MIME_TYPES);
    if (!result.ok) {
      skipped += 1;
      console.warn(`Atleta ${athlete.id} ignorado: ${result.error}`);
      continue;
    }
    await prisma.athlete.update({
      where: { id: athlete.id },
      data: { photoUrl: result.file.url },
    });
    migrated += 1;
  }

  console.log(`Fotos migradas: ${migrated}. Ignoradas: ${skipped}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

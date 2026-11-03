import { masterPrisma } from '../services/platform-api/src/db';
import { cmsMediaStorage } from '../services/platform-api/src/services/cmsMediaStorage';

async function main() {
  if (!cmsMediaStorage.isConfigured()) {
    throw new Error('Configure MINIO_ENDPOINT, MINIO_ACCESS_KEY, and MINIO_SECRET_KEY before migrating CMS media');
  }
  const apply = process.argv.includes('--apply');
  const remaining = () => masterPrisma.cmsMediaAsset.count({
    where: { storageKey: null, data: { not: null } },
  });
  const count = await remaining();
  if (!apply) {
    console.log(`Dry run: ${count} CMS media assets are still stored in the database. Re-run with --apply to move them to MinIO.`);
    return;
  }
  let migrated = 0;
  while (true) {
    const asset = await masterPrisma.cmsMediaAsset.findFirst({
      where: { storageKey: null, data: { not: null } },
      select: { id: true, filename: true, mimeType: true, data: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (!asset) break;
    if (!asset.data) throw new Error(`Asset ${asset.id} is missing its database backup bytes`);
    const storageKey = `cms/${asset.id}`;
    await cmsMediaStorage.put(storageKey, asset.filename, asset.mimeType, Buffer.from(asset.data));
    await masterPrisma.cmsMediaAsset.update({
      where: { id: asset.id },
      data: { storageKey, data: null },
    });
    migrated += 1;
  }
  console.log(`Moved ${migrated} CMS media assets to MinIO.`);
}

main()
  .catch((error) => {
    console.error('[cms-media-migration] Migration stopped. Existing database media remains available for retry.');
    console.error(error instanceof Error ? error.message : 'Unknown migration error');
    process.exitCode = 1;
  })
  .finally(async () => {
    await masterPrisma.$disconnect();
  });

import './env';
import bcrypt from 'bcryptjs';
import { db, schema } from '../lib/db';
import { DEFAULT_PHASES } from '../lib/progress';

async function main() {
  const existing = await db.query.users.findFirst();
  if (existing) {
    console.log('Database already has users, skipping seed.');
    return;
  }
  const [company] = await db.insert(schema.companies).values({ name: 'Your Construction Co.' }).returning();
  await db.insert(schema.users).values({
    companyId: company.id,
    name: 'Project Manager',
    email: 'aflahtest@gmail.com',
    passwordHash: await bcrypt.hash('Aflah@0007', 10),
    role: 'ADMIN',
  });
  const [site] = await db.insert(schema.sites).values({
    companyId: company.id,
    name: 'Palm Residence Lot',
    address: '12 Palm Street',
  }).returning();
  const [project] = await db.insert(schema.projects).values({
    companyId: company.id,
    siteId: site.id,
    name: 'Palm Residence',
    clientName: 'Sample Client',
    clientEmail: 'client@example.com',
    status: 'ACTIVE',
    startDate: new Date(),
  }).returning();
  await db.insert(schema.phases).values(
    DEFAULT_PHASES.map((name, i) => ({
      projectId: project.id,
      name,
      position: i,
      status: (i === 0 ? 'COMPLETED' : i === 1 ? 'IN_PROGRESS' : 'NOT_STARTED') as 'COMPLETED' | 'IN_PROGRESS' | 'NOT_STARTED',
    })),
  );
  console.log('Seeded. Login: admin@example.com / changeme123 (change this password!)');
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });

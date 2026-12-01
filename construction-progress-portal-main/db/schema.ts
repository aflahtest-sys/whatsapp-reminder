import { relations } from 'drizzle-orm';
import { pgEnum, pgTable, text, integer, timestamp, primaryKey, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { createId } from '../lib/id';

export const mediaKindEnum = pgEnum('media_kind', ['IMAGE', 'VIDEO']);
export const roleEnum = pgEnum('role', ['ADMIN', 'SITE_ENGINEER']);
export const projectStatusEnum = pgEnum('project_status', ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']);
export const phaseStatusEnum = pgEnum('phase_status', ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);

const id = () => text('id').primaryKey().$defaultFn(createId);
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

// One row per construction company; white-label settings live here.
export const companies = pgTable('companies', {
  id: id(),
  name: text('name').notNull(),
  logoUrl: text('logo_url'),
  primaryColor: text('primary_color').notNull().default('#1e293b'),
  accentColor: text('accent_color').notNull().default('#f59e0b'),
  createdAt: createdAt(),
});

export const users = pgTable('users', {
  id: id(),
  companyId: text('company_id').notNull().references(() => companies.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull(),
  createdAt: createdAt(),
});

export const sites = pgTable('sites', {
  id: id(),
  companyId: text('company_id').notNull().references(() => companies.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  address: text('address'),
  createdAt: createdAt(),
});

// Which site engineers work on which site.
export const siteAssignments = pgTable(
  'site_assignments',
  {
    siteId: text('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.siteId, t.userId] }) }),
);

export const projects = pgTable(
  'projects',
  {
    id: id(),
    companyId: text('company_id').notNull().references(() => companies.id, { onDelete: 'cascade' }),
    siteId: text('site_id').references(() => sites.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    clientName: text('client_name').notNull(),
    clientEmail: text('client_email'),
    clientPhone: text('client_phone'),
    description: text('description'),
    status: projectStatusEnum('status').notNull().default('PLANNING'),
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ companyIdx: index('projects_company_idx').on(t.companyId) }),
);

// Master timeline: ordered milestones, editable only by the PM.
export const phases = pgTable(
  'phases',
  {
    id: id(),
    projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull(),
    status: phaseStatusEnum('status').notNull().default('NOT_STARTED'),
    weight: integer('weight').notNull().default(1), // relative size for completion %
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => ({ projectIdx: index('phases_project_idx').on(t.projectId, t.position) }),
);

export const companiesRelations = relations(companies, ({ many }) => ({
  users: many(users),
  sites: many(sites),
  projects: many(projects),
}));
export const usersRelations = relations(users, ({ one }) => ({
  company: one(companies, { fields: [users.companyId], references: [companies.id] }),
}));
export const sitesRelations = relations(sites, ({ many }) => ({ projects: many(projects) }));
export const projectsRelations = relations(projects, ({ one, many }) => ({
  company: one(companies, { fields: [projects.companyId], references: [companies.id] }),
  site: one(sites, { fields: [projects.siteId], references: [sites.id] }),
  phases: many(phases),
}));
export const phasesRelations = relations(phases, ({ one }) => ({
  project: one(projects, { fields: [phases.projectId], references: [projects.id] }),
}));

export type Company = typeof companies.$inferSelect;
export type User = typeof users.$inferSelect;
export type Site = typeof sites.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Phase = typeof phases.$inferSelect;

// Pending site-engineer invitations. Only a hash of the token is stored.
export const invites = pgTable('invites', {
  id: id(),
  companyId: text('company_id').notNull().references(() => companies.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  siteIds: text('site_ids').array().notNull().default([]),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
});

// A field update (note + optional media) posted by a site engineer to a project feed.
export const updates = pgTable(
  'updates',
  {
    id: id(),
    projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
    authorId: text('author_id').references(() => users.id, { onDelete: 'set null' }),
    phaseId: text('phase_id').references(() => phases.id, { onDelete: 'set null' }),
    note: text('note'),
    clientRequestId: text('client_request_id'), // idempotency key for offline retries
    createdAt: createdAt(),
  },
  (t) => ({
    projectIdx: index('updates_project_idx').on(t.projectId, t.createdAt),
    reqIdx: uniqueIndex('updates_client_request_idx').on(t.authorId, t.clientRequestId),
  }),
);

export const media = pgTable(
  'media',
  {
    id: id(),
    updateId: text('update_id').notNull().references(() => updates.id, { onDelete: 'cascade' }),
    kind: mediaKindEnum('kind').notNull(),
    mime: text('mime').notNull(),
    size: integer('size').notNull(),
    storageKey: text('storage_key').notNull(),
    createdAt: createdAt(),
  },
  (t) => ({ updateIdx: index('media_update_idx').on(t.updateId) }),
);

// Passwordless client access. Token is shown once; only its hash is stored.
export const clientLinks = pgTable(
  'client_links',
  {
    id: id(),
    projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
    label: text('label').notNull().default('Client'),
    tokenHash: text('token_hash').notNull().unique(),
    tokenEnc: text('token_enc'), // encrypted token so the PM can re-display the link
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => ({ projectIdx: index('client_links_project_idx').on(t.projectId) }),
);

export const updatesRelations = relations(updates, ({ one, many }) => ({
  project: one(projects, { fields: [updates.projectId], references: [projects.id] }),
  author: one(users, { fields: [updates.authorId], references: [users.id] }),
  phase: one(phases, { fields: [updates.phaseId], references: [phases.id] }),
  media: many(media),
}));
export const mediaRelations = relations(media, ({ one }) => ({
  update: one(updates, { fields: [media.updateId], references: [updates.id] }),
}));
export const clientLinksRelations = relations(clientLinks, ({ one }) => ({
  project: one(projects, { fields: [clientLinks.projectId], references: [projects.id] }),
}));

export type Update = typeof updates.$inferSelect;
export type Media = typeof media.$inferSelect;
export type ClientLink = typeof clientLinks.$inferSelect;

import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const posts = sqliteTable(
  "posts",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    body: text("body").notNull(),
    coverMediaId: text("cover_media_id"),
    status: text("status", { enum: ["draft", "published", "archived"] }).notNull().default("draft"),
    authorEmail: text("author_email").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    publishedAt: integer("published_at"),
  },
  (table) => [
    uniqueIndex("posts_slug_unique").on(table.slug),
    index("posts_status_published_idx").on(table.status, table.publishedAt),
    index("posts_cover_media_idx").on(table.coverMediaId),
  ],
);

export const comments = sqliteTable(
  "comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    authorEmail: text("author_email").notNull(),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
    noticeVersion: text("notice_version").notNull(),
    consentAt: integer("consent_at").notNull(),
    retentionUntil: integer("retention_until").notNull(),
    createdAt: integer("created_at").notNull(),
    moderatedAt: integer("moderated_at"),
    moderatedBy: text("moderated_by"),
  },
  (table) => [
    index("comments_post_status_idx").on(table.postId, table.status, table.createdAt),
    index("comments_status_created_idx").on(table.status, table.createdAt),
    index("comments_retention_idx").on(table.retentionUntil),
  ],
);

export const contactRequests = sqliteTable(
  "contact_requests",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["suggestion", "collaboration", "citizen_report", "complaint", "idea"] }).notNull(),
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    institution: text("institution"),
    message: text("message").notNull(),
    detailsJson: text("details_json"),
    referenceCode: text("reference_code"),
    consentAt: integer("consent_at"),
    noticeVersion: text("notice_version").notNull(),
    retentionUntil: integer("retention_until").notNull(),
    status: text("status", { enum: ["new", "in_review", "closed"] }).notNull().default("new"),
    assignedTo: text("assigned_to"),
    updatedAt: integer("updated_at"),
    closedAt: integer("closed_at"),
    handledBy: text("handled_by"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("contact_status_created_idx").on(table.status, table.createdAt),
    index("contact_retention_idx").on(table.retentionUntil),
    uniqueIndex("contact_reference_code_unique").on(table.referenceCode),
  ],
);

export const userRoles = sqliteTable("user_roles", {
  email: text("email").primaryKey(),
  role: text("role", { enum: ["admin", "editor", "moderator"] }).notNull(),
  createdAt: integer("created_at").notNull(),
  createdBy: text("created_by").notNull(),
  updatedAt: integer("updated_at"),
  updatedBy: text("updated_by"),
  revokedAt: integer("revoked_at"),
  revokedBy: text("revoked_by"),
});

export const media = sqliteTable(
  "media",
  {
    id: text("id").primaryKey(),
    objectKey: text("object_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    altText: text("alt_text").notNull(),
    visibility: text("visibility", { enum: ["private", "public"] }).notNull().default("private"),
    uploadedBy: text("uploaded_by").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull().default(0),
  },
  (table) => [
    uniqueIndex("media_object_key_unique").on(table.objectKey),
    index("media_visibility_idx").on(table.visibility, table.createdAt),
  ],
);

export const mediaUploads = sqliteTable("media_uploads", {
  id: text("id").primaryKey(),
  objectKey: text("object_key").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, table => [uniqueIndex("media_upload_object_key_unique").on(table.objectKey), index("media_upload_expiry_idx").on(table.expiresAt)]);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorEmail: text("actor_email").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    metadataJson: text("metadata_json"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("audit_created_idx").on(table.createdAt),
    index("audit_entity_created_idx").on(table.entityType, table.entityId, table.createdAt),
  ],
);

export const rateLimits = sqliteTable(
  "rate_limits",
  {
    id: text("id").primaryKey(),
    scope: text("scope").notNull(),
    identityHash: text("identity_hash").notNull(),
    windowStartedAt: integer("window_started_at").notNull(),
    count: integer("count").notNull().default(1),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [
    index("rate_limits_expiry_idx").on(table.expiresAt),
    uniqueIndex("rate_limits_scope_identity_window_unique").on(table.scope, table.identityHash, table.windowStartedAt),
  ],
);

export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  startsAt: integer("starts_at").notNull(),
  endsAt: integer("ends_at").notNull(),
  registrationUrl: text("registration_url"),
  status: text("status", { enum: ["draft", "published", "cancelled"] }).notNull().default("draft"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [index("activities_status_start_idx").on(table.status, table.startsAt)]);

export const siteSettings = sqliteTable("site_settings", {
  id: text("id").primaryKey(),
  valuesJson: text("values_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
});

export const requestEntries = sqliteTable("request_entries", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull().references(() => contactRequests.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["note", "response_draft"] }).notNull(),
  body: text("body").notNull(),
  actorEmail: text("actor_email").notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [index("request_entries_request_created_idx").on(table.requestId, table.createdAt)]);

export const membershipApplications = sqliteTable("membership_applications", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  name: text("name").notNull(),
  commission: text("commission").notNull(),
  note: text("note").notNull().default(""),
  profileJson: text("profile_json").notNull().default("{}"),
  referenceCode: text("reference_code").notNull(),
  status: text("status", { enum: ["submitted", "in_review", "accepted", "closed", "withdrawn"] }).notNull().default("submitted"),
  noticeVersion: text("notice_version").notNull(),
  noticeSnapshot: text("notice_snapshot").notNull(),
  consentText: text("consent_text").notNull(),
  consentAt: integer("consent_at").notNull(),
  adultSelfDeclared: integer("adult_self_declared", { mode: "boolean" }).notNull(),
  retentionUntil: integer("retention_until").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  uniqueIndex("membership_reference_unique").on(table.referenceCode),
  uniqueIndex("membership_active_owner_unique").on(table.ownerEmail).where(sql`${table.status} IN ('submitted','in_review','accepted')`),
  index("membership_owner_created_idx").on(table.ownerEmail, table.createdAt),
  index("membership_status_created_idx").on(table.status, table.createdAt),
  index("membership_retention_idx").on(table.retentionUntil),
]);

export const membershipEvents = sqliteTable("membership_events", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull().references(() => membershipApplications.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["submitted", "updated", "status", "response", "note", "withdrawn"] }).notNull(),
  body: text("body").notNull(),
  actorType: text("actor_type", { enum: ["applicant", "admin"] }).notNull(),
  actorEmail: text("actor_email").notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [index("membership_events_application_idx").on(table.applicationId, table.createdAt)]);

export const staffAccounts = sqliteTable("staff_accounts", {
  emailVerificationRequired: integer("email_verification_required", { mode: "boolean" }).notNull().default(false),
  emailVerifiedAt: integer("email_verified_at"),
  registrationNotice: text("registration_notice"),
  registrationConsentAt: integer("registration_consent_at"),
  selfRegistered: integer("self_registered", { mode: "boolean" }).notNull().default(false),
  username: text("username"),
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  credentialVersion: integer("credential_version").notNull().default(1),
  activationHash: text("activation_hash"),
  activationExpiresAt: integer("activation_expires_at"),
  disabledAt: integer("disabled_at"),
  // Segundo factor (TOTP). La semilla va cifrada; los códigos de respaldo, solo como SHA-256.
  secondFactorSecret: text("second_factor_secret"),
  secondFactorAt: integer("second_factor_at"),
  secondFactorStep: integer("second_factor_step"),
  secondFactorRecovery: text("second_factor_recovery"),
  secondFactorPending: text("second_factor_pending"),
  secondFactorPendingUntil: integer("second_factor_pending_until"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [uniqueIndex("staff_email_unique").on(table.email), uniqueIndex("staff_username_unique").on(table.username), uniqueIndex("staff_activation_unique").on(table.activationHash)]);

export const staffSessions = sqliteTable("staff_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull().references(() => staffAccounts.id, { onDelete: "cascade" }),
  credentialVersion: integer("credential_version").notNull(),
  createdAt: integer("created_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  secondFactor: integer("second_factor", { mode: "boolean" }).notNull().default(false),
}, table => [index("staff_sessions_account_idx").on(table.accountId), index("staff_sessions_expiry_idx").on(table.expiresAt)]);

export const staffEmailVerifications = sqliteTable("staff_email_verifications", {
  accountId: text("account_id").primaryKey().references(() => staffAccounts.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  email: text("email").notNull(),
  credentialVersion: integer("credential_version").notNull(),
  returnTo: text("return_to").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, table => [uniqueIndex("staff_email_verification_token_unique").on(table.tokenHash)]);

export const commissionMembers = sqliteTable("commission_members", {
 id: text("id").primaryKey(), accountId: text("account_id").notNull().references(()=>staffAccounts.id),
 commission: text("commission").notNull(), role: text("role").notNull().default("member"),
 active: integer("active").notNull().default(1), updatedAt: integer("updated_at").notNull(), updatedBy: text("updated_by").notNull(),
},t=>[uniqueIndex("commission_member_unique").on(t.accountId,t.commission)]);
export const commissionItems = sqliteTable("commission_items", {
 id:text("id").primaryKey(), ownerId:text("owner_id").notNull().references(()=>staffAccounts.id), commission:text("commission").notNull(),
 kind:text("kind").notNull(), title:text("title").notNull(), detailsJson:text("details_json").notNull(), status:text("status").notNull().default("draft"),
 venue:text("venue").notNull().default(""), startsAt:integer("starts_at"), endsAt:integer("ends_at"), spaceConfirmed:integer("space_confirmed").notNull().default(0),
 createdAt:integer("created_at").notNull(), updatedAt:integer("updated_at").notNull(), retentionUntil:integer("retention_until").notNull(),
},t=>[index("commission_items_area_idx").on(t.commission,t.updatedAt),index("commission_items_expiry_idx").on(t.retentionUntil)]);
export const commissionMessages = sqliteTable("commission_messages", {
 id:text("id").primaryKey(),itemId:text("item_id").notNull().references(()=>commissionItems.id,{onDelete:"cascade"}),
 authorId:text("author_id").notNull().references(()=>staffAccounts.id),body:text("body").notNull(),createdAt:integer("created_at").notNull(),
},t=>[index("commission_messages_item_idx").on(t.itemId,t.createdAt)]);
export const commissionDocuments = sqliteTable("commission_documents", {
 id:text("id").primaryKey(),ownerId:text("owner_id").notNull().references(()=>staffAccounts.id),itemId:text("item_id"),
 category:text("category").notNull(),objectKey:text("object_key").notNull(),name:text("name").notNull(),mime:text("mime").notNull(),size:integer("size").notNull(),
 status:text("status").notNull().default("received"),reviewNote:text("review_note").notNull().default(""),reviewedBy:text("reviewed_by"),
 noticeSnapshot:text("notice_snapshot").notNull(),createdAt:integer("created_at").notNull(),updatedAt:integer("updated_at").notNull(),retentionUntil:integer("retention_until").notNull(),
},t=>[index("commission_documents_owner_idx").on(t.ownerId,t.category),index("commission_documents_expiry_idx").on(t.retentionUntil)]);
export const commissionAffiliations = sqliteTable("commission_affiliations", {
 accountId:text("account_id").primaryKey().references(()=>staffAccounts.id),folio:text("folio").notNull().default(""),
 status:text("status").notNull().default("reported"),note:text("note").notNull().default(""),verificationSource:text("verification_source").notNull().default(""),
 reviewedBy:text("reviewed_by"),verifiedAt:integer("verified_at"),verifiedDocumentId:text("verified_document_id"),updatedAt:integer("updated_at").notNull(),retentionUntil:integer("retention_until").notNull(),
});
export const workspaceConsents = sqliteTable("workspace_consents", {
 id:text("id").primaryKey(),
 accountId:text("account_id").notNull().references(()=>staffAccounts.id),version:text("version").notNull(),snapshot:text("snapshot").notNull(),acceptedAt:integer("accepted_at").notNull(),
});

/** Editable public content. Values override the defaults kept in code; a missing row means «use the default». */
export const siteContent = sqliteTable("site_content", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
});

/** Replacement PDFs stored in R2. Without a row the static file in public/documentos is served. */
export const siteDocuments = sqliteTable("site_documents", {
  slug: text("slug").primaryKey(),
  objectKey: text("object_key").notNull(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  uploadedAt: integer("uploaded_at").notNull(),
  uploadedBy: text("uploaded_by").notNull(),
});

/** Internal notes about a person, visible only to administration. */
export const personNotes = sqliteTable("person_notes", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => staffAccounts.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  authorEmail: text("author_email").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [index("person_notes_account_idx").on(t.accountId, t.createdAt)]);

export const personTags = sqliteTable("person_tags", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => staffAccounts.id, { onDelete: "cascade" }),
  tag: text("tag").notNull(),
  createdAt: integer("created_at").notNull(),
  createdBy: text("created_by").notNull(),
}, t => [uniqueIndex("person_tag_unique").on(t.accountId, t.tag), index("person_tags_tag_idx").on(t.tag)]);

/** One row per recipient of a message sent from the panel. */
export const outboundEmails = sqliteTable("outbound_emails", {
  id: text("id").primaryKey(),
  batchId: text("batch_id").notNull(),
  accountId: text("account_id").references(() => staffAccounts.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  status: text("status").notNull(),
  providerId: text("provider_id"),
  sentBy: text("sent_by").notNull(),
  createdAt: integer("created_at").notNull(),
}, t => [index("outbound_emails_account_idx").on(t.accountId, t.createdAt), index("outbound_emails_batch_idx").on(t.batchId)]);

/** Enlaces APJ: one live application per account and cycle. Letters and identification live in commission_documents. */
export const enlacesApplications = sqliteTable("enlaces_applications", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => staffAccounts.id, { onDelete: "cascade" }),
  cycle: text("cycle").notNull(),
  track: text("track").notNull().default(""),
  commission: text("commission").notNull().default(""),
  communityKind: text("community_kind").notNull().default(""),
  communityName: text("community_name").notNull().default(""),
  birthDate: text("birth_date").notNull().default(""),
  cityTie: text("city_tie").notNull().default(""),
  cityTieDetail: text("city_tie_detail").notNull().default(""),
  motivesText: text("motives_text").notNull().default(""),
  previousParticipation: text("previous_participation").notNull().default(""),
  proposal: text("proposal").notNull().default(""),
  publishNameOk: integer("publish_name_ok").notNull().default(0),
  status: text("status").notNull().default("draft"),
  referenceCode: text("reference_code").notNull(),
  noticeVersion: text("notice_version").notNull(),
  noticeSnapshot: text("notice_snapshot").notNull(),
  consentAt: integer("consent_at").notNull(),
  submittedAt: integer("submitted_at"),
  interviewNote: text("interview_note").notNull().default(""),
  /** Only for a selected Enlace de Comisión: "titular" or "apoyo". */
  seat: text("seat").notNull().default(""),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  retentionUntil: integer("retention_until").notNull(),
}, t => [
  uniqueIndex("enlaces_reference_unique").on(t.referenceCode),
  uniqueIndex("enlaces_active_account_unique").on(t.accountId, t.cycle).where(sql`${t.status} <> 'withdrawn'`),
  index("enlaces_cycle_status_idx").on(t.cycle, t.status, t.createdAt),
  // One titular and one apoyo per commission, also when two changes arrive at once.
  uniqueIndex("enlaces_seat_unique").on(t.cycle, t.commission, t.seat).where(sql`${t.status} = 'selected' AND ${t.track} = 'comision'`),
]);

/** One agreed score sheet per application, on the four criteria of the convocatoria. */
export const enlacesScores = sqliteTable("enlaces_scores", {
  applicationId: text("application_id").primaryKey().references(() => enlacesApplications.id, { onDelete: "cascade" }),
  motives: integer("motives").notNull(),
  proposal: integer("proposal").notNull(),
  participation: integer("participation").notNull(),
  recommendation: integer("recommendation").notNull(),
  total: integer("total").notNull(),
  scoredBy: text("scored_by").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

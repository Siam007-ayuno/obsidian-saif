-- ObsidianHQ backend schema v1 (Neon Postgres) — DRAFT, not applied anywhere.
-- Additive migrations only. Apply to Neon branch first, then prod after SAIF approval.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE lead_status  AS ENUM ('new','contacted','qualified','won','lost','spam');
CREATE TYPE order_status AS ENUM ('new','quoted','paid','in_progress','delivered','cancelled');
CREATE TYPE audit_status AS ENUM ('new','sent','replied','closed','spam');
CREATE TYPE notify_status AS ENUM ('pending','sent','failed');

CREATE TABLE leads (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  source_form     text NOT NULL CHECK (source_form IN ('brief','contact','audit_popup','book_call','voice_assistant')),
  name            text CHECK (char_length(name) <= 120),
  business        text CHECK (char_length(business) <= 160),
  email           text CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp        text CHECK (whatsapp IS NULL OR char_length(regexp_replace(whatsapp,'\D','','g')) >= 7),
  country         text CHECK (char_length(country) <= 80),
  service_interest text CHECK (char_length(service_interest) <= 80),
  message         text CHECK (char_length(message) <= 4000),
  page_url        text CHECK (char_length(page_url) <= 500),
  utm             jsonb NOT NULL DEFAULT '{}'::jsonb,
  consent_at      timestamptz NOT NULL DEFAULT now(),
  ip_hash         text,               -- SHA-256(ip + server salt), never raw IP
  status          lead_status NOT NULL DEFAULT 'new',
  notify_status   notify_status NOT NULL DEFAULT 'pending',
  idempotency_key text NOT NULL UNIQUE,
  CONSTRAINT leads_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL)
);
CREATE INDEX leads_status_created_idx ON leads (status, created_at DESC);
CREATE INDEX leads_email_idx ON leads (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  reference       text NOT NULL UNIQUE,  -- e.g. OBS-2026-0001, server-generated
  package         text NOT NULL CHECK (package IN ('pilot','seo_growth','business','shopify','premium','elite','care')),
  addons          jsonb NOT NULL DEFAULT '[]'::jsonb,  -- e.g. ["voice_assistant"]
  quoted_amount   numeric(10,2),         -- server-side from price table, never client-sent
  quoted_currency char(3),               -- client/continent currency rule
  name            text CHECK (char_length(name) <= 120),
  business        text CHECK (char_length(business) <= 160),
  email           text CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp        text CHECK (whatsapp IS NULL OR char_length(regexp_replace(whatsapp,'\D','','g')) >= 7),
  brief           text CHECK (char_length(brief) <= 6000),
  payment_method  text CHECK (payment_method IN ('payoneer','fiverr','other')),
  payment_ref     text CHECK (char_length(payment_ref) <= 120), -- invoice ref only, NO card data
  consent_at      timestamptz NOT NULL DEFAULT now(),
  ip_hash         text,
  status          order_status NOT NULL DEFAULT 'new',
  notify_status   notify_status NOT NULL DEFAULT 'pending',
  idempotency_key text NOT NULL UNIQUE,
  CONSTRAINT orders_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL)
);
CREATE INDEX orders_status_created_idx ON orders (status, created_at DESC);

CREATE TABLE audit_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  business        text CHECK (char_length(business) <= 160),
  website_url     text NOT NULL CHECK (website_url ~* '^https?://' AND char_length(website_url) <= 500),
  email           text CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp        text CHECK (whatsapp IS NULL OR char_length(regexp_replace(whatsapp,'\D','','g')) >= 7),
  niche           text CHECK (char_length(niche) <= 80),
  message         text CHECK (char_length(message) <= 4000),
  consent_at      timestamptz NOT NULL DEFAULT now(),
  ip_hash         text,
  status          audit_status NOT NULL DEFAULT 'new',
  notify_status   notify_status NOT NULL DEFAULT 'pending',
  idempotency_key text NOT NULL UNIQUE,
  CONSTRAINT audit_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL)
);
CREATE INDEX audit_status_created_idx ON audit_requests (status, created_at DESC);

-- Append-only audit trail for status changes / admin actions
CREATE TABLE audit_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now(),
  actor       text NOT NULL,            -- 'system' | 'saif' | future admin id
  entity      text NOT NULL CHECK (entity IN ('lead','order','audit_request')),
  entity_id   uuid NOT NULL,
  action      text NOT NULL,            -- 'created' | 'status_changed' | 'note' | 'exported' | 'deleted'
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb  -- e.g. {"from":"new","to":"contacted"}; no PII copies
);
CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id, created_at);

-- DB-based rate limiting (no extra service at low volume)
CREATE TABLE rate_limits (
  bucket      text NOT NULL,            -- e.g. 'leads:<ip_hash>'
  window_start timestamptz NOT NULL,
  hits        int NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, window_start)
);
-- Cleanup job (weekly): DELETE FROM rate_limits WHERE window_start < now() - interval '2 days';
-- Retention job (monthly): delete/anonymise leads+audit older than 24 months unless won/active order.

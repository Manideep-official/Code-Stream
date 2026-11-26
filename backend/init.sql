-- CodeStream Database Initialization
-- This runs when PostgreSQL container starts for the first time

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- Create additional indexes for full-text search (will be created by Django migrations)
-- This is just to ensure the extensions are available

-- Set timezone
SET timezone = 'UTC';

-- Create read-only user for analytics (optional)
-- CREATE USER codestream_ro WITH PASSWORD 'readonly_password';
-- GRANT CONNECT ON DATABASE codestream TO codestream_ro;
-- GRANT USAGE ON SCHEMA public TO codestream_ro;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO codestream_ro;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO codestream_ro;
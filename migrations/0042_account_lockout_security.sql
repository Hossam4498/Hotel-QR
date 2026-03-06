-- Migration: Add account lockout fields and security enhancements
-- Part of the CRITICAL ENHANCEMENT: Secure Authentication

-- Add failed login tracking to users table
ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN last_failed_login TEXT;

-- Add failed login tracking to vendors table  
ALTER TABLE vendors ADD COLUMN failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE vendors ADD COLUMN last_failed_login TEXT;

-- Add security audit log table
CREATE TABLE IF NOT EXISTS security_audit_log (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,  -- 'login_success', 'login_failure', 'account_locked', 'password_changed', 'token_refresh'
  user_type TEXT NOT NULL,   -- 'admin', 'vendor', 'superadmin', 'guest'
  user_id INTEGER,
  ip_address TEXT,
  user_agent TEXT,
  metadata TEXT,             -- JSON: additional context
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_security_audit_event ON security_audit_log(event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_security_audit_user ON security_audit_log(user_type, user_id);

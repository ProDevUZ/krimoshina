CREATE TABLE catalog (
 id INTEGER PRIMARY KEY NOT NULL,
 revision INTEGER NOT NULL,
 payload TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE orders (
 ref TEXT PRIMARY KEY NOT NULL,
 token TEXT UNIQUE NOT NULL,
 fingerprint TEXT NOT NULL,
 created INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'new',
 snapshot TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX recent_orders ON orders(created);
--> statement-breakpoint
CREATE TABLE admin_grants (
 identity TEXT PRIMARY KEY NOT NULL,
 expires INTEGER NOT NULL,
 attempts INTEGER NOT NULL,
 since INTEGER NOT NULL
);

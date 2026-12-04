PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS articles (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL,
 slug TEXT NOT NULL UNIQUE,
 category TEXT NOT NULL,
 excerpt TEXT NOT NULL DEFAULT '',
 body TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 source_url TEXT,
 image_url TEXT,
 image_credit TEXT,
 author TEXT NOT NULL DEFAULT 'VYRON MEDIA Desk',
 seo_title TEXT,
 seo_description TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_articles_status_date ON articles(status,published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category,status);
CREATE TABLE IF NOT EXISTS sources (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 feed_url TEXT NOT NULL UNIQUE,
 publisher TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'World',
 enabled INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS discoveries (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 external_id TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 url TEXT NOT NULL,
 publisher TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'World',
 summary TEXT NOT NULL DEFAULT '',
 discovered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','dismissed','converted'))
);
CREATE INDEX IF NOT EXISTS idx_discoveries_status_date ON discoveries(status,discovered_at DESC);

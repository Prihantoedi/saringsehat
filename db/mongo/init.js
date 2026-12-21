db = db.getSiblingDB('saringsehat');

// Raw Open Food Facts JSON archive
db.createCollection('raw_products');
db.raw_products.createIndex({ barcode: 1 }, { unique: true });
db.raw_products.createIndex({ fetched_at: 1 });

// Raw RSS items archive
db.createCollection('raw_rss_items');
db.raw_rss_items.createIndex({ guid: 1 }, { unique: true });
db.raw_rss_items.createIndex({ feed_url: 1, fetched_at: 1 });

// Composition change snapshots
db.createCollection('composition_snapshots');
db.composition_snapshots.createIndex({ barcode: 1 });
db.composition_snapshots.createIndex({ snapshot_date: 1 });
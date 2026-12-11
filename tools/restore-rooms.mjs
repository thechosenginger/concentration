#!/usr/bin/env node
// Restores rooms from a backup file, replacing rooms with the same code.
// Usage: MONGODB_URI=... npm run restore -- backups/rooms-....json
import { readFileSync } from 'node:fs';
import { BSON, MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const file = process.argv[2];
if (!uri || !file) {
  console.error('Usage: MONGODB_URI=... npm run restore -- <backup-file>');
  process.exit(1);
}
const rooms = BSON.EJSON.parse(readFileSync(file, 'utf8'), { relaxed: false });
const client = new MongoClient(uri);
try {
  await client.connect();
  const collection = client.db(process.env.MONGODB_DB).collection('rooms');
  for (const room of rooms) {
    // Restored rooms count as active now so the 30-day TTL doesn't remove them immediately.
    await collection.replaceOne({ _id: room._id }, { ...room, updatedAt: new Date() }, { upsert: true });
  }
  console.log(`Restored ${rooms.length} room(s) from ${file}`);
} finally {
  await client.close();
}

#!/usr/bin/env node
// Exports every room (including prize awards) to a timestamped Extended JSON
// file. Usage: MONGODB_URI=... npm run backup [-- output-dir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BSON, MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Set MONGODB_URI to the database connection string.');
  process.exit(1);
}
const outDir = process.argv[2] ?? 'backups';
const client = new MongoClient(uri);
try {
  await client.connect();
  const rooms = await client.db(process.env.MONGODB_DB).collection('rooms').find().toArray();
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `rooms-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, BSON.EJSON.stringify(rooms, { relaxed: false }, 2));
  console.log(`Saved ${rooms.length} room(s) to ${file}`);
} finally {
  await client.close();
}

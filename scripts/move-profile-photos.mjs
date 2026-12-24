// One-time script: moves existing profile photos to random, unguessable addresses, then removes leftover photos.
// Older photos were stored as 'user-<user id>', so their address could be guessed from a profile's URL.
//
// Deploy the code using 'lib/profilePhotoServer.ts' before running this, so no more old-style photos are created.
// Run from the project root. Uses DATABASE_URL & the Cloudinary keys from '.env'.
//   node scripts/move-profile-photos.mjs                    Preview only, changes nothing
//   node scripts/move-profile-photos.mjs --apply            Moves photos & updates the database
//   node scripts/move-profile-photos.mjs --delete-leftovers Permanently deletes old-style photos no user in this database uses
//
// WARNING: '--delete-leftovers' only knows about the users in DATABASE_URL. If several databases (e.g. development &
// production) share one Cloudinary cloud, run '--apply' against every one of them first.

import 'dotenv/config';
import crypto from 'crypto';
import pg from 'pg';
import { v2 as cloudinary } from 'cloudinary';

const FOLDER = 'loganlifts/profile-photos';
const OLD_PREFIX = `${FOLDER}/user-`;

const apply = process.argv.includes('--apply');
const deleteLeftovers = process.argv.includes('--delete-leftovers');

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
if (!process.env.DATABASE_URL || !cloudName || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.error('Missing DATABASE_URL or Cloudinary keys in .env.');
    process.exit(1);
}
if (apply && deleteLeftovers) {
    console.error("Run '--apply' first, check the site, then run '--delete-leftovers' separately.");
    process.exit(1);
}

cloudinary.config({
    cloud_name: cloudName,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Public ID of an old-style photo, or null for any other URL
function oldPublicId(url) {
    const match = url.match(/^https:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(?:v\d+\/)?(.+)\.[^./]+$/);
    return match !== null && match[1] === cloudName && match[2].startsWith(OLD_PREFIX) ? match[2] : null;
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

console.log(`Database: ${db.host}/${db.database}`);
console.log(`Cloudinary cloud: ${cloudName}`);
console.log(apply ? 'Mode: APPLY\n' : deleteLeftovers ? 'Mode: DELETE LEFTOVERS\n' : 'Mode: preview (nothing will be changed)\n');

let failed = 0;

try {
    const { rows } = await db.query('SELECT id, image FROM "User" WHERE image IS NOT NULL');
    const users = rows
        .map((user) => ({ ...user, publicId: oldPublicId(user.image) }))
        .filter((user) => user.publicId !== null);

    if (!deleteLeftovers) {
        console.log(`${users.length} photo(s) to move.`);
        for (const user of users) {
            if (!apply) {
                console.log(`  would move ${user.publicId}`);
                continue;
            }

            const newId = `${FOLDER}/${crypto.randomUUID()}`;
            try {
                const renamed = await cloudinary.uploader.rename(user.publicId, newId, { invalidate: true });
                try {
                    // Only updated if the user hasn't changed their photo in the meantime
                    const result = await db.query('UPDATE "User" SET image = $1 WHERE id = $2 AND image = $3', [renamed.secure_url, user.id, user.image]);
                    if (result.rowCount === 0) {
                        await cloudinary.uploader.destroy(newId, { invalidate: true });
                        console.log(`  user ${user.id} changed their photo, so the old one was deleted`);
                        continue;
                    }
                }
                catch (error) {
                    // Moves the photo back, so the user's saved address keeps working
                    await cloudinary.uploader.rename(newId, user.publicId, { invalidate: true });
                    throw error;
                }
                console.log(`  moved ${user.publicId}`);
            }
            catch (error) {
                failed++;
                console.error(`  FAILED ${user.publicId}: ${error?.message ?? JSON.stringify(error)}`);
            }
        }
    }

    // Old-style photos which no user has (e.g. removed photos & deleted accounts)
    const inUse = new Set(users.map((user) => user.publicId));
    const leftovers = [];
    let cursor;
    do {
        const page = await cloudinary.api.resources({ type: 'upload', prefix: OLD_PREFIX, max_results: 500, next_cursor: cursor });
        leftovers.push(...page.resources.map((resource) => resource.public_id).filter((id) => !inUse.has(id)));
        cursor = page.next_cursor;
    } while (cursor);

    console.log(`\n${leftovers.length} leftover photo(s) not used by anyone in this database.`);
    for (const id of leftovers) {
        if (!deleteLeftovers) {
            console.log(`  leftover ${id}`);
            continue;
        }
        const response = await cloudinary.uploader.destroy(id, { invalidate: true });
        if (response.result === 'ok') console.log(`  deleted ${id}`);
        else {
            failed++;
            console.error(`  FAILED ${id}: ${response.result}`);
        }
    }
}
catch (error) {
    failed++;
    console.error(error?.error?.message ?? error?.message ?? error);
}
finally {
    await db.end();
}

if (failed > 0) {
    console.error(`\n${failed} problem(s). It is safe to run this again.`);
    process.exitCode = 1;
}

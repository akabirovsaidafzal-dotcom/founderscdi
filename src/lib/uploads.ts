import path from "node:path";

/**
 * Where uploaded files are kept when there is no Vercel Blob.
 * Self-hosted: UPLOADS_DIR is a folder outside the release, served by nginx at /uploads/ and backed up
 * (Next.js does not serve files added to public/ after the build). Local development: public/uploads.
 */
export const uploadsDir = () => process.env.UPLOADS_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "uploads");

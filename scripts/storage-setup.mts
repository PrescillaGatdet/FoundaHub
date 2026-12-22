// Prepares the uploads bucket and proves the signed-upload round trip works.
//
//   npm run storage:setup
//
// Local (Supabase Storage): creates a public bucket through the Storage API.
// Production (R2): create the bucket and its public domain in the Cloudflare
// dashboard (or `npx wrangler r2 bucket create founda-uploads`), add a CORS
// rule allowing PUT from the site's origin, then run this to verify.
import "dotenv/config";
import { AwsClient } from "aws4fetch";

const endpoint = process.env.STORAGE_ENDPOINT!.replace(/\/$/, "");
const bucket = process.env.STORAGE_BUCKET!;
const publicUrl = process.env.STORAGE_PUBLIC_URL!.replace(/\/$/, "");
const s3 = new AwsClient({
  accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
  secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
  service: "s3",
  region: process.env.STORAGE_REGION || "auto",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (endpoint.startsWith(supabaseUrl) && process.env.SUPABASE_SECRET_KEY) {
  const res = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      apikey: process.env.SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: bucket, name: bucket, public: true }),
  });
  const body = await res.text();
  if (res.ok) console.log(`Created public bucket "${bucket}".`);
  else if (/already exists|Duplicate/i.test(body)) console.log(`Bucket "${bucket}" already exists.`);
  else throw new Error(`Could not create bucket: ${res.status} ${body}`);
}

// Round trip: sign → PUT (as a browser would) → HEAD → public GET → DELETE.
const key = `healthcheck/${Date.now()}.txt`;
const content = "founda storage check";
const signed = await s3.sign(
  new Request(`${endpoint}/${bucket}/${key}?X-Amz-Expires=120`, {
    method: "PUT",
    headers: { "content-type": "text/plain", "content-length": String(content.length) },
  }),
  { aws: { signQuery: true, allHeaders: true } },
);
const put = await fetch(signed.url, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content });
if (!put.ok) throw new Error(`Signed upload failed: ${put.status} ${await put.text()}`);

const wrongSize = await fetch(signed.url, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content + "!" });
console.log(`Upload with a different size than signed: ${wrongSize.ok ? "ACCEPTED (size not enforced!)" : `rejected (${wrongSize.status})`}`);

const head = await s3.fetch(`${endpoint}/${bucket}/${key}`, { method: "HEAD" });
const pub = await fetch(`${publicUrl}/${key}`);
console.log(`HEAD ${head.status} (${head.headers.get("content-length")} bytes), public GET ${pub.status}`);
await s3.fetch(`${endpoint}/${bucket}/${key}`, { method: "DELETE" });
if (!head.ok || !pub.ok) process.exit(1);
console.log("Storage is ready.");

import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { pool } from "../../../lib/db";
import { initDb } from "../../../lib/init-db";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_BATCH = 100;

type SoundInput = {
  title?: unknown;
  category?: unknown;
  description?: unknown;
  file_url?: unknown;
  file_name?: unknown;
  trending?: unknown;
};

function clean(value: unknown, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function isBlobUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname.endsWith(".public.blob.vercel-storage.com") ||
        url.hostname === "blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  try {
    await initDb();
    const u = new URL(req.url);
    const c = u.searchParams.get("category");
    const t = u.searchParams.get("trending");
    const q = u.searchParams.get("search");
    const limit = Math.min(
      500,
      Math.max(1, Number(u.searchParams.get("limit")) || 200),
    );
    const offset = Math.max(0, Number(u.searchParams.get("offset")) || 0);

    const vals: (string | number)[] = [];
    const wh: string[] = [];
    if (c) {
      vals.push(c);
      wh.push(`category=$${vals.length}`);
    }
    if (t === "true") wh.push("trending=TRUE");
    if (q) {
      vals.push(`%${q}%`);
      wh.push(
        `(title ILIKE $${vals.length} OR category ILIKE $${vals.length})`,
      );
    }
    vals.push(limit, offset);
    const r = await pool.query(
      `SELECT * FROM sounds ${wh.length ? "WHERE " + wh.join(" AND ") : ""} ORDER BY created_at DESC LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
      vals,
    );
    return NextResponse.json(r.rows);
  } catch (error) {
    console.error("GET /api/sounds failed", error);
    return NextResponse.json(
      { error: "Could not load sounds. Please try again." },
      { status: 500 },
    );
  }
}

async function insertBatch(sounds: SoundInput[]) {
  if (!Array.isArray(sounds) || sounds.length === 0) {
    return NextResponse.json(
      { error: "No sounds were provided." },
      { status: 400 },
    );
  }
  if (sounds.length > MAX_BATCH) {
    return NextResponse.json(
      { error: `Send at most ${MAX_BATCH} sounds per batch.` },
      { status: 400 },
    );
  }

  const rows = sounds.map((s) => ({
    title: clean(s.title, 300),
    category: clean(s.category, 200),
    description: clean(s.description, 1000),
    file_url: clean(s.file_url, 2000),
    file_name: clean(s.file_name, 500),
    trending: s.trending === true || s.trending === "true",
  }));

  const invalid = rows.find(
    (r) => !r.title || !r.category || !r.file_name || !isBlobUrl(r.file_url),
  );
  if (invalid) {
    return NextResponse.json(
      {
        error:
          "One sound is missing its title, category, file name, or valid uploaded file URL.",
      },
      { status: 400 },
    );
  }

  const values: (string | boolean)[] = [];
  const placeholders = rows.map((r) => {
    const base = values.length;
    values.push(
      r.title,
      r.category,
      r.description,
      r.file_url,
      r.file_name,
      r.trending,
    );
    return `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6})`;
  });

  // One query for the whole batch keeps a 500-file ZIP upload fast.
  await pool.query(
    `INSERT INTO sounds(title,category,description,file_url,file_name,trending) VALUES ${placeholders.join(",")}`,
    values,
  );
  return NextResponse.json({ inserted: rows.length }, { status: 201 });
}

export async function POST(req: Request) {
  try {
    await initDb();

    // Bulk path: files were uploaded directly from the browser to Vercel
    // Blob, so only small metadata batches reach this route. That avoids
    // the serverless request-body limit that breaks large ZIP uploads.
    if ((req.headers.get("content-type") || "").includes("application/json")) {
      const body = await req.json().catch(() => null);
      return insertBatch(body?.sounds);
    }

    // Legacy single-file form path (kept for compatibility).
    const f = await req.formData();
    const file = f.get("file");
    const title = clean(f.get("title"), 300);
    const category = clean(f.get("category"), 200);
    const desc = clean(f.get("description"), 1000);
    const trending = String(f.get("trending") || "") === "true";

    if (!(file instanceof File) || !title || !category) {
      return NextResponse.json(
        { error: "Title, category and audio file are required." },
        { status: 400 },
      );
    }
    if (!file.type.startsWith("audio/")) {
      return NextResponse.json(
        { error: "Please upload an audio file." },
        { status: 400 },
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be 25 MB or smaller." },
        { status: 400 },
      );
    }

    const blob = await put(`sounds/${file.name}`, file, {
      access: "public",
      addRandomSuffix: true,
    });
    const r = await pool.query(
      `INSERT INTO sounds(title,category,description,file_url,file_name,trending) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [title, category, desc, blob.url, file.name, trending],
    );
    return NextResponse.json(r.rows[0], { status: 201 });
  } catch (error) {
    console.error("POST /api/sounds failed", error);
    return NextResponse.json(
      { error: "Upload failed on the server. Please try again." },
      { status: 500 },
    );
  }
}

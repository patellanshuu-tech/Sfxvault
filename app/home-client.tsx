"use client";
import { useEffect, useRef, useState } from "react";

const CATEGORIES = ["Action Sound", "Alarm & Chime", "Ambience", "Animals", "Arcade Noises", "Beep", "Bell", "Bugs", "build up", "Button", "Camera", "Chime", "Clicks", "clock", "Construction & Tools", "Crowd & People", "Digital", "Electric", "Epic Cinematic Trailer Impact - Pack 2", "error", "ESFX", "Evolve Audio - Epic Drama SFX", "Evolve Audio - Essential Transitions FREE", "Explosions", "Fart", "Feeling", "Fire & Fireworks", "Firearms", "Food", "FW sounds", "Games", "Gear", "Glitch", "Hits", "Horn", "i phone", "Keyboard & Mouse", "knife", "liquid", "Logo Animation", "Mechanical", "Meme SFX", "Miscellaneous", "Money", "Musical", "Negative", "Notifications", "other", "Paper Sound Effects", "pen click", "Percussion", "Phone", "Positive", "Ringtones", "Risers", "Sci-Fi", "shining", "Sports", "Swishes", "Switch", "Swoosh", "Tone", "Ui Sound", "Vehicles", "Vibes", "Water", "Wind", "Wooshes", "Unorganised", "Alien", "Arcade", "Bolt", "Bowling", "Brick", "Broom", "Bubbles", "Cable", "Cards", "Cartoon", "Cartoonish", "Chain", "Chalkboard", "Champagne", "Coin", "Crash", "Creak", "Dice", "Discord", "Door", "Drawer", "Duffle Bag", "DVD & CD", "Electric Timer", "Golf", "Hatch", "Hinge", "Lego", "Light", "Magic", "Marker", "Metal", "Mud", "Paper & book", "Pay Phone", "PC Mouse", "Pen", "Poker Chips", "Pop", "Punch", "Radio", "Register", "Roblox", "Spongebob", "Writing"];

type Sound = {
  id: number;
  title: string;
  category: string;
  description: string;
  file_url: string;
  file_name?: string;
  trending: boolean;
  downloads?: number;
};

const MAX_BULK_FILES = 500;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const PARALLEL_UPLOADS = 10;
const METADATA_BATCH = 50;

const AUDIO_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  opus: "audio/opus",
  flac: "audio/flac",
  aac: "audio/aac",
  webm: "audio/webm",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  wma: "audio/x-ms-wma",
};

type PreparedFile = {
  title: string; // exact file name without extension
  fileName: string; // exact original file name, with extension
  folder: string; // folder inside the ZIP, "" when at the top level
  load: () => Promise<File>;
};

function baseName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

function folderName(path: string) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 2] : "";
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function titleFromFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const title = dot > 0 ? name.slice(0, dot) : name;
  return title.trim() || name;
}

function isAudioName(name: string) {
  return extensionOf(name) in AUDIO_TYPES;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function saveMetadataBatch(batch: object[]) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("/api/sounds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sounds: batch }),
      });
      if (res.ok) return;
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Server returned ${res.status}`);
    } catch (err) {
      lastError = err;
      await sleep(500 * (attempt + 1));
    }
  }
  throw lastError;
}

export default function Home() {
  const [tab, setTab] = useState("home");
  const [cat, setCat] = useState("");
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");

  async function load(c = cat, t = tab, q = search) {
    setBusy(true);
    setLoadError("");
    try {
      const p = new URLSearchParams({ limit: "200" });
      if (c) p.set("category", c);
      if (t === "trending") p.set("trending", "true");
      if (q.trim()) p.set("search", q.trim());
      const r = await fetch("/api/sounds?" + p);
      const data = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(data)) {
        throw new Error(data?.error || "Could not load sounds.");
      }
      setSounds(data);
    } catch (err) {
      setSounds([]);
      setLoadError(
        err instanceof Error ? err.message : "Could not load sounds.",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (tab !== "upload") load(tab === "categories" ? cat : "", tab, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, cat]);

  // Live search with a short debounce so typing stays fast.
  useEffect(() => {
    if (tab !== "home") return;
    const timer = setTimeout(() => load("", "home", search), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const open = (c: string) => {
    setCat(c);
    setTab("categories");
  };
  const go = (t: string) => {
    setTab(t);
    if (t !== "categories") setCat("");
  };

  return (
    <>
      <header className="header">
        <nav className="nav">
          <button className="brand" onClick={() => go("home")}>
            <span className="brandIcon">S</span>
            <span>SFXVault</span>
          </button>
          <div className="navLinks">
            <button
              className={tab === "home" ? "active" : ""}
              onClick={() => go("home")}
            >
              Home
            </button>
            <button
              className={tab === "categories" ? "active" : ""}
              onClick={() => go("categories")}
            >
              Categories
            </button>
            <button
              className={tab === "trending" ? "active" : ""}
              onClick={() => go("trending")}
            >
              Trending
            </button>
            <button
              className={"uploadBtn" + (tab === "upload" ? " active" : "")}
              onClick={() => go("upload")}
            >
              Upload
            </button>
          </div>
        </nav>
      </header>

      <main className="container">
        {tab === "home" && (
          <section className="homePage">
            <section className="hero">
              <div className="eyebrow">SOUND EFFECT LIBRARY</div>
              <h1>Find the perfect sound for your edit</h1>
              <p>
                Search, upload and download sound effects for your creative
                projects.
              </p>
              <div className="searchBox">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search sound effects..."
                  aria-label="Search sound effects"
                />
              </div>
              <div className="heroBadges">
                <span>📦 500 sounds per ZIP</span>
                <span>⚡ Fast direct upload</span>
                <span>🏷️ Same file name saved</span>
              </div>
            </section>

            <section className="section">
              <div className="sectionTitle">
                <h2>Categories</h2>
                <button className="textBtn" onClick={() => go("categories")}>
                  View all →
                </button>
              </div>
              <div className="chips">
                {CATEGORIES.slice(0, 12).map((c) => (
                  <button className="chip" key={c} onClick={() => open(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </section>

            <section className="section">
              <div className="sectionTitle">
                <h2>{search.trim() ? "Search results" : "Latest Sounds"}</h2>
                <span>{busy ? "" : `${sounds.length} results`}</span>
              </div>
              <SoundList sounds={sounds} busy={busy} error={loadError} />
            </section>

            <UploadCard onUploaded={() => load("", "home", search)} />
          </section>
        )}

        {tab === "categories" && (
          <section className="pageSection">
            <h1>{cat || "Categories"}</h1>
            {!cat ? (
              <div className="categoryGrid">
                {CATEGORIES.map((c) => (
                  <button
                    className="categoryCard"
                    key={c}
                    onClick={() => open(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <button className="backBtn" onClick={() => setCat("")}>
                  ← All Categories
                </button>
                <SoundList sounds={sounds} busy={busy} error={loadError} />
              </>
            )}
          </section>
        )}

        {tab === "trending" && (
          <section className="pageSection">
            <h1>Trending</h1>
            <SoundList sounds={sounds} busy={busy} error={loadError} />
          </section>
        )}

        {tab === "upload" && (
          <section className="pageSection uploadPage">
            <h1>Upload Sounds</h1>
            <p className="pageSub">
              Upload one sound, or drop a ZIP folder with up to{" "}
              {MAX_BULK_FILES} sound effects. Every sound is saved with its
              exact file name.
            </p>
            <UploadCard />
          </section>
        )}
      </main>

      <footer className="footer">SFXVault · Sound effects library</footer>
    </>
  );
}

function CategorySelect({
  value,
  onChange,
  includeAuto,
}: {
  value: string;
  onChange: (v: string) => void;
  includeAuto?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Category"
    >
      {includeAuto && (
        <option value="__auto__">Auto — use folder name inside ZIP</option>
      )}
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}

function UploadCard({ onUploaded }: { onUploaded?: () => void }) {
  const [mode, setMode] = useState<"bulk" | "single">("bulk");
  const [category, setCategory] = useState("__auto__");
  const [singleCategory, setSingleCategory] = useState("Unorganised");
  const [description, setDescription] = useState("");
  const [trending, setTrending] = useState(false);

  const [items, setItems] = useState<PreparedFile[]>([]);
  const [sourceName, setSourceName] = useState("");
  const [skipped, setSkipped] = useState(0);
  const [overLimit, setOverLimit] = useState(0);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, ok: 0 });
  const [failedItems, setFailedItems] = useState<PreparedFile[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const cancelRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [singleTitle, setSingleTitle] = useState("");
  const [singleFile, setSingleFile] = useState<File | null>(null);

  async function prepare(selected: File[]) {
    setError("");
    setMsg("");
    setFailedItems([]);
    setProgress({ done: 0, total: 0, ok: 0 });
    if (!selected.length) return;
    setReading(true);
    try {
      const prepared: PreparedFile[] = [];
      let skippedCount = 0;

      for (const file of selected) {
        const isZip =
          extensionOf(file.name) === "zip" ||
          file.type === "application/zip" ||
          file.type === "application/x-zip-compressed";

        if (isZip) {
          const JSZip = (await import("jszip")).default;
          const zip = await JSZip.loadAsync(file);
          const entries = Object.values(zip.files)
            .filter((entry) => !entry.dir)
            .sort((a, b) =>
              a.name.localeCompare(b.name, undefined, { numeric: true }),
            );
          for (const entry of entries) {
            const name = baseName(entry.name);
            if (
              entry.name.startsWith("__MACOSX/") ||
              name.startsWith(".") ||
              !isAudioName(name)
            ) {
              skippedCount++;
              continue;
            }
            prepared.push({
              title: titleFromFileName(name),
              fileName: name,
              folder: folderName(entry.name),
              load: async () => {
                const blob = await entry.async("blob");
                return new File([blob], name, {
                  type: AUDIO_TYPES[extensionOf(name)],
                });
              },
            });
          }
        } else if (isAudioName(file.name) || file.type.startsWith("audio/")) {
          prepared.push({
            title: titleFromFileName(file.name),
            fileName: file.name,
            folder: "",
            load: async () => file,
          });
        } else {
          skippedCount++;
        }
      }

      if (!prepared.length) {
        setItems([]);
        setError(
          "No audio files found. Add MP3, WAV, M4A, OGG, FLAC or AAC files inside the ZIP.",
        );
        return;
      }
      setOverLimit(Math.max(0, prepared.length - MAX_BULK_FILES));
      setItems(prepared.slice(0, MAX_BULK_FILES));
      setSkipped(skippedCount);
      setSourceName(
        selected.length === 1
          ? selected[0].name
          : `${selected.length} files selected`,
      );
    } catch {
      setItems([]);
      setError(
        "Could not read this ZIP file. Please check the ZIP and try again.",
      );
    } finally {
      setReading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function resolveCategory(item: PreparedFile) {
    if (category === "__auto__") return item.folder || "Unorganised";
    return category;
  }

  async function uploadOne(
    uploadFn: typeof import("@vercel/blob/client").upload,
    item: PreparedFile,
    cat: string,
    desc: string,
    trend: boolean,
  ) {
    const file = await item.load();
    if (file.size === 0) throw new Error("Empty file");
    if (file.size > MAX_FILE_BYTES) throw new Error("Over 25 MB");

    const safePathName = item.fileName.replace(/[\\#?]/g, "-");
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const blob = await uploadFn(`sounds/${safePathName}`, file, {
          access: "public",
          handleUploadUrl: "/api/blob-upload",
          contentType: file.type || AUDIO_TYPES[extensionOf(item.fileName)],
          multipart: file.size > 8 * 1024 * 1024,
        });
        return {
          title: item.title,
          category: cat,
          description: desc,
          file_url: blob.url,
          file_name: item.fileName,
          trending: trend,
        };
      } catch (err) {
        lastError = err;
        await sleep(600 * (attempt + 1));
      }
    }
    throw lastError;
  }

  async function startBulk(list: PreparedFile[] = items) {
    if (!list.length || uploading) return;
    setError("");
    setMsg("");
    setFailedItems([]);
    cancelRef.current = false;
    setUploading(true);
    setProgress({ done: 0, total: list.length, ok: 0 });

    const startedAt = Date.now();
    let done = 0;
    let ok = 0;
    let metadataFailed = 0;
    const failed: PreparedFile[] = [];

    // Metadata is saved in batches of 50 while files keep uploading,
    // so the database never becomes the bottleneck.
    let buffer: object[] = [];
    let flushChain: Promise<void> = Promise.resolve();
    const queueMetadata = (record: object) => {
      buffer.push(record);
      if (buffer.length >= METADATA_BATCH) {
        const batch = buffer;
        buffer = [];
        flushChain = flushChain.then(async () => {
          try {
            await saveMetadataBatch(batch);
          } catch {
            metadataFailed += batch.length;
          }
        });
      }
    };

    try {
      const { upload } = await import("@vercel/blob/client");
      let nextIndex = 0;

      const worker = async () => {
        while (!cancelRef.current) {
          const index = nextIndex++;
          if (index >= list.length) return;
          const item = list[index];
          try {
            const record = await uploadOne(
              upload,
              item,
              resolveCategory(item),
              description.trim(),
              trending,
            );
            queueMetadata(record);
            ok++;
          } catch {
            failed.push(item);
          } finally {
            done++;
            setProgress({ done, total: list.length, ok });
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(PARALLEL_UPLOADS, list.length) }, worker),
      );

      if (buffer.length) {
        const batch = buffer;
        buffer = [];
        flushChain = flushChain.then(async () => {
          try {
            await saveMetadataBatch(batch);
          } catch {
            metadataFailed += batch.length;
          }
        });
      }
      await flushChain;

      const saved = ok - metadataFailed;
      const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      setFailedItems(failed);
      if (cancelRef.current) {
        setMsg(
          `Upload stopped. ${saved} sound${saved === 1 ? "" : "s"} saved before stopping.`,
        );
      } else if (saved > 0) {
        setMsg(
          `✅ ${saved} sound${saved === 1 ? "" : "s"} uploaded successfully in ${seconds}s with the same file names.` +
            (failed.length
              ? ` ${failed.length} file${failed.length === 1 ? "" : "s"} failed — use Retry failed below.`
              : "") +
            (metadataFailed
              ? ` ${metadataFailed} uploaded file${metadataFailed === 1 ? "" : "s"} could not be saved to the library.`
              : ""),
        );
        if (!failed.length) {
          setItems([]);
          setSourceName("");
          setSkipped(0);
          setOverLimit(0);
        }
        onUploaded?.();
      } else {
        setError(
          "Upload failed. Check that BLOB_READ_WRITE_TOKEN and DATABASE_URL are set in Vercel, then retry.",
        );
      }
    } catch {
      setError("Upload could not start. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function startSingle(e: React.FormEvent) {
    e.preventDefault();
    if (!singleFile || uploading) return;
    setError("");
    setMsg("");
    setUploading(true);
    try {
      const { upload } = await import("@vercel/blob/client");
      const item: PreparedFile = {
        title: singleTitle.trim() || titleFromFileName(singleFile.name),
        fileName: singleFile.name,
        folder: "",
        load: async () => singleFile,
      };
      const record = await uploadOne(
        upload,
        item,
        singleCategory,
        description.trim(),
        trending,
      );
      await saveMetadataBatch([record]);
      setMsg("✅ Uploaded successfully!");
      setSingleTitle("");
      setSingleFile(null);
      onUploaded?.();
    } catch {
      setError(
        "Upload failed. Check the file (max 25 MB) and your Vercel environment variables, then try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  const percent =
    progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0;

  return (
    <section className="uploadCard" id="upload">
      <div className="uploadHead">
        <div>
          <h2>Upload sounds</h2>
          <p className="uploadHint">
            Bulk ZIP: up to {MAX_BULK_FILES} sounds at once · MP3, WAV, M4A,
            OGG, FLAC, AAC · max 25 MB each
          </p>
        </div>
        <div className="modeTabs" role="tablist" aria-label="Upload type">
          <button
            type="button"
            className={mode === "bulk" ? "active" : ""}
            onClick={() => setMode("bulk")}
          >
            📦 Bulk ZIP
          </button>
          <button
            type="button"
            className={mode === "single" ? "active" : ""}
            onClick={() => setMode("single")}
          >
            🎵 Single
          </button>
        </div>
      </div>

      {mode === "bulk" ? (
        <div className="bulkGrid">
          <div>
            <div
              className={"dropZone" + (dragging ? " dragging" : "")}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (!uploading) prepare(Array.from(e.dataTransfer.files));
              }}
            >
              <div className="dropIcon">☁️</div>
              <strong>
                {reading
                  ? "Reading ZIP..."
                  : "Drop your ZIP folder here"}
              </strong>
              <span>or click to browse · ZIP or multiple audio files</span>
              <span className="dropNote">
                Files upload in parallel, straight to storage — fast even for{" "}
                {MAX_BULK_FILES} sounds.
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip,audio/*"
              multiple
              hidden
              onChange={(e) => prepare(Array.from(e.target.files || []))}
            />

            {items.length > 0 && (
              <div className="readyBox">
                <div className="readyHead">
                  <strong>
                    {items.length} sound{items.length === 1 ? "" : "s"} ready
                  </strong>
                  <span>{sourceName}</span>
                </div>
                {skipped > 0 && (
                  <p className="note">
                    {skipped} non-audio / hidden file
                    {skipped === 1 ? "" : "s"} skipped automatically.
                  </p>
                )}
                {overLimit > 0 && (
                  <p className="note warn">
                    ZIP has more than {MAX_BULK_FILES} sounds — the first{" "}
                    {MAX_BULK_FILES} will upload. Upload the rest in a second
                    ZIP.
                  </p>
                )}
                <ul className="previewList">
                  {items.slice(0, 20).map((item, i) => (
                    <li key={i}>
                      <span>{item.fileName}</span>
                      <em>{resolveCategory(item)}</em>
                    </li>
                  ))}
                </ul>
                {items.length > 20 && (
                  <p className="note">
                    + {items.length - 20} more sounds (same file names will
                    be saved)
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="form">
            <label className="fieldLabel">Category for all sounds</label>
            <CategorySelect
              value={category}
              onChange={setCategory}
              includeAuto
            />
            <p className="note">
              Auto uses each folder name inside the ZIP as its category.
              Sounds at the top level go to Unorganised.
            </p>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description for all sounds (optional)"
              rows={2}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={trending}
                onChange={(e) => setTrending(e.target.checked)}
              />
              Mark all as Trending 🔥
            </label>

            {uploading || progress.total > 0 ? (
              <div className="progressBox" aria-live="polite">
                <div className="progressTop">
                  <span>
                    {uploading
                      ? `Uploading ${progress.done} / ${progress.total}`
                      : `Finished ${progress.done} / ${progress.total}`}
                  </span>
                  <strong>{percent}%</strong>
                </div>
                <div className="progressTrack">
                  <div
                    className="progressBar"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="note">
                  {progress.ok} uploaded
                  {failedItems.length
                    ? ` · ${failedItems.length} failed`
                    : ""}
                </span>
              </div>
            ) : null}

            {uploading ? (
              <button
                type="button"
                className="cancelBtn"
                onClick={() => {
                  cancelRef.current = true;
                }}
              >
                Stop upload
              </button>
            ) : (
              <button
                type="button"
                className="uploadSubmit"
                disabled={!items.length || reading}
                onClick={() => startBulk()}
              >
                {items.length
                  ? `Upload ${items.length} sound${items.length === 1 ? "" : "s"} now`
                  : "Select a ZIP to upload"}
              </button>
            )}

            {!uploading && failedItems.length > 0 && (
              <>
                <button
                  type="button"
                  className="retryBtn"
                  onClick={() => startBulk(failedItems)}
                >
                  Retry failed ({failedItems.length})
                </button>
                <ul className="previewList failedList">
                  {failedItems.slice(0, 10).map((item, i) => (
                    <li key={i}>
                      <span>{item.fileName}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={startSingle} className="form singleForm">
          <input
            value={singleTitle}
            onChange={(e) => setSingleTitle(e.target.value)}
            placeholder="Sound title (blank = same file name)"
          />
          <CategorySelect
            value={singleCategory}
            onChange={setSingleCategory}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
          />
          <input
            type="file"
            accept="audio/*"
            required
            onChange={(e) => setSingleFile(e.target.files?.[0] || null)}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={trending}
              onChange={(e) => setTrending(e.target.checked)}
            />
            Mark as Trending 🔥
          </label>
          <button className="uploadSubmit" disabled={uploading}>
            {uploading ? "Uploading..." : "Upload Sound"}
          </button>
        </form>
      )}

      {msg && <p className="success">{msg}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function SoundList({
  sounds,
  busy,
  error,
}: {
  sounds: Sound[];
  busy: boolean;
  error?: string;
}) {
  if (busy) return <p className="muted">Loading...</p>;
  if (error) return <p className="error">{error}</p>;
  if (!sounds.length) return <p className="muted">No sounds found.</p>;
  return (
    <div className="soundGrid">
      {sounds.map((s) => (
        <div className="soundCard" key={s.id}>
          <div className="soundTop">
            <div>
              <span className="soundCategory">{s.category}</span>
              <h3>{s.title}</h3>
            </div>
            {s.trending && <span className="trendBadge">🔥 Trending</span>}
          </div>
          {s.description && <p className="muted">{s.description}</p>}
          <audio controls preload="none" src={s.file_url} />
          <div className="soundBottom">
            <a
              className="downloadBtn"
              href={s.file_url}
              download={s.file_name || s.title}
            >
              Download
            </a>
            {s.file_name && <span className="fileName">{s.file_name}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

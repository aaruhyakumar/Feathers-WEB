import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export type AllowedMediaExt = "jpg" | "png" | "webp" | "avif" | "glb";
export type AllowedPrivateFileExt = "pdf" | "jpg" | "png" | "webp";
export type PrivateStorageCategory = "invoices" | "returns";

export interface StoredMediaResult {
  key: string;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StoredPrivateFileResult {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageProvider {
  putProductMedia(params: {
    buffer: Buffer;
    ext: AllowedMediaExt;
    mimeType: string;
  }): Promise<StoredMediaResult>;
  readProductMedia(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  deleteProductMedia(filename: string): Promise<void>;
  putPrivateFile(params: {
    category: PrivateStorageCategory;
    buffer: Buffer;
    ext: AllowedPrivateFileExt;
    mimeType: string;
    preferredName?: string;
  }): Promise<StoredPrivateFileResult>;
  readPrivateFile(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  deletePrivateFile(storageKey: string): Promise<void>;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_MODEL_BYTES = 15 * 1024 * 1024; // 15 MB
const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|avif|glb)$/;
const SAFE_PRIVATE_KEY_RE = /^(invoices|returns)\/[a-zA-Z0-9_-]{3,80}\.(pdf|jpg|png|webp)$/;

const EXT_TO_MIME: Record<AllowedMediaExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  glb: "model/gltf-binary",
};

const PRIVATE_EXT_TO_MIME: Record<AllowedPrivateFileExt, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function validateReturnEvidenceUpload(params: {
  declaredMime: string;
  originalName: string;
  buffer: Buffer;
}): { ok: true; ext: "jpg" | "png" | "webp"; mimeType: string } | { ok: false; error: string } {
  const checked = validateProductMediaUpload(params);
  if (!checked.ok) return checked;
  if (checked.ext !== "jpg" && checked.ext !== "png" && checked.ext !== "webp") {
    return {
      ok: false,
      error: "Return evidence images must be JPG, PNG, or WebP.",
    };
  }
  return { ok: true, ext: checked.ext, mimeType: checked.mimeType };
}

export function validateProductMediaUpload(params: {
  declaredMime: string;
  originalName: string;
  buffer: Buffer;
}): { ok: true; ext: AllowedMediaExt; mimeType: string } | { ok: false; error: string } {
  const { declaredMime, originalName, buffer } = params;
  if (buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }

  const lowerName = originalName.trim().toLowerCase();
  const mime = declaredMime.trim().toLowerCase();

  let ext: AllowedMediaExt | null = null;
  if (mime === "image/jpeg" || mime === "image/jpg" || lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    ext = "jpg";
  } else if (mime === "image/png" || lowerName.endsWith(".png")) {
    ext = "png";
  } else if (mime === "image/webp" || lowerName.endsWith(".webp")) {
    ext = "webp";
  } else if (mime === "image/avif" || lowerName.endsWith(".avif")) {
    ext = "avif";
  } else if (
    mime === "model/gltf-binary" ||
    mime === "application/octet-stream" && lowerName.endsWith(".glb") ||
    lowerName.endsWith(".glb")
  ) {
    ext = "glb";
  }

  if (!ext) {
    return {
      ok: false,
      error: "Unsupported file format. Allowed: JPG, PNG, WebP, AVIF, and binary GLB.",
    };
  }

  const maxSize = ext === "glb" ? MAX_MODEL_BYTES : MAX_IMAGE_BYTES;
  if (buffer.length > maxSize) {
    return {
      ok: false,
      error: `File exceeds maximum allowed size (${Math.round(maxSize / (1024 * 1024))} MB).`,
    };
  }

  // Magic-byte signature check
  if (ext === "jpg") {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, error: "File contents do not match JPEG image signature." };
    }
  } else if (ext === "png") {
    if (
      buffer.length < 8 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { ok: false, error: "File contents do not match PNG image signature." };
    }
  } else if (ext === "webp") {
    if (
      buffer.length < 12 ||
      buffer.toString("ascii", 0, 4) !== "RIFF" ||
      buffer.toString("ascii", 8, 12) !== "WEBP"
    ) {
      return { ok: false, error: "File contents do not match WebP image signature." };
    }
  } else if (ext === "avif") {
    if (buffer.length < 12 || buffer.toString("ascii", 4, 8) !== "ftyp") {
      return { ok: false, error: "File contents do not match AVIF image signature." };
    }
  } else if (ext === "glb") {
    if (buffer.length < 4 || buffer.toString("ascii", 0, 4) !== "glTF") {
      return { ok: false, error: "File contents do not match binary glTF (.glb) signature." };
    }
  }

  return { ok: true, ext, mimeType: EXT_TO_MIME[ext] };
}

class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;
  private readonly privateBaseDir: string;

  constructor() {
    this.baseDir = path.resolve(process.cwd(), ".data", "uploads", "products");
    this.privateBaseDir = path.resolve(process.cwd(), ".data", "private-storage");
  }

  private resolveSafeFile(filename: string): string | null {
    if (!SAFE_FILENAME_RE.test(filename)) return null;
    const resolved = path.resolve(this.baseDir, filename);
    if (!resolved.startsWith(this.baseDir + path.sep)) return null;
    return resolved;
  }

  private resolveSafePrivateKey(storageKey: string): string | null {
    const normalized = storageKey.replaceAll("\\", "/").trim();
    if (!SAFE_PRIVATE_KEY_RE.test(normalized)) return null;
    const resolved = path.resolve(this.privateBaseDir, normalized);
    if (!resolved.startsWith(this.privateBaseDir + path.sep)) return null;
    return resolved;
  }

  async putProductMedia(params: {
    buffer: Buffer;
    ext: AllowedMediaExt;
    mimeType: string;
  }): Promise<StoredMediaResult> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const filename = `${randomUUID()}.${params.ext}`;
    const fullPath = this.resolveSafeFile(filename);
    if (!fullPath) {
      throw new Error("Invalid media storage destination.");
    }
    await fs.writeFile(fullPath, params.buffer);
    return {
      key: `products/${filename}`,
      filename,
      url: `/api/media/products/${filename}`,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  async readProductMedia(
    filename: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const fullPath = this.resolveSafeFile(filename);
    if (!fullPath) return null;
    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(filename).slice(1) as AllowedMediaExt;
      return {
        buffer,
        mimeType: EXT_TO_MIME[ext] ?? "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  async deleteProductMedia(filename: string): Promise<void> {
    const fullPath = this.resolveSafeFile(filename);
    if (!fullPath) return;
    await fs.unlink(fullPath).catch(() => {});
  }

  async putPrivateFile(params: {
    category: PrivateStorageCategory;
    buffer: Buffer;
    ext: AllowedPrivateFileExt;
    mimeType: string;
    preferredName?: string;
  }): Promise<StoredPrivateFileResult> {
    const dir = path.resolve(this.privateBaseDir, params.category);
    await fs.mkdir(dir, { recursive: true });
    const baseName = params.preferredName
      ? params.preferredName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 72)
      : randomUUID();
    const filename = `${baseName}.${params.ext}`;
    const key = `${params.category}/${filename}`;
    const fullPath = this.resolveSafePrivateKey(key);
    if (!fullPath) {
      throw new Error("Invalid private storage destination.");
    }
    await fs.writeFile(fullPath, params.buffer);
    return {
      key,
      filename,
      mimeType: PRIVATE_EXT_TO_MIME[params.ext] ?? params.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  async readPrivateFile(
    storageKey: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const fullPath = this.resolveSafePrivateKey(storageKey);
    if (!fullPath) return null;
    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(storageKey).slice(1) as AllowedPrivateFileExt;
      return {
        buffer,
        mimeType: PRIVATE_EXT_TO_MIME[ext] ?? "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  async deletePrivateFile(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePrivateKey(storageKey);
    if (!fullPath) return;
    await fs.unlink(fullPath).catch(() => {});
  }
}

const localProvider = new LocalDiskStorageProvider();

export function getStorageProvider(): StorageProvider {
  // Future Phase: Swap to Cloudflare R2 adapter when R2_BUCKET & R2_ACCESS_KEY_ID are configured.
  return localProvider;
}

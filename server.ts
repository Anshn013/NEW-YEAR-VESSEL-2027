import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DEFAULT_SLUG = 'anshin-2027';
const DEFAULT_OWNER_NAME = 'Anshin';
const UNLOCK_TIMESTAMP = new Date('2027-01-01T00:00:00Z').getTime();

const MAX_SENDER_NAME_LEN = 60;
const MAX_MESSAGE_LEN = 4000;
const MAX_IMAGES = 3;
const MAX_IMAGE_DATA_URL_LEN = 550_000; // ~400KB raw image
const MAX_AUDIO_DATA_URL_LEN = 1_800_000; // ~1.3MB compressed audio
const MAX_VOICE_DURATION_LEN = 12;
const MAX_OWNER_NAME_LEN = 50;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const ALLOWED_MOODS = new Set(['slate', 'sand', 'burgundy', 'teal']);
const ALLOWED_THEMES = new Set(['slate', 'teal', 'champagne', 'burgundy']);
const ALLOWED_WRAPS = new Set(['ribbon', 'wax', 'lantern', 'origami']);
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;
const IMAGE_DATA_URL_PATTERN = /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/;
const AUDIO_DATA_URL_PATTERN = /^data:audio\/(webm|mp4|mpeg|ogg|wav|x-m4a)(;codecs=[a-zA-Z0-9.,]+)?;base64,[A-Za-z0-9+/=]+$/;

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'vessels.json');
if (!DATA_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid data file path');
}

type MoodKey = 'slate' | 'sand' | 'burgundy' | 'teal';
type WaterTheme = 'slate' | 'teal' | 'champagne' | 'burgundy';
type WrapStyle = 'ribbon' | 'wax' | 'lantern' | 'origami';

interface StoredImage {
  dataUrl: string;
}

interface StoredGift {
  id: string;
  idempotencyKey?: string;
  senderName: string;
  date: string;
  createdAt: number;
  mood: MoodKey;
  wrapStyle: WrapStyle;
  isSealed: boolean;
  isOpenedByOwner: boolean;
  message: string;
  images: StoredImage[];
  audioUrl: string | null;
  voiceDuration: string;
}

interface StoredVessel {
  slug: string;
  ownerName: string;
  theme: WaterTheme;
  createdAt: number;
  passwordSalt: string | null;
  passwordHash: string | null;
  gifts: StoredGift[];
}

interface DatabaseShape {
  vessels: Record<string, StoredVessel>;
}

interface SessionEntry {
  slug: string;
  expiresAt: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

// =========================================================================
// In-memory session & rate-limit stores
// =========================================================================
const sessions = new Map<string, SessionEntry>();
const rateBuckets = new Map<string, RateBucket>();

function pruneSessionsAndBuckets(): void {
  const now = Date.now();
  for (const [token, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) {
      sessions.delete(token);
    }
  }
  for (const [key, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }
}

setInterval(pruneSessionsAndBuckets, 5 * 60 * 1000).unref();

function checkRateLimit(bucketKey: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

// =========================================================================
// Password hashing (crypto.scrypt + timingSafeEqual)
// =========================================================================
function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordHash(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function issueSession(slug: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, {
    slug,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 10 ? token : null;
}

function requireVesselOwner(req: Request, res: Response, next: NextFunction): void {
  const slug = String(req.params.slug || '').toLowerCase();
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Owner sign-in required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  if (session.slug !== slug) {
    res.status(403).json({ error: 'Access denied for this vessel.' });
    return;
  }
  next();
}

// =========================================================================
// Serialized atomic JSON file persistence
// =========================================================================
let writeQueue: Promise<void> = Promise.resolve();
let dbCache: DatabaseShape | null = null;

async function ensureDbLoaded(): Promise<DatabaseShape> {
  if (dbCache) return dbCache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseShape>;
    if (parsed && typeof parsed.vessels === 'object' && parsed.vessels !== null) {
      dbCache = { vessels: parsed.vessels as Record<string, StoredVessel> };
    } else {
      dbCache = { vessels: {} };
    }
  } catch {
    dbCache = { vessels: {} };
  }

  // Ensure default vessel always exists cleanly with ZERO sample gifts
  if (!dbCache.vessels[DEFAULT_SLUG]) {
    dbCache.vessels[DEFAULT_SLUG] = {
      slug: DEFAULT_SLUG,
      ownerName: DEFAULT_OWNER_NAME,
      theme: 'slate',
      createdAt: Date.now(),
      passwordSalt: null,
      passwordHash: null,
      gifts: [],
    };
    await persistDb(dbCache);
  }
  return dbCache;
}

async function writeFileAtomic(snapshot: DatabaseShape): Promise<void> {
  const payload = JSON.stringify(snapshot);
  const tmpFile = path.resolve(DATA_DIR, `vessels.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp file path');
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(tmpFile, payload, 'utf8');
  await fs.rename(tmpFile, DATA_FILE);
}

function persistDb(snapshot: DatabaseShape): Promise<void> {
  const job = writeQueue.then(() => writeFileAtomic(snapshot));
  writeQueue = job.catch(() => {});
  return job;
}

function mutateDb<T>(fn: (db: DatabaseShape) => T | Promise<T>): Promise<{ result: T }> {
  const run = async () => {
    const db = await ensureDbLoaded();
    const result = await fn(db);
    await writeFileAtomic(db);
    return { result };
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => {},
    () => {}
  );
  return next;
}

function toPublicGift(gift: StoredGift) {
  return {
    id: gift.id,
    senderName: gift.senderName,
    date: gift.date,
    createdAt: gift.createdAt,
    mood: gift.mood,
    wrapStyle: gift.wrapStyle,
    isSealed: gift.isSealed,
    hasPhotos: gift.images.length > 0,
    hasVoice: Boolean(gift.audioUrl),
    isOpenedByOwner: gift.isOpenedByOwner,
  };
}

function toOwnerGift(gift: StoredGift) {
  const lockedUntilNewYear = gift.isSealed && Date.now() < UNLOCK_TIMESTAMP;
  return {
    ...toPublicGift(gift),
    isLockedUntilNewYear: lockedUntilNewYear,
    message: lockedUntilNewYear ? null : gift.message,
    images: lockedUntilNewYear ? [] : gift.images,
    audioUrl: lockedUntilNewYear ? null : gift.audioUrl,
    voiceDuration: gift.voiceDuration,
  };
}

function slugifyBase(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24);
  return cleaned || 'vessel';
}

function generateUniqueSlug(db: DatabaseShape, ownerName: string): string {
  const base = slugifyBase(ownerName);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${base}-2027-${suffix}`;
    if (!db.vessels[candidate]) return candidate;
  }
  return `${base}-2027-${crypto.randomBytes(4).toString('hex')}`;
}

function getDefaultEnvPasscode(): string {
  return (process.env.OWNER_PASSCODE || '').trim();
}

function isVesselClaimed(vessel: StoredVessel): boolean {
  if (vessel.slug === DEFAULT_SLUG && getDefaultEnvPasscode().length > 0) {
    return true;
  }
  return Boolean(vessel.passwordSalt && vessel.passwordHash);
}

// =========================================================================
// Express Application
// =========================================================================
async function startServer() {
  await ensureDbLoaded();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers (avoid X-Frame-Options so AI Studio iframe preview works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // -----------------------------------------------------------------------
  // PUBLIC: Create a new blank vessel with a unique slug & hashed password
  // -----------------------------------------------------------------------
  app.post('/api/vessels', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`create:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many vessels created recently. Please try again later.' });
      return;
    }

    const rawName = typeof req.body?.ownerName === 'string' ? req.body.ownerName.trim() : '';
    const rawTheme = typeof req.body?.theme === 'string' ? req.body.theme.trim() : 'slate';
    const rawPassword = typeof req.body?.ownerPassword === 'string' ? req.body.ownerPassword : '';

    if (!rawName || rawName.length > MAX_OWNER_NAME_LEN) {
      res.status(400).json({ error: `Please enter a name (1–${MAX_OWNER_NAME_LEN} characters).` });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Owner password must be between 6 and 128 characters.' });
      return;
    }
    const theme: WaterTheme = ALLOWED_THEMES.has(rawTheme) ? (rawTheme as WaterTheme) : 'slate';
    const { salt, hash } = hashPassword(rawPassword);

    try {
      const { result: created } = await mutateDb((db) => {
        const slug = generateUniqueSlug(db, rawName);
        const vessel: StoredVessel = {
          slug,
          ownerName: rawName,
          theme,
          createdAt: Date.now(),
          passwordSalt: salt,
          passwordHash: hash,
          gifts: [],
        };
        db.vessels[slug] = vessel;
        return vessel;
      });

      const token = issueSession(created.slug);
      res.status(201).json({
        slug: created.slug,
        ownerName: created.ownerName,
        theme: created.theme,
        createdAt: created.createdAt,
        giftCount: 0,
        isClaimed: true,
        usesEnvPasscode: false,
        gifts: [],
        ownerToken: token,
      });
    } catch {
      res.status(500).json({ error: 'Unable to create vessel right now. Please try again.' });
    }
  });

  // -----------------------------------------------------------------------
  // PUBLIC: Read vessel public metadata & wrapped gift envelopes ONLY
  // NEVER returns private message contents, images, audio, or credentials
  // -----------------------------------------------------------------------
  app.get('/api/vessels/:slug', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      res.status(400).json({ error: 'Invalid vessel URL.' });
      return;
    }

    const db = await ensureDbLoaded();
    const vessel = db.vessels[slug];
    if (!vessel) {
      res.status(404).json({ error: 'Vessel not found.' });
      return;
    }

    const usesEnvPasscode = slug === DEFAULT_SLUG && getDefaultEnvPasscode().length > 0;
    res.json({
      slug: vessel.slug,
      ownerName: vessel.ownerName,
      theme: vessel.theme,
      createdAt: vessel.createdAt,
      giftCount: vessel.gifts.length,
      isClaimed: isVesselClaimed(vessel),
      usesEnvPasscode,
      gifts: vessel.gifts.map(toPublicGift),
    });
  });

  // -----------------------------------------------------------------------
  // PUBLIC: Submit a new private digital gift (no account required)
  // -----------------------------------------------------------------------
  app.post('/api/vessels/:slug/gifts', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      res.status(400).json({ error: 'Invalid vessel URL.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`gift:${slug}:${ip}`, 12, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Slow down a moment—you have dropped several gifts recently.' });
      return;
    }

    // Honeypot anti-spam trap: silently accept without storing
    if (typeof req.body?.website_url === 'string' && req.body.website_url.trim() !== '') {
      res.status(201).json({
        gift: {
          id: `g_hp_${Date.now()}`,
          senderName: 'Anonymous',
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          createdAt: Date.now(),
          mood: 'slate',
          wrapStyle: 'ribbon',
          isSealed: false,
          hasPhotos: false,
          hasVoice: false,
          isOpenedByOwner: false,
        },
        giftCount: 0,
        duplicate: false,
      });
      return;
    }

    const senderNameRaw = typeof req.body?.senderName === 'string' ? req.body.senderName.trim() : '';
    const senderName = (senderNameRaw || 'Anonymous').slice(0, MAX_SENDER_NAME_LEN);
    const messageRaw = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (messageRaw.length > MAX_MESSAGE_LEN) {
      res.status(400).json({ error: `Message is too long (maximum ${MAX_MESSAGE_LEN} characters).` });
      return;
    }

    const moodRaw = typeof req.body?.mood === 'string' ? req.body.mood.trim() : 'slate';
    const mood: MoodKey = ALLOWED_MOODS.has(moodRaw) ? (moodRaw as MoodKey) : 'slate';
    const wrapRaw = typeof req.body?.wrapStyle === 'string' ? req.body.wrapStyle.trim() : 'ribbon';
    const wrapStyle: WrapStyle = ALLOWED_WRAPS.has(wrapRaw) ? (wrapRaw as WrapStyle) : 'ribbon';
    const isSealed = Boolean(req.body?.isSealed);
    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim().length <= 100
        ? req.body.idempotencyKey.trim()
        : undefined;

    // Validate optional compressed polaroid images
    const rawImages: unknown[] = Array.isArray(req.body?.images) ? req.body.images : [];
    if (rawImages.length > MAX_IMAGES) {
      res.status(400).json({ error: `You can attach up to ${MAX_IMAGES} photos.` });
      return;
    }
    const images: StoredImage[] = [];
    for (const item of rawImages) {
      const dataUrl =
        typeof item === 'object' && item !== null && typeof (item as { dataUrl?: unknown }).dataUrl === 'string'
          ? (item as { dataUrl: string }).dataUrl.trim()
          : '';
      if (!dataUrl || dataUrl.length > MAX_IMAGE_DATA_URL_LEN || !IMAGE_DATA_URL_PATTERN.test(dataUrl)) {
        res.status(400).json({ error: 'One of the attached photos is invalid or too large.' });
        return;
      }
      images.push({ dataUrl });
    }

    // Validate optional voice note audio
    let audioUrl: string | null = null;
    if (typeof req.body?.audioUrl === 'string' && req.body.audioUrl.trim()) {
      const candidateAudio = req.body.audioUrl.trim();
      if (candidateAudio.length > MAX_AUDIO_DATA_URL_LEN || !AUDIO_DATA_URL_PATTERN.test(candidateAudio)) {
        res.status(400).json({ error: 'Voice note format is unsupported or recording is too large.' });
        return;
      }
      audioUrl = candidateAudio;
    }

    const voiceDuration =
      typeof req.body?.voiceDuration === 'string'
        ? req.body.voiceDuration.trim().slice(0, MAX_VOICE_DURATION_LEN) || '0:00'
        : '0:00';

    if (!messageRaw && images.length === 0 && !audioUrl) {
      res.status(400).json({ error: 'Please write a message, attach a photo, or record a voice note.' });
      return;
    }

    const message =
      messageRaw ||
      (audioUrl ? 'Sent a voice note for 2027.' : 'Shared a polaroid memory for 2027.');

    try {
      const { result } = await mutateDb((db) => {
        const vessel = db.vessels[slug];
        if (!vessel) {
          return { notFound: true as const };
        }

        // Prevent duplicate submissions from retries or rapid double-taps
        if (idempotencyKey) {
          const existing = vessel.gifts.find((g) => g.idempotencyKey === idempotencyKey);
          if (existing) {
            return {
              notFound: false as const,
              duplicate: true,
              gift: existing,
              giftCount: vessel.gifts.length,
            };
          }
        }

        const now = Date.now();
        const gift: StoredGift = {
          id: `g_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey,
          senderName,
          date: new Date(now).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          createdAt: now,
          mood,
          wrapStyle,
          isSealed,
          isOpenedByOwner: false,
          message,
          images,
          audioUrl,
          voiceDuration,
        };

        vessel.gifts.unshift(gift);
        return {
          notFound: false as const,
          duplicate: false,
          gift,
          giftCount: vessel.gifts.length,
        };
      });

      if (result.notFound) {
        res.status(404).json({ error: 'Vessel not found.' });
        return;
      }

      res.status(result.duplicate ? 200 : 201).json({
        gift: toPublicGift(result.gift),
        giftCount: result.giftCount,
        duplicate: result.duplicate,
      });
    } catch {
      res.status(500).json({ error: 'Failed to save your gift. Please try again.' });
    }
  });

  // -----------------------------------------------------------------------
  // AUTH: First-run owner password claim (only when unclaimed & no env secret)
  // -----------------------------------------------------------------------
  app.post('/api/vessels/:slug/auth/claim', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      res.status(400).json({ error: 'Invalid vessel URL.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`claim:${slug}:${ip}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please try again later.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Choose a password between 6 and 128 characters.' });
      return;
    }

    try {
      const { result } = await mutateDb((db) => {
        const vessel = db.vessels[slug];
        if (!vessel) return { status: 'not_found' as const };
        if (isVesselClaimed(vessel)) return { status: 'already_claimed' as const };

        const { salt, hash } = hashPassword(password);
        vessel.passwordSalt = salt;
        vessel.passwordHash = hash;
        return { status: 'claimed' as const };
      });

      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Vessel not found.' });
        return;
      }
      if (result.status === 'already_claimed') {
        res.status(409).json({ error: 'This vessel already has an owner password. Please sign in.' });
        return;
      }

      const token = issueSession(slug);
      res.status(201).json({ ownerToken: token, slug });
    } catch {
      res.status(500).json({ error: 'Could not set owner password right now.' });
    }
  });

  // -----------------------------------------------------------------------
  // AUTH: Owner sign-in returning a server-verified Bearer token
  // -----------------------------------------------------------------------
  app.post('/api/vessels/:slug/auth/login', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      res.status(400).json({ error: 'Invalid vessel URL.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${slug}:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter your owner password.' });
      return;
    }

    const db = await ensureDbLoaded();
    const vessel = db.vessels[slug];
    if (!vessel) {
      res.status(404).json({ error: 'Vessel not found.' });
      return;
    }

    const envPasscode = slug === DEFAULT_SLUG ? getDefaultEnvPasscode() : '';
    let valid = false;
    if (envPasscode.length > 0) {
      // Configured OWNER_PASSCODE always overrides any claimed fallback hash
      valid = verifyEnvPasscode(password, envPasscode);
    } else if (vessel.passwordSalt && vessel.passwordHash) {
      valid = verifyPasswordHash(password, vessel.passwordSalt, vessel.passwordHash);
    } else {
      res.status(409).json({ error: 'Owner password has not been set up yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }

    const token = issueSession(slug);
    res.json({ ownerToken: token, slug });
  });

  // -----------------------------------------------------------------------
  // AUTH: Revoke owner session token
  // -----------------------------------------------------------------------
  app.post('/api/vessels/:slug/auth/logout', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  // -----------------------------------------------------------------------
  // PROTECTED OWNER ROUTES (require Bearer token scoped to :slug)
  // -----------------------------------------------------------------------
  app.get('/api/vessels/:slug/owner/gifts', requireVesselOwner, async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    const db = await ensureDbLoaded();
    const vessel = db.vessels[slug];
    if (!vessel) {
      res.status(404).json({ error: 'Vessel not found.' });
      return;
    }

    const gifts = vessel.gifts.map(toOwnerGift);
    const totalCount = gifts.length;
    const sealedCount = gifts.filter((g) => g.isLockedUntilNewYear).length;
    const unopenedCount = gifts.filter((g) => !g.isLockedUntilNewYear && !g.isOpenedByOwner).length;

    res.json({
      slug: vessel.slug,
      ownerName: vessel.ownerName,
      theme: vessel.theme,
      stats: {
        totalCount,
        sealedCount,
        unopenedCount,
        openableCount: totalCount - sealedCount,
      },
      gifts,
    });
  });

  app.post(
    '/api/vessels/:slug/owner/gifts/:giftId/open',
    requireVesselOwner,
    async (req: Request, res: Response) => {
      const slug = String(req.params.slug || '').toLowerCase();
      const giftId = String(req.params.giftId || '');
      try {
        const { result } = await mutateDb((db) => {
          const vessel = db.vessels[slug];
          if (!vessel) return { status: 'vessel_missing' as const };
          const gift = vessel.gifts.find((g) => g.id === giftId);
          if (!gift) return { status: 'gift_missing' as const };

          if (gift.isSealed && Date.now() < UNLOCK_TIMESTAMP) {
            return { status: 'locked' as const, gift };
          }
          gift.isOpenedByOwner = true;
          return { status: 'ok' as const, gift };
        });

        if (result.status === 'vessel_missing' || result.status === 'gift_missing') {
          res.status(404).json({ error: 'Gift not found.' });
          return;
        }
        res.json({ gift: toOwnerGift(result.gift) });
      } catch {
        res.status(500).json({ error: 'Failed to open gift.' });
      }
    }
  );

  app.delete(
    '/api/vessels/:slug/owner/gifts/:giftId',
    requireVesselOwner,
    async (req: Request, res: Response) => {
      const slug = String(req.params.slug || '').toLowerCase();
      const giftId = String(req.params.giftId || '');
      try {
        const { result } = await mutateDb((db) => {
          const vessel = db.vessels[slug];
          if (!vessel) return { status: 'vessel_missing' as const };
          const before = vessel.gifts.length;
          vessel.gifts = vessel.gifts.filter((g) => g.id !== giftId);
          if (vessel.gifts.length === before) return { status: 'gift_missing' as const };
          return { status: 'ok' as const, giftCount: vessel.gifts.length };
        });

        if (result.status !== 'ok') {
          res.status(404).json({ error: 'Gift not found.' });
          return;
        }
        res.json({ ok: true, giftCount: result.giftCount });
      } catch {
        res.status(500).json({ error: 'Failed to delete gift.' });
      }
    }
  );

  app.patch('/api/vessels/:slug/owner/theme', requireVesselOwner, async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    const rawTheme = typeof req.body?.theme === 'string' ? req.body.theme.trim() : '';
    if (!ALLOWED_THEMES.has(rawTheme)) {
      res.status(400).json({ error: 'Invalid water theme.' });
      return;
    }

    try {
      const { result } = await mutateDb((db) => {
        const vessel = db.vessels[slug];
        if (!vessel) return false;
        vessel.theme = rawTheme as WaterTheme;
        return true;
      });
      if (!result) {
        res.status(404).json({ error: 'Vessel not found.' });
        return;
      }
      res.json({ ok: true, theme: rawTheme });
    } catch {
      res.status(500).json({ error: 'Failed to update theme.' });
    }
  });

  app.get('/api/vessels/:slug/owner/export', requireVesselOwner, async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').toLowerCase();
    const db = await ensureDbLoaded();
    const vessel = db.vessels[slug];
    if (!vessel) {
      res.status(404).json({ error: 'Vessel not found.' });
      return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="${slug}-gifts.json"`);
    res.json({
      vessel: {
        slug: vessel.slug,
        ownerName: vessel.ownerName,
        exportedAt: new Date().toISOString(),
        totalGifts: vessel.gifts.length,
      },
      gifts: vessel.gifts.map(toOwnerGift),
    });
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // -----------------------------------------------------------------------
  // Frontend Serving (Vite middleware in dev, dist/ static in production)
  // -----------------------------------------------------------------------
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`2027 New Year Vessel server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

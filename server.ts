import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';

type NoticeSourceType =
  | 'CEHRD'
  | 'MOEST'
  | 'TSC'
  | 'पालिका वेबसाइट'
  | 'शिक्षा इकाइ'
  | 'सूचना पाटी'
  | 'Facebook'
  | 'TikTok'
  | 'समाचार'
  | 'अन्य';

interface SaruwaNotice {
  id: string;
  title: string;
  sourceType: NoticeSourceType;
  sourceName?: string;
  location?: string;
  postedByName?: string;
  postedByUserId?: string;
  reportCount?: number;
  imageUrl?: string;
  externalUrl?: string;
  description: string;
  publishedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_NOTICES = 80;
const MAX_IMAGE_DATA_URL_LEN = 2_800_000; // ~2 MB binary image base64

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'saruwa-notices.json');

const ALLOWED_SOURCE_TYPES = new Set<NoticeSourceType>([
  'CEHRD',
  'MOEST',
  'TSC',
  'पालिका वेबसाइट',
  'शिक्षा इकाइ',
  'सूचना पाटी',
  'Facebook',
  'TikTok',
  'समाचार',
  'अन्य',
]);

const INITIAL_NOTICES: SaruwaNotice[] = [
  {
    id: 'notice-sample-1',
    title: 'पारस्परिक सरुवाका लागि अनुसूची–१७ र दुवै विद्यालयको सहमति पत्र तयारी सम्बन्धी जानकारी',
    sourceType: 'शिक्षा इकाइ',
    description:
      'आपसी सहमतिमा पारस्परिक सरुवा निवेदन पेश गर्दा अनुसूची–१७ को फारम, दुवै विद्यालय व्यवस्थापन समितिको सहमति पत्र, स्थायी नियुक्ति पत्र र नागरिकताको प्रतिलिपि क्रमबद्ध रूपमा संलग्न गर्न सहजीकरण गरिएको छ। यस पोर्टलको म्याच कार्डबाटै अनुसूची–१७ र सहमति पत्र PDF डाउनलोड गर्न सकिन्छ।',
    publishedAt: '२०८३-०९-०२',
  },
  {
    id: 'notice-sample-2',
    title: 'अन्तर-पालिका र अन्तर-जिल्ला सरुवा निवेदन दर्ता गर्दा ध्यान दिनुपर्ने मुख्य बुँदाहरू',
    sourceType: 'पालिका वेबसाइट',
    description:
      'शिक्षकहरूले सरुवा आवेदन भर्दा तह, विषय र हाल कार्यरत पालिका सही रूपमा उल्लेख गर्नुहोस्। दुवै तर्फबाट मिल्ने शिक्षक भेटिएपछि मात्र स्थानीय तहको सिफारिस तथा शिक्षा विकास तथा समन्वय इकाइको प्रक्रिया अगाडि बढाउन अनुरोध गरिन्छ।',
    publishedAt: '२०८३-०८-२९',
  },
  {
    id: 'notice-sample-3',
    title: '२-जना, ३-जना र ४-जना चक्रीय सरुवा सहजीकरण सम्बन्धी अद्यावधिक',
    sourceType: 'Facebook',
    description:
      'एउटै तह र विषयका शिक्षकहरूबीच सीधा २-जना (A ⇄ B) मात्र नभई अब ३-जना (A → B → C → A) र ४-जना (A → B → C → D → A) चक्रीय म्याच खोज्ने सुविधा पनि उपलब्ध छ। म्याच पूरा भएपछि मात्र समूहमा रहेका शिक्षकहरूको सम्पर्क नम्बर र WhatsApp खुल्नेछ।',
    publishedAt: '२०८३-०८-२५',
  },
];

function sanitizeHttpUrl(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeImageUrl(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_DATA_URL_LEN) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

function stripTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitleKey(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 80);
}

function loadNoticesFromDisk(): SaruwaNotice[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, MAX_NOTICES);
      }
    }
  } catch {
    // Fall back to starter notices
  }
  return [...INITIAL_NOTICES];
}

function saveNoticesToDisk(list: SaruwaNotice[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(list.slice(0, MAX_NOTICES), null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

let notices: SaruwaNotice[] = loadNoticesFromDisk();
const sseClients = new Set<Response>();

function broadcastNotice(notice: SaruwaNotice): void {
  const payload = `data: ${JSON.stringify({ type: 'notice', notice })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function addNoticeIfUnique(candidate: SaruwaNotice): boolean {
  const titleKey = normalizeTitleKey(candidate.title);
  if (!titleKey) return false;

  const candidateUrl = candidate.externalUrl ? candidate.externalUrl.trim().toLowerCase() : '';
  const isDuplicate = notices.some((existing) => {
    if (candidateUrl && existing.externalUrl?.trim().toLowerCase() === candidateUrl) {
      return true;
    }
    return normalizeTitleKey(existing.title) === titleKey;
  });
  if (isDuplicate) return false;

  notices = [candidate, ...notices].slice(0, MAX_NOTICES);
  saveNoticesToDisk(notices);
  broadcastNotice(candidate);
  return true;
}

function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '3mb' }));

  // Fetch all notices
  app.get('/api/notices', (_req: Request, res: Response) => {
    res.json({ notices });
  });

  // Teacher / community notice sharing endpoint
  app.post('/api/notices', (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};

    const title = typeof body.title === 'string' ? stripTags(body.title).slice(0, 200) : '';
    const location =
      typeof body.location === 'string' ? stripTags(body.location).slice(0, 120) : '';
    const description =
      typeof body.description === 'string' ? stripTags(body.description).slice(0, 1200) : '';
    const postedByName =
      typeof body.postedByName === 'string' ? stripTags(body.postedByName).slice(0, 100) : '';
    const postedByUserId =
      typeof body.postedByUserId === 'string' ? stripTags(body.postedByUserId).slice(0, 80) : '';
    const sourceRaw = typeof body.sourceType === 'string' ? body.sourceType.trim() : '';
    const sourceType: NoticeSourceType = ALLOWED_SOURCE_TYPES.has(sourceRaw as NoticeSourceType)
      ? (sourceRaw as NoticeSourceType)
      : 'Facebook';

    const rawExternal = typeof body.externalUrl === 'string' ? body.externalUrl.trim() : '';
    const externalUrl = sanitizeHttpUrl(rawExternal);
    if (rawExternal && !externalUrl) {
      res.status(400).json({ error: 'कृपया मान्य https:// वा http:// लिङ्क मात्र राख्नुहोस्।' });
      return;
    }

    const rawImage = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const imageUrl = sanitizeImageUrl(rawImage);
    if (rawImage && !imageUrl) {
      res.status(400).json({ error: 'फोटोको ढाँचा अमान्य छ (PNG/JPG/WebP/GIF, अधिकतम २ MB)।' });
      return;
    }

    if (!title || !description) {
      res.status(400).json({ error: 'कृपया सूचनाको शीर्षक र संक्षिप्त विवरण भर्नुहोस्।' });
      return;
    }

    const notice: SaruwaNotice = {
      id: `user-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      title,
      location: location || undefined,
      sourceType,
      postedByName: postedByName || 'शिक्षक प्रयोगकर्ता',
      postedByUserId: postedByUserId || undefined,
      reportCount: 0,
      externalUrl: externalUrl ?? undefined,
      imageUrl: imageUrl ?? undefined,
      description,
      publishedAt: new Date().toISOString().split('T')[0],
    };

    const inserted = addNoticeIfUnique(notice);
    if (!inserted) {
      res.status(409).json({ error: 'यस्तै सूचना पहिले नै प्रकाशित भइसकेको छ।' });
      return;
    }

    res.status(201).json({ notice });
  });

  // Report fake / spam notice endpoint
  app.post('/api/notices/:id/report', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const idx = notices.findIndex((n) => n.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'सूचना भेटिएन।' });
      return;
    }

    const updated: SaruwaNotice = {
      ...notices[idx],
      reportCount: (notices[idx].reportCount ?? 0) + 1,
    };
    notices = [...notices.slice(0, idx), updated, ...notices.slice(idx + 1)];
    saveNoticesToDisk(notices);
    res.json({ notice: updated });
  });

  // Real-time Server-Sent Events stream for instant notice alerts
  app.get('/api/notices/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'connected', count: notices.length })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Protected Facebook Page Auto-Bridge Webhook (for Make.com / Zapier automation)
  app.post('/api/facebook-notice-webhook', (req: Request, res: Response) => {
    const configuredSecret = process.env.FACEBOOK_WEBHOOK_SECRET?.trim() ?? '';
    if (!configuredSecret) {
      res.status(503).json({
        error: 'FACEBOOK_WEBHOOK_SECRET is not configured on the server.',
      });
      return;
    }

    const providedHeader = String(req.headers['x-webhook-secret'] ?? '');
    if (!providedHeader || !timingSafeSecretMatch(providedHeader, configuredSecret)) {
      res.status(401).json({ error: 'Unauthorized webhook request.' });
      return;
    }

    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const title = typeof body.title === 'string' ? stripTags(body.title).slice(0, 220) : '';
    const description =
      typeof body.description === 'string' ? stripTags(body.description).slice(0, 1000) : '';
    const externalUrl = sanitizeHttpUrl(body.externalUrl ?? body.link ?? body.url) ?? undefined;
    const imageUrl = sanitizeImageUrl(body.imageUrl ?? body.image) ?? undefined;
    const location =
      typeof body.location === 'string' ? stripTags(body.location).slice(0, 120) : undefined;

    if (!title || !description) {
      res.status(400).json({ error: 'Both title and description strings are required.' });
      return;
    }

    const notice: SaruwaNotice = {
      id: `fb-${crypto.createHash('sha1').update(`${externalUrl ?? ''}:${title}:${Date.now()}`).digest('hex').slice(0, 12)}`,
      title,
      sourceType: 'Facebook',
      location,
      postedByName: 'आधिकारिक Facebook पेज',
      externalUrl,
      imageUrl,
      description,
      publishedAt: new Date().toISOString().split('T')[0],
    };

    const inserted = addNoticeIfUnique(notice);
    res.status(inserted ? 201 : 200).json({
      inserted,
      notice: inserted ? notice : null,
      message: inserted ? 'Notice published and broadcasted.' : 'Duplicate notice skipped.',
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

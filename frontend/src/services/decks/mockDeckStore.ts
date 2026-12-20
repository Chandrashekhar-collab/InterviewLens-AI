import type {
  DeckFileFormat,
  PptDeckDetailResponse,
  PptDeckResponse,
  PptSlideItem,
} from '../../types/api';
import type { PresentationConfig } from '../../types/session';
import { DECK_MAX_SLIDES, validateDeckFileSelection } from '../api/deckApi';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Generates a clean light-SaaS SVG slide preview data URI for Local Mock Mode decks
 * so the interactive Slide Viewer can display crisp visual slides without network calls.
 */
export function buildMockSlideSvgDataUrl(params: {
  slideNumber: number;
  totalSlides: number;
  deckTitle: string;
  slideTitle: string;
  bodyText: string;
  badgeLabel: string;
}): string {
  const { slideNumber, totalSlides, deckTitle, slideTitle, bodyText, badgeLabel } = params;
  const titleLines = wrapTextLines(slideTitle, 44, 2);
  const rawBullets = bodyText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const displayLines: string[] = [];
  for (const bullet of rawBullets) {
    for (const wrapped of wrapTextLines(bullet, 68, 2)) {
      displayLines.push(wrapped);
      if (displayLines.length >= 6) break;
    }
    if (displayLines.length >= 6) break;
  }

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="72" y="${178 + idx * 46}" font-family="system-ui,Segoe UI,sans-serif" font-size="34" font-weight="700" fill="#171717">${escapeXml(line)}</text>`,
    )
    .join('');

  const bodyStartY = 235 + Math.max(0, titleLines.length - 1) * 44;
  const bodySvg =
    displayLines.length > 0
      ? displayLines
          .map(
            (line, idx) =>
              `<text x="92" y="${bodyStartY + idx * 44}" font-family="system-ui,Segoe UI,sans-serif" font-size="22" fill="#374151">${escapeXml(line)}</text>`,
          )
          .join('')
      : `<text x="72" y="${bodyStartY}" font-family="system-ui,Segoe UI,sans-serif" font-size="22" fill="#6B7280">Structured slide preview — review speaker notes below while rehearsing.</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <rect width="1280" height="720" fill="#FFFFFF" />
    <rect x="0" y="0" width="1280" height="8" fill="#16A34A" />
    <rect x="44" y="40" width="1192" height="640" rx="16" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="2" />
    <rect x="72" y="72" width="180" height="32" rx="16" fill="#F0FDF4" stroke="#BBF7D0" stroke-width="1.5" />
    <text x="162" y="93" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="14" font-weight="600" fill="#15803D">${escapeXml(badgeLabel)}</text>
    <text x="1208" y="93" text-anchor="end" font-family="system-ui,Segoe UI,sans-serif" font-size="15" font-weight="600" fill="#6B7280">Slide ${slideNumber} / ${totalSlides}</text>
    ${titleSvg}
    <line x1="72" y1="${bodyStartY - 34}" x2="1208" y2="${bodyStartY - 34}" stroke="#E5E7EB" stroke-width="1.5" />
    ${bodySvg}
    <rect x="44" y="618" width="1192" height="62" rx="0" fill="#F5F6F7" />
    <line x1="44" y1="618" x2="1236" y2="618" stroke="#E5E7EB" stroke-width="1.5" />
    <text x="72" y="655" font-family="system-ui,Segoe UI,sans-serif" font-size="15" font-weight="500" fill="#6B7280">${escapeXml(deckTitle)}</text>
    <text x="1208" y="655" text-anchor="end" font-family="system-ui,Segoe UI,sans-serif" font-size="14" font-weight="600" fill="#16A34A">InterviewLens AI Slide Canvas</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function hydrateMockDeck(
  raw: Omit<PptDeckDetailResponse, 'slides'> & {
    slides: Array<{
      title: string;
      extracted_text: string;
      speaker_notes: string | null;
      badgeLabel?: string;
    }>;
  },
): PptDeckDetailResponse {
  const total = raw.slides.length;
  return {
    ...raw,
    slides: raw.slides.map((s, idx) => ({
      slide_index: idx,
      title: s.title,
      extracted_text: s.extracted_text,
      speaker_notes: s.speaker_notes,
      has_rendered_image: true,
      has_thumbnail: true,
      image_width: 1280,
      image_height: 720,
      local_preview_url: buildMockSlideSvgDataUrl({
        slideNumber: idx + 1,
        totalSlides: total,
        deckTitle: raw.title,
        slideTitle: s.title,
        bodyText: s.extracted_text,
        badgeLabel: s.badgeLabel ?? (raw.file_format === 'pdf' ? 'PDF PREVIEW' : 'PPTX PREVIEW'),
      }),
    })),
  };
}

const INITIAL_MOCK_DECKS: PptDeckDetailResponse[] = [
  hydrateMockDeck({
    id: 'mock-deck-capstone',
    user_id: 'mock-user',
    title: 'InterviewLens AI — Capstone Defense',
    original_filename: 'InterviewLens_Capstone_Defense.pptx',
    file_format: 'pptx',
    file_size_bytes: 1842310,
    slide_count: 5,
    render_mode: 'structured_cards',
    processing_status: 'ready',
    error_message: null,
    created_at: '2026-12-18T10:00:00.000Z',
    slides: [
      {
        title: 'Problem Statement & Placement Gap',
        extracted_text:
          'Students lack accessible, structured feedback on both technical depth and live presentation pacing.\nCommercial interview tools rely on expensive subscriptions.\nZero-cost local analysis removes financial and privacy barriers.',
        speaker_notes:
          'Open by stating why mock practice fails without concrete evidence on speech rate, pauses, and concept gaps.',
        badgeLabel: 'SLIDE DECK',
      },
      {
        title: 'System Architecture Overview',
        extracted_text:
          'React 18 + TypeScript SPA communicates over versioned REST (/api/v1) with FastAPI.\nLocal MediaPipe WASM models infer head pose and hand gestures strictly inside the browser.\nFastAPI coordinates faster-whisper, Parselmouth acoustics, and deterministic rubrics.',
        speaker_notes:
          'Walk left-to-right from browser hardware inputs to FastAPI aggregation. Emphasize zero paid API dependencies.',
        badgeLabel: 'ARCHITECTURE',
      },
      {
        title: 'Privacy & Ethical Guardrails',
        extracted_text:
          'Opt-in camera and microphone controls with deterministic hardware track cleanup.\nRaw webcam video frames never leave local RAM.\nMetrics capture observable geometry and speech pacing without emotional claims.',
        speaker_notes:
          'Highlight that face pose angles do not equal eye contact or honesty — frame measurements conservatively.',
        badgeLabel: 'PRIVACY',
      },
      {
        title: 'Live Demonstration Plan',
        extracted_text:
          '1. Run pre-flight camera & Web Audio RMS diagnostics.\n2. Upload PPTX slide deck and present with stopwatch timing.\n3. Review persisted scorecards and rubric evaluations.',
        speaker_notes: 'Keep transitions tight around 30–40 seconds per slide.',
        badgeLabel: 'LIVE DEMO',
      },
      {
        title: 'Conclusion & Future Extensions',
        extracted_text:
          'Validated end-to-end on standard 8 GB RAM Windows hardware.\nExtensible to 7 CS placement subjects and spoken-to-slide coverage tracking.',
        speaker_notes: 'Thank the faculty panel and invite questions.',
        badgeLabel: 'SUMMARY',
      },
    ],
  }),
  hydrateMockDeck({
    id: 'mock-deck-scaling',
    user_id: 'mock-user',
    title: 'Distributed Rate Limiting Seminar',
    original_filename: 'Distributed_Rate_Limiter_Seminar.pdf',
    file_format: 'pdf',
    file_size_bytes: 942080,
    slide_count: 4,
    render_mode: 'rendered_images',
    processing_status: 'ready',
    error_message: null,
    created_at: '2026-12-19T14:30:00.000Z',
    slides: [
      {
        title: 'Why Rate Limiting Matters at Scale',
        extracted_text:
          'Protects downstream APIs from traffic spikes and noisy neighbors.\nPrevents cascading timeouts during retry storms.',
        speaker_notes: 'Start with a concrete API overload outage scenario.',
        badgeLabel: 'PDF SLIDE',
      },
      {
        title: 'Token Bucket vs. Sliding Window Counter',
        extracted_text:
          'Token Bucket permits short bursts with bounded refill rate.\nSliding Window smooths boundary spikes at lower memory overhead.',
        speaker_notes: 'Compare Redis memory footprint per key cleanly.',
        badgeLabel: 'PDF SLIDE',
      },
      {
        title: 'Atomic Execution via Redis Lua',
        extracted_text:
          'Avoid read-modify-write race conditions across stateless API pods.\nEvaluate rate checks inside one atomic Redis Lua script.',
        speaker_notes: 'Explain why GET + INCR without Lua leaks concurrent requests.',
        badgeLabel: 'PDF SLIDE',
      },
      {
        title: 'Graceful Degradation & HTTP 429',
        extracted_text:
          'Return HTTP 429 Too Many Requests with Retry-After header.\nFail-open vs fail-closed policy when Redis nodes partition.',
        speaker_notes: 'Wrap up by naming monitoring alerts for 429 spikes.',
        badgeLabel: 'PDF SLIDE',
      },
    ],
  }),
];

const mockDeckStore = new Map<string, PptDeckDetailResponse>(
  INITIAL_MOCK_DECKS.map((deck) => [deck.id, deck]),
);

// --- Zero-dependency browser ZIP/PPTX reader using DecompressionStream('deflate-raw') ---

const MAX_ZIP_ENTRIES = 1000;
const MAX_XML_ENTRY_BYTES = 2 * 1024 * 1024; // 2 MB per XML entry
const MAX_TOTAL_XML_BYTES = 10 * 1024 * 1024; // 10 MB cumulative decompressed XML limit

interface ZipEntryRecord {
  filename: string;
  flags: number;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function readUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

async function inflateRawBytesWithLimit(
  bytes: Uint8Array,
  maxEntryBytes: number,
  remainingBudgetBytes: number,
  entryName: string,
): Promise<Uint8Array> {
  const effectiveLimit = Math.min(maxEntryBytes, remainingBudgetBytes);
  if (effectiveLimit <= 0) {
    throw new Error(
      `PPTX archive rejected: cumulative XML size exceeds the ${Math.round(MAX_TOTAL_XML_BYTES / (1024 * 1024))} MB safety limit.`,
    );
  }
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream API unavailable to inspect compressed PPTX entries.');
  }

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const decompressedStream = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = decompressedStream.getReader();

  const chunks: Uint8Array[] = [];
  let totalRead = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalRead += value.byteLength;
      if (totalRead > maxEntryBytes) {
        await reader.cancel();
        throw new Error(
          `PPTX archive rejected: entry "${entryName}" exceeds the 2 MB uncompressed safety limit.`,
        );
      }
      if (totalRead > remainingBudgetBytes) {
        await reader.cancel();
        throw new Error(
          'PPTX archive rejected: cumulative decompressed XML exceeds the 10 MB safety limit.',
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalRead);
  let writeOffset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, writeOffset);
    writeOffset += chunk.byteLength;
  }
  return combined;
}

interface ParsedZipArchive {
  readTextEntry: (filename: string) => Promise<string>;
  hasEntry: (filename: string) => boolean;
  listEntries: () => string[];
}

function parseZipArchive(buffer: ArrayBuffer): ParsedZipArchive {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  if (bytes.length < 22 || readUint32LE(view, 0) !== 0x04034b50) {
    throw new Error('Invalid PPTX file: missing ZIP archive signature.');
  }

  const minEocdOffset = Math.max(0, bytes.length - 65558);
  let eocdOffset = -1;
  for (let pos = bytes.length - 22; pos >= minEocdOffset; pos--) {
    if (readUint32LE(view, pos) === 0x06054b50) {
      const commentLen = readUint16LE(view, pos + 20);
      if (pos + 22 + commentLen <= bytes.length) {
        eocdOffset = pos;
        break;
      }
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Malformed PPTX archive: End-of-Central-Directory record missing.');
  }

  const diskNumber = readUint16LE(view, eocdOffset + 4);
  const cdDiskNumber = readUint16LE(view, eocdOffset + 6);
  const entriesOnDisk = readUint16LE(view, eocdOffset + 8);
  const totalEntries = readUint16LE(view, eocdOffset + 10);
  const centralDirSize = readUint32LE(view, eocdOffset + 12);
  const centralDirOffset = readUint32LE(view, eocdOffset + 16);

  if (diskNumber !== 0 || cdDiskNumber !== 0 || entriesOnDisk !== totalEntries) {
    throw new Error('Unsupported multi-disk or malformed PPTX ZIP archive.');
  }
  if (totalEntries === 0) {
    throw new Error('Invalid PPTX archive: contains zero entries.');
  }
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`PPTX archive exceeds maximum entry limit (${MAX_ZIP_ENTRIES} entries).`);
  }
  if (
    centralDirOffset > eocdOffset ||
    centralDirSize > eocdOffset - centralDirOffset ||
    centralDirOffset + centralDirSize > bytes.length
  ) {
    throw new Error('Malformed PPTX archive: central directory bounds exceed archive size.');
  }

  const recordsByName = new Map<string, ZipEntryRecord>();
  let cursor = centralDirOffset;
  const cdEnd = centralDirOffset + centralDirSize;
  const decoder = new TextDecoder('utf-8', { fatal: false });

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > cdEnd) {
      throw new Error('Malformed PPTX archive: truncated central directory header.');
    }
    if (readUint32LE(view, cursor) !== 0x02014b50) {
      throw new Error('Malformed PPTX archive: invalid central directory entry signature.');
    }

    const flags = readUint16LE(view, cursor + 8);
    const compressionMethod = readUint16LE(view, cursor + 10);
    const compressedSize = readUint32LE(view, cursor + 20);
    const uncompressedSize = readUint32LE(view, cursor + 24);
    const fileNameLen = readUint16LE(view, cursor + 28);
    const extraLen = readUint16LE(view, cursor + 30);
    const commentLen = readUint16LE(view, cursor + 32);
    const localHeaderOffset = readUint32LE(view, cursor + 42);

    const recordEnd = cursor + 46 + fileNameLen + extraLen + commentLen;
    if (recordEnd > cdEnd || recordEnd > bytes.length) {
      throw new Error('Malformed PPTX archive: central directory entry extends past archive bounds.');
    }

    if (localHeaderOffset + 30 > centralDirOffset) {
      throw new Error('Malformed PPTX archive: invalid local file header offset.');
    }

    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + fileNameLen);
    const filename = decoder.decode(nameBytes).replace(/\\/g, '/');

    if ((flags & 0x0001) !== 0 || compressionMethod === 99) {
      throw new Error('Encrypted or password-protected PPTX files are not supported.');
    }

    recordsByName.set(filename, {
      filename,
      flags,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    cursor = recordEnd;
  }

  let cumulativeXmlBytes = 0;

  return {
    hasEntry: (filename: string) => recordsByName.has(filename),
    listEntries: () => Array.from(recordsByName.keys()),
    readTextEntry: async (filename: string): Promise<string> => {
      const rec = recordsByName.get(filename);
      if (!rec) {
        throw new Error(`Missing PPTX entry: ${filename}`);
      }
      if ((rec.flags & 0x0001) !== 0 || rec.compressionMethod === 99) {
        throw new Error('Encrypted or password-protected PPTX files are not supported.');
      }
      if (rec.uncompressedSize > MAX_XML_ENTRY_BYTES) {
        throw new Error(
          `PPTX archive rejected: entry "${filename}" reports ${rec.uncompressedSize} bytes (> 2 MB limit).`,
        );
      }

      const lh = rec.localHeaderOffset;
      if (lh < 0 || lh + 30 > bytes.length || readUint32LE(view, lh) !== 0x04034b50) {
        throw new Error(`Malformed PPTX archive: invalid local header for "${filename}".`);
      }

      const localFlags = readUint16LE(view, lh + 6);
      if ((localFlags & 0x0001) !== 0) {
        throw new Error('Encrypted or password-protected PPTX files are not supported.');
      }

      const nameLen = readUint16LE(view, lh + 26);
      const extraLen = readUint16LE(view, lh + 28);
      const dataStart = lh + 30 + nameLen + extraLen;

      if (dataStart > centralDirOffset || dataStart + rec.compressedSize > centralDirOffset) {
        throw new Error(`Malformed or truncated ZIP entry data for "${filename}".`);
      }

      const slice = bytes.subarray(dataStart, dataStart + rec.compressedSize);
      const remainingBudget = MAX_TOTAL_XML_BYTES - cumulativeXmlBytes;

      let plainBytes: Uint8Array;
      if (rec.compressionMethod === 0) {
        if (slice.byteLength > MAX_XML_ENTRY_BYTES) {
          throw new Error(
            `PPTX archive rejected: entry "${filename}" exceeds the 2 MB safety limit.`,
          );
        }
        if (slice.byteLength > remainingBudget) {
          throw new Error(
            'PPTX archive rejected: cumulative decompressed XML exceeds the 10 MB safety limit.',
          );
        }
        plainBytes = slice;
      } else if (rec.compressionMethod === 8) {
        plainBytes = await inflateRawBytesWithLimit(
          slice,
          MAX_XML_ENTRY_BYTES,
          remainingBudget,
          filename,
        );
      } else {
        throw new Error(
          `Unsupported PPTX ZIP compression method (${rec.compressionMethod}) in "${filename}".`,
        );
      }

      cumulativeXmlBytes += plainBytes.byteLength;
      return decoder.decode(plainBytes);
    },
  };
}

function parseXmlDocumentStrict(xmlString: string, entryLabel: string): Document {
  const doc = new DOMParser().parseFromString(xmlString, 'text/xml');
  const parserError =
    doc.getElementsByTagName('parsererror').length > 0 ||
    doc.documentElement?.localName === 'parsererror';
  if (parserError) {
    throw new Error(`Malformed XML structure detected inside "${entryLabel}".`);
  }
  return doc;
}

function extractParagraphsFromPptxXml(xmlString: string, entryLabel: string): string[] {
  const doc = parseXmlDocumentStrict(xmlString, entryLabel);
  const paragraphs = Array.from(doc.getElementsByTagName('a:p'));
  const lines: string[] = [];

  for (const p of paragraphs) {
    const textRuns = Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent ?? '');
    const joined = textRuns.join('').replace(/\s+/g, ' ').trim();
    if (joined) {
      lines.push(joined);
    }
  }
  return lines;
}

function normalizeZipTargetPath(baseDir: string, target: string): string {
  const cleaned = target.trim().replace(/\\/g, '/');
  if (cleaned.startsWith('/')) {
    return cleaned.slice(1);
  }
  const combinedParts = `${baseDir}/${cleaned}`.split('/');
  const resolved: string[] = [];
  for (const part of combinedParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function extractNumberFromSlidePath(path: string): number {
  const match = path.match(/(\d+)\.xml$/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

async function resolveOrderedSlidePaths(archive: ParsedZipArchive): Promise<string[]> {
  if (archive.hasEntry('ppt/presentation.xml') && archive.hasEntry('ppt/_rels/presentation.xml.rels')) {
    const presXml = await archive.readTextEntry('ppt/presentation.xml');
    const relsXml = await archive.readTextEntry('ppt/_rels/presentation.xml.rels');

    const presDoc = parseXmlDocumentStrict(presXml, 'ppt/presentation.xml');
    const relsDoc = parseXmlDocumentStrict(relsXml, 'ppt/_rels/presentation.xml.rels');

    const relTargetsById = new Map<string, string>();
    const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
    for (const rel of relNodes) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      if (id && target) {
        relTargetsById.set(id, normalizeZipTargetPath('ppt', target));
      }
    }

    const slideIdNodes = Array.from(presDoc.getElementsByTagName('p:sldId'));
    const ordered: string[] = [];
    for (const node of slideIdNodes) {
      const relId =
        node.getAttribute('r:id') ||
        node.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id',
        );
      if (!relId) continue;
      const targetPath = relTargetsById.get(relId);
      if (targetPath && archive.hasEntry(targetPath)) {
        ordered.push(targetPath);
      }
    }

    if (ordered.length > 0) {
      return ordered;
    }
  }

  return archive
    .listEntries()
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => extractNumberFromSlidePath(a) - extractNumberFromSlidePath(b));
}

async function resolveNotesForSlide(
  archive: ParsedZipArchive,
  slidePath: string,
  slideNum: number,
): Promise<string | null> {
  const slideBasename = slidePath.split('/').pop() || '';
  const slideRelsPath = `ppt/slides/_rels/${slideBasename}.rels`;

  let notePath: string | null = null;
  if (archive.hasEntry(slideRelsPath)) {
    const relsXml = await archive.readTextEntry(slideRelsPath);
    const relsDoc = parseXmlDocumentStrict(relsXml, slideRelsPath);
    for (const rel of Array.from(relsDoc.getElementsByTagName('Relationship'))) {
      const relType = rel.getAttribute('Type') || '';
      const target = rel.getAttribute('Target') || '';
      if (relType.endsWith('/notesSlide') || /notesSlides\/notesSlide\d+\.xml$/i.test(target)) {
        const candidate = normalizeZipTargetPath('ppt/slides', target);
        if (archive.hasEntry(candidate)) {
          notePath = candidate;
          break;
        }
      }
    }
  }

  if (!notePath) {
    const fallbackNotePath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    if (archive.hasEntry(fallbackNotePath)) {
      notePath = fallbackNotePath;
    }
  }

  if (!notePath) {
    return null;
  }

  const noteXml = await archive.readTextEntry(notePath);
  const noteLines = extractParagraphsFromPptxXml(noteXml, notePath).filter(
    (line) => line !== String(slideNum),
  );
  return noteLines.length > 0 ? noteLines.join('\n') : null;
}

async function parsePptxSlidesInBrowser(
  file: File,
): Promise<Array<{ title: string; extracted_text: string; speaker_notes: string | null }>> {
  const buffer = await file.arrayBuffer();
  const archive = parseZipArchive(buffer);

  const slidePaths = await resolveOrderedSlidePaths(archive);
  if (slidePaths.length === 0) {
    throw new Error('Invalid PPTX file: no slides found inside archive.');
  }
  if (slidePaths.length > DECK_MAX_SLIDES) {
    throw new Error(
      `Presentation contains ${slidePaths.length} slides, exceeding the maximum limit of ${DECK_MAX_SLIDES} slides.`,
    );
  }

  const parsedSlides: Array<{
    title: string;
    extracted_text: string;
    speaker_notes: string | null;
  }> = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const xml = await archive.readTextEntry(slidePath);
    const lines = extractParagraphsFromPptxXml(xml, slidePath);
    const slideTitle = lines[0] || `Slide ${i + 1}`;
    const bodyText = lines.slice(1).join('\n') || lines[0] || '';

    const slideNum = extractNumberFromSlidePath(slidePath);
    const speakerNotes = await resolveNotesForSlide(archive, slidePath, slideNum);

    parsedSlides.push({
      title: slideTitle,
      extracted_text: bodyText,
      speaker_notes: speakerNotes,
    });
  }

  return parsedSlides;
}

export function listMockDecks(): PptDeckResponse[] {
  return Array.from(mockDeckStore.values())
    .map(({ slides: _slides, ...summary }) => summary)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getMockDeck(deckId: string): PptDeckDetailResponse | null {
  return mockDeckStore.get(deckId) ?? null;
}

export function deleteMockDeck(deckId: string): boolean {
  return mockDeckStore.delete(deckId);
}

export async function addLocalMockDeckFromFile(
  file: File,
  customTitle?: string,
): Promise<PptDeckDetailResponse> {
  const error = validateDeckFileSelection(file);
  if (error) {
    throw new Error(error);
  }

  const ext = (file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'pptx') as DeckFileFormat;
  const stemTitle = file.name.replace(/\.(pptx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();
  const title = (customTitle?.trim() || stemTitle || 'Uploaded Presentation').slice(0, 200);
  const deckId = `mock-deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let slideSeeds: Array<{
    title: string;
    extracted_text: string;
    speaker_notes: string | null;
    badgeLabel: string;
  }> = [];

  if (ext === 'pptx') {
    const parsed = await parsePptxSlidesInBrowser(file);
    slideSeeds = parsed.map((s) => ({ ...s, badgeLabel: 'PPTX PARSED' }));
  } else {
    slideSeeds = [
      {
        title: `${title} — Page 1`,
        extracted_text: `PDF file "${file.name}" staged locally (${(file.size / 1024).toFixed(0)} KB).\nFull server-side PDFium page rasterization runs when authenticated Live Backend Sync /decks endpoints are connected.`,
        speaker_notes: 'Introduce document overview and presentation objectives.',
        badgeLabel: 'PDF PREVIEW',
      },
      {
        title: `${title} — Page 2`,
        extracted_text: 'Main technical sections, diagrams, and quantitative takeaways.',
        speaker_notes: 'Highlight key methodology details.',
        badgeLabel: 'PDF PREVIEW',
      },
      {
        title: `${title} — Page 3`,
        extracted_text: 'Summary, results discussion, and Q&A conclusion.',
        speaker_notes: 'Conclude cleanly inside target duration.',
        badgeLabel: 'PDF PREVIEW',
      },
    ];
  }

  const deck = hydrateMockDeck({
    id: deckId,
    user_id: 'mock-user',
    title,
    original_filename: file.name,
    file_format: ext,
    file_size_bytes: file.size,
    slide_count: slideSeeds.length,
    render_mode: 'structured_cards',
    processing_status: 'ready',
    error_message: null,
    created_at: new Date().toISOString(),
    slides: slideSeeds,
  });

  mockDeckStore.set(deck.id, deck);
  return deck;
}

export function buildPresentationConfigFromDeck(
  deck: PptDeckDetailResponse,
  options?: {
    targetDurationMinutes?: number;
    targetAudience?: string;
    liveMode?: boolean;
  },
): PresentationConfig {
  const slides =
    deck.slides.length > 0
      ? deck.slides.map((s: PptSlideItem, idx: number) => ({
          slideNumber: idx + 1,
          title: s.title || `Slide ${idx + 1}`,
          notes: s.speaker_notes || s.extracted_text || '',
          extractedText: s.extracted_text,
          hasRenderedImage: s.has_rendered_image,
          localPreviewUrl: s.local_preview_url,
        }))
      : [
          {
            slideNumber: 1,
            title: deck.title,
            notes: '',
            extractedText: '',
            hasRenderedImage: false,
          },
        ];

  return {
    title: deck.title,
    topic: deck.original_filename.replace(/\.(pptx|pdf)$/i, ''),
    targetAudience: options?.targetAudience || 'technical_panel',
    liveMode: options?.liveMode ?? false,
    deckId: deck.id,
    deckSource: 'uploaded_deck',
    renderMode:
      deck.render_mode === 'rendered_images' ? 'rendered_images' : 'structured_cards',
    targetDurationMinutes: options?.targetDurationMinutes ?? 5,
    slides,
  };
}

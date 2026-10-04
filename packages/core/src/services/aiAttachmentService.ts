import { readServerEnv } from './aiTranscribeService';

/**
 * Turns an uploaded chat attachment into plain text the LLM can use.
 *  - Text / code / data files are decoded directly (works with any provider).
 *  - PDFs and images are read by Gemini (OCR + description). Requires GEMINI_API_KEY.
 */

export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MAX_CHARS = 60_000;

const TEXT_EXTS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'xml', 'yaml', 'yml', 'toml', 'ini', 'env', 'log',
  'html', 'htm', 'css', 'scss', 'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs', 'java', 'kt',
  'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'swift', 'sh', 'bash', 'ps1', 'sql', 'graphql', 'gql', 'vue', 'svelte',
  'dockerfile', 'gitignore', 'conf', 'cfg', 'tex', 'rtf', 'srt', 'vtt',
]);
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif', 'image/gif']);

export type AttachmentKind = 'text' | 'pdf' | 'image';

export function classifyAttachment(name: string, mime: string): AttachmentKind | null {
  const m = (mime || '').split(';')[0].trim().toLowerCase();
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (m === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (IMAGE_MIMES.has(m) || ['png', 'jpg', 'jpeg', 'webp', 'heic', 'heif', 'gif'].includes(ext)) return 'image';
  if (
    m.startsWith('text/') ||
    ['application/json', 'application/xml', 'application/x-yaml', 'application/yaml', 'application/javascript', 'application/x-sh', 'application/sql'].includes(m) ||
    m.endsWith('+json') || m.endsWith('+xml') ||
    TEXT_EXTS.has(ext)
  ) return 'text';
  return null;
}

function geminiMime(kind: AttachmentKind, name: string, mime: string): string {
  if (kind === 'pdf') return 'application/pdf';
  const m = (mime || '').split(';')[0].trim().toLowerCase();
  if (IMAGE_MIMES.has(m)) return m;
  const ext = (name.split('.').pop() || '').toLowerCase();
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif' } as Record<string, string>)[ext] || 'image/png';
}

async function readWithGemini(buf: Buffer, kind: AttachmentKind, name: string, mime: string): Promise<string> {
  const key = readServerEnv('GEMINI_API_KEY');
  if (!key) {
    throw new Error('Reading PDFs and images is not configured. Add GEMINI_API_KEY to the environment (text and code files work without it).');
  }
  const prompt =
    kind === 'pdf'
      ? 'Extract the full text content of this document, preserving headings, lists and tables (as Markdown). Output only the content.'
      : 'Describe this image in detail and transcribe ALL visible text exactly. If it is a screenshot of UI, code, a diagram or a chart, explain what it shows. Output only the description and transcription.';
  const models = [
    readServerEnv('GEMINI_VISION_MODEL'),
    'gemini-3.8-flash',
    'gemini-flash-latest',
    'gemini-3.7-flash',
  ].filter(Boolean) as string[];
  let lastErr = 'Could not read this file';
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: geminiMime(kind, name, mime), data: buf.toString('base64') } }] }],
        generationConfig: { temperature: 0 },
      }),
    });
    if (res.ok) {
      const json: any = await res.json();
      return (json?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '').trim();
    }
    lastErr = `Could not read this file (${res.status})`;
    if (res.status !== 404 && res.status !== 400) break;
  }
  throw new Error(lastErr);
}

export async function extractAttachmentText(
  buf: Buffer,
  name: string,
  mime: string
): Promise<{ text: string; truncated: boolean; kind: AttachmentKind }> {
  const kind = classifyAttachment(name, mime);
  if (!kind) {
    throw new Error('Unsupported file type. Attach text, code, data (CSV/JSON), PDF or image files.');
  }

  let text: string;
  if (kind === 'text') {
    if (buf.subarray(0, 4096).includes(0)) throw new Error('This file looks binary and cannot be read as text.');
    text = buf.toString('utf8').replace(/^\uFEFF/, '');
  } else {
    text = await readWithGemini(buf, kind, name, mime);
  }

  text = text.trim();
  if (!text) throw new Error('No readable content found in this file.');
  const truncated = text.length > ATTACHMENT_MAX_CHARS;
  if (truncated) text = text.slice(0, ATTACHMENT_MAX_CHARS) + '\n…[truncated]';
  return { text, truncated, kind };
}

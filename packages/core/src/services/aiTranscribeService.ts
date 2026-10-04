/**
 * Speech-to-text for Mako voice input.
 * Provider order: OpenAI Whisper (if OPENAI_API_KEY) → Gemini (if GEMINI_API_KEY).
 * NVIDIA NIM is not used here since it has no hosted transcription endpoint on the chat API.
 */

export function readServerEnv(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const path = require('path');
    const cwd = process.cwd();
    const files = [
      path.resolve(cwd, '.env.local'),
      path.resolve(cwd, '.env'),
      path.resolve(cwd, 'apps/web/.env.local'),
      path.resolve(cwd, '../../.env'),
      path.resolve(cwd, '../../apps/web/.env.local'),
    ];
    for (const file of files) {
      if (!fs.existsSync(file)) continue;
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        const t = line.trim();
        if (t.startsWith(`${name}=`)) {
          const val = t.slice(name.length + 1).trim().replace(/^["']|["']$/g, '');
          if (val) {
            process.env[name] = val;
            return val;
          }
        }
      }
    }
  } catch {}
  return undefined;
}

/** Strips codec params, e.g. "audio/webm;codecs=opus" -> "audio/webm". */
function baseMime(mime: string): string {
  return (mime.split(';')[0] || 'audio/webm').trim().toLowerCase();
}

function extForMime(mime: string): string {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  return 'webm';
}

async function transcribeWithOpenAi(key: string, audio: Buffer, mime: string): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), `audio.${extForMime(mime)}`);
  form.append('model', readServerEnv('OPENAI_TRANSCRIBE_MODEL') || 'whisper-1');
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!res.ok) throw new Error(`OpenAI transcription failed (${res.status})`);
  const json: any = await res.json();
  return (json.text || '').trim();
}

async function transcribeWithGemini(key: string, audio: Buffer, mime: string): Promise<string> {
  const models = [
    readServerEnv('GEMINI_TRANSCRIBE_MODEL'),
    'gemini-3.8-flash',
    'gemini-flash-latest',
    'gemini-3.7-flash',
    'gemini-3.6-flash',
  ].filter(Boolean) as string[];

  let lastErr = 'Gemini transcription failed';
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    'Transcribe this audio exactly as spoken. Output ONLY the raw transcript text, with no preface, quotes, thought process, or commentary. If there is no intelligible speech, output nothing.',
                },
                { inline_data: { mime_type: mime, data: audio.toString('base64') } },
              ],
            },
          ],
          generationConfig: { temperature: 0 },
        }),
      }
    );
    if (res.ok) {
      const json: any = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const nonThoughtParts = parts.filter((p: any) => !p.thought && typeof p.text === 'string');
      const text = (nonThoughtParts.length > 0 ? nonThoughtParts : parts)
        .map((p: any) => p.text || '')
        .join('')
        .trim();
      return text;
    }
    const errData = await res.json().catch(() => ({}));
    lastErr = errData?.error?.message || `Gemini transcription failed (${res.status})`;
    // Only try next model if this one is 404 or 400 invalid model
    if (res.status !== 404 && res.status !== 400) break;
  }
  throw new Error(lastErr);
}

/**
 * Transcribe a recorded audio clip to text.
 * @throws Error('Voice transcription is not configured...') when no provider key is set.
 */
export async function transcribeAudio(audio: Buffer, mimeType: string): Promise<string> {
  const mime = baseMime(mimeType);
  const openaiKey = readServerEnv('OPENAI_API_KEY');
  const geminiKey = readServerEnv('GEMINI_API_KEY');

  if (openaiKey) return transcribeWithOpenAi(openaiKey, audio, mime);
  if (geminiKey) return transcribeWithGemini(geminiKey, audio, mime);
  throw new Error('Voice transcription is not configured. Add OPENAI_API_KEY or GEMINI_API_KEY to the environment.');
}

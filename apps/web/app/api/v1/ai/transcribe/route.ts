export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, transcribeAudio } from '@klyro/core';
import { getSession } from '@/lib/session';

export const runtime = 'nodejs';

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB (~several minutes of compressed speech)

/**
 * POST /api/v1/ai/transcribe  (multipart/form-data, field "audio")
 * Converts a recorded voice clip to text for Mako's voice input.
 * Returns { data: { text } }.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:ai.transcribe:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many voice requests. Please wait a moment.' }, { status: 429 });
    }

    const form = await req.formData();
    const file = form.get('audio');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No audio provided' }, { status: 422 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: 'Recording was empty' }, { status: 422 });
    }
    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: 'Recording is too long (max 10 MB)' }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await transcribeAudio(buffer, file.type || 'audio/webm');
    return NextResponse.json({ data: { text } });
  } catch (err: any) {
    const status = err.message?.includes('not configured') ? 503 : 400;
    return NextResponse.json({ error: err.message || 'Transcription failed' }, { status });
  }
}

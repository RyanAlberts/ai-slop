import { NextRequest, NextResponse } from 'next/server';
import { analyze } from 'ai-slop-detector';
import { addResult } from '@/lib/store';

/** CORS: * allows extension (chrome-extension://) and web origins. Restrict to specific origins in production if needed. */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
} as const;

function withCors(response: NextResponse): NextResponse {
  Object.entries(CORS_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const url = typeof body?.url === 'string' ? body.url.trim() : '';

    if (!url) {
      return withCors(
        NextResponse.json({ error: 'Missing or invalid url in body' }, { status: 400 })
      );
    }

    if (!isValidHttpUrl(url)) {
      return withCors(
        NextResponse.json({ error: 'URL must use http or https' }, { status: 400 })
      );
    }

    const result = await analyze(url);

    const entry = {
      id: crypto.randomUUID(),
      url,
      score: result.score,
      contentMeta: result.contentMeta,
      analyzedAt: new Date().toISOString(),
      result,
    };
    addResult(entry);

    return withCors(
      NextResponse.json({
        score: result.score,
        signals: result.signals,
        contentMeta: result.contentMeta ?? null,
        details: result.details ?? null,
      })
    );
  } catch {
    return withCors(
      NextResponse.json(
        { error: "Couldn't fetch URL" },
        { status: 503 }
      )
    );
  }
}

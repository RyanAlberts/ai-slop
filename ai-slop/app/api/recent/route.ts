import { NextResponse } from 'next/server';
import { getRecent, getEgregious } from '@/lib/store';

export async function GET() {
  return NextResponse.json({
    recent: getRecent(),
    egregious: getEgregious(),
  });
}

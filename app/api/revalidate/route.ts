import { revalidatePath, revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { WP_CACHE_TAG } from '@/lib/wordpress';

// On-demand blog refresh. Call this when a post is published, edited or
// deleted in WordPress (webhook, seo.ai publish hook, or by hand):
//
//   curl -X POST "https://www.tumescentlipolysis.com/api/revalidate?secret=$REVALIDATE_SECRET"
//
// The secret can also be sent as an `x-revalidate-secret` header.
export const dynamic = 'force-dynamic';

function authorized(req: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return false;
  const given =
    req.nextUrl.searchParams.get('secret') ??
    req.headers.get('x-revalidate-secret');
  return given === secret;
}

async function handle(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  revalidateTag(WP_CACHE_TAG);
  revalidatePath('/blog');
  revalidatePath('/blog/[slug]', 'page');
  return NextResponse.json({ ok: true, revalidated: WP_CACHE_TAG, at: new Date().toISOString() });
}

export const POST = handle;
export const GET = handle;

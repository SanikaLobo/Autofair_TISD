import { NextRequest, NextResponse } from 'next/server';

// Proxy Photon reverse geocoding via Next.js API to avoid CORS and port issues
export async function GET(req: NextRequest) {
  const lat = req.nextUrl.searchParams.get('lat');
  const lon = req.nextUrl.searchParams.get('lon');

  if (!lat || !lon) {
    return NextResponse.json({ error: 'lat and lon required' }, { status: 400 });
  }

  try {
    const url = `https://photon.komoot.io/reverse?lon=${lon}&lat=${lat}`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json({ display_name: 'Current Location' }, { status: res.status });
    }

    const data = await res.json();
    
    // Map Photon Feature to the expected display_name format
    let displayName = 'Current Location';
    if (data.features && data.features.length > 0) {
      const props = data.features[0].properties;
      const nameParts = [props.name, props.street, props.city, props.state, props.country].filter(Boolean);
      displayName = nameParts.join(', ');
    }

    return NextResponse.json({ display_name: displayName });
  } catch (err: any) {
    console.error('[Geo Reverse Proxy Error]:', err.message);
    return NextResponse.json({ display_name: 'Current Location' }, { status: 500 });
  }
}

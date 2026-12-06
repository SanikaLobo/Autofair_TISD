import { NextRequest, NextResponse } from 'next/server';

// Proxy Photon API (OSM) via Next.js API to avoid CORS/port issues and Nominatim rate limits
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q');
  if (!q) {
    return NextResponse.json([], { status: 400 });
  }

  try {
    // Photon is much more friendly for autocomplete than Nominatim
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json([], { status: res.status });
    }

    const data = await res.json();
    
    // Map Photon FeatureCollection to the same format FareMap expects from Nominatim
    const mapped = (data.features || []).map((f: any) => {
      const props = f.properties;
      const nameParts = [props.name, props.street, props.city, props.state, props.country].filter(Boolean);
      return {
        display_name: nameParts.join(', '),
        lat: f.geometry.coordinates[1].toString(),
        lon: f.geometry.coordinates[0].toString(),
      };
    });

    return NextResponse.json(mapped);
  } catch (err: any) {
    console.error('[Geo Search Proxy Error]:', err.message);
    return NextResponse.json([], { status: 500 });
  }
}

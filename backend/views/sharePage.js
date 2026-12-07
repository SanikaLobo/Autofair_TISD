// The page family opens from a shared ride link. Polls the ride every 10 s and draws it on a map.
module.exports = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Live ride · AutoFair</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#F3EFEA;color:#1C1B19}
  header{padding:14px 16px;background:#F5C952}
  h1{margin:0;font-size:20px} p{margin:4px 0 0;font-size:14px}
  #sos{display:none;background:#E5484D;color:#fff;padding:12px 16px;font-weight:600}
  #map{height:calc(100vh - 92px)}
</style></head><body>
<header><h1 id="title">Live ride</h1><p id="meta">Loading…</p></header>
<div id="sos">SOS sent from this ride. If you can't reach them, call 112.</div>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
{
  const map = L.map('map').setView([19.076, 72.8777], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
  const line = L.polyline([], { color: '#1C1B19', weight: 5 }).addTo(map);
  const dot = L.circleMarker([0, 0], { radius: 9, color: '#fff', weight: 3, fillColor: '#E5484D', fillOpacity: 1 });
  let fitted = false;
  const tick = async () => {
    const r = await fetch(location.pathname + '/data').catch(() => null);
    if (!r || !r.ok) { document.getElementById('meta').textContent = 'This ride link has expired.'; return; }
    const d = (await r.json()).data;
    document.getElementById('title').textContent = d.name + "'s ride" + (d.plate ? ' · ' + d.plate : '');
    document.getElementById('sos').style.display = d.sos ? 'block' : 'none';
    const pts = d.points.map((p) => [p[0], p[1]]);
    line.setLatLngs(pts);
    if (pts.length) {
      dot.setLatLng(pts[pts.length - 1]).addTo(map);
      if (!fitted) { map.fitBounds(line.getBounds(), { maxZoom: 16, padding: [30, 30] }); fitted = true; }
      const last = new Date(d.points[d.points.length - 1][2]);
      document.getElementById('meta').textContent = (d.status === 'ended' ? 'Ride ended. ' : 'Live. ') + 'Last update ' + last.toLocaleTimeString();
    } else {
      document.getElementById('meta').textContent = 'Waiting for the first location…';
    }
    if (d.status !== 'ended') setTimeout(tick, 10000);
  };
  tick();
}
</script></body></html>`;

#!/bin/bash
# AutoFair command center on this Mac: the backend (with its own database) + the RTO dashboard.
# Connect the Mac and the phone to the same Wi-Fi or the phone's hotspot, then run:  ./start-command-center.sh
cd "$(dirname "$0")"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | cut -d" " -f1)

echo "Installing (first run only)…"
(cd backend && npm install --no-audit --no-fund --loglevel=error)
(cd frontend && npm install --no-audit --no-fund --loglevel=error)

(cd backend && node scripts/demo-server.js) &
rm -rf frontend/.next   # old cached pages would hide updates
(cd frontend && NEXT_PUBLIC_API_URL=http://localhost:5001/api npx next dev -p 3005 > /dev/null 2>&1) &

# Wait for the server to answer
for i in $(seq 1 90); do curl -s http://localhost:5001/health > /dev/null && break; sleep 2; done

echo ""
echo "==============================================================="
echo "  In the app: Account → Command center → type:   $IP"
echo "  Command center: http://localhost:3005/login/admin"
echo "  Login: admin@autofair.demo / AutoFair@2026"
echo "  Stop: press Ctrl+C"
echo "==============================================================="
sleep 6 && (open "http://localhost:3005/login/admin" 2>/dev/null || xdg-open "http://localhost:3005/login/admin" 2>/dev/null &)
wait

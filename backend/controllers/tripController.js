const crypto = require('crypto');
const Trip = require('../models/Trip');
const { normalizePlate } = require('../utils/plate');

const MAX_POINTS = 720; // ~2 hours at one point per 10 s
const SHARE_GRACE_MS = 60 * 60 * 1000; // the link keeps working for an hour after the ride ends

const shareUrl = (trip) => `${process.env.PUBLIC_URL || 'http://localhost:5001'}/t/${trip.shareToken}`;
const view = (trip) => ({ _id: trip._id, status: trip.status, plate: trip.plate, startedBy: trip.startedBy, sos: trip.sos, createdAt: trip.createdAt, shareUrl: shareUrl(trip) });

const haversineKm = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

// @desc    Start a ride (or return the one already running). SOS reuses it and marks it.
// @route   POST /api/trips
const startTrip = async (req, res) => {
  const { plate, startedBy, sos } = req.body;
  let trip = await Trip.findOne({ userId: req.user._id, status: 'active' });
  if (!trip) {
    trip = await Trip.create({
      userId: req.user._id,
      plate: plate ? normalizePlate(plate) : undefined,
      startedBy: startedBy || 'manual',
      shareToken: crypto.randomBytes(16).toString('hex'),
    });
  } else if (plate && !trip.plate) {
    trip.plate = normalizePlate(plate);
  }
  if (sos) trip.sos = true;
  await trip.save();
  return res.status(201).json({ success: true, data: { trip: view(trip) } });
};

// @route   GET /api/trips/active
const activeTrip = async (req, res) => {
  const trip = await Trip.findOne({ userId: req.user._id, status: 'active' });
  return res.json({ success: true, data: { trip: trip ? view(trip) : null } });
};

// @desc    Add GPS points (the app sends them in small batches)
// @route   POST /api/trips/:id/points
const addPoints = async (req, res) => {
  const trip = await Trip.findOne({ _id: req.params.id, userId: req.user._id, status: 'active' });
  if (!trip) return res.status(404).json({ success: false, message: 'No running ride.', code: 'NOT_FOUND' });
  let last = trip.points[trip.points.length - 1];
  for (const p of req.body.points) {
    if (last) trip.distanceKm += haversineKm(last, p);
    trip.points.push({ lat: p.lat, lng: p.lng, t: new Date(p.t) });
    last = p;
  }
  if (trip.points.length > MAX_POINTS) trip.points = trip.points.slice(-MAX_POINTS);
  await trip.save();
  return res.json({ success: true, data: { distanceKm: Math.round(trip.distanceKm * 100) / 100 } });
};

// @route   POST /api/trips/:id/end
const endTrip = async (req, res) => {
  const trip = await Trip.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id, status: 'active' },
    { status: 'ended', endedAt: new Date() },
    { new: true }
  );
  return res.json({ success: true, data: { trip: trip ? view(trip) : null } });
};

// Public, no login: what the share link shows. The token is the only key.
const publicTrip = async (token) => {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const trip = await Trip.findOne({ shareToken: token }).populate('userId', 'name').lean();
  if (!trip) return null;
  if (trip.status === 'ended' && Date.now() - new Date(trip.endedAt) > SHARE_GRACE_MS) return null;
  return trip;
};

// @route   GET /t/:token/data
const shareData = async (req, res) => {
  const trip = await publicTrip(req.params.token);
  if (!trip) return res.status(404).json({ success: false, message: 'This ride link has expired.' });
  return res.json({
    success: true,
    data: {
      name: (trip.userId?.name || 'Passenger').split(' ')[0],
      plate: trip.plate,
      status: trip.status,
      sos: trip.sos,
      startedAt: trip.createdAt,
      points: trip.points.map((p) => [p.lat, p.lng, p.t]),
    },
  });
};

// @route   GET /t/:token  (a small page with a live map, for family without the app)
const sharePage = (req, res) => {
  res.set('Content-Security-Policy',
    "default-src 'none'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; img-src https://*.tile.openstreetmap.org data:; connect-src 'self'");
  res.type('html').send(require('../views/sharePage'));
};

module.exports = { startTrip, activeTrip, addPoints, endTrip, shareData, sharePage };

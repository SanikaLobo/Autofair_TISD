// Realistic sample activity for the command center demo: passengers, fare and misconduct reports,
// refusals, ratings and SOS alerts around Mumbai over the last two weeks. Only added to an empty database.
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const SosAlert = require('../models/SosAlert');
const DriverReview = require('../models/DriverReview');
const { getVerdict } = require('../utils/fare');

const PEOPLE = [
  ['Ananya Kulkarni', '9820456711'], ['Rohit Pawar', '9867012245'], ['Farhan Shaikh', '9930187456'],
  ['Sneha Iyer', '9819934502'], ['Vikram Patil', '9769341208'], ['Mehak Arora', '9004528713'],
  ['Kunal Desai', '9821176034'], ['Ayesha Qureshi', '9892047561'],
];
// [place, lat, lng]
const PLACES = [
  ['Bandra station (W)', 19.0544, 72.8406], ['Andheri station (E)', 19.1197, 72.8468], ['Dadar TT circle', 19.0176, 72.8562],
  ['Kurla depot', 19.0728, 72.8826], ['Ghatkopar metro', 19.0863, 72.9081], ['Powai, Hiranandani', 19.1176, 72.9060],
  ['Juhu beach', 19.0988, 72.8265], ['Santacruz (W)', 19.0815, 72.8410], ['Goregaon (E)', 19.1663, 72.8526],
  ['Malad (W)', 19.1872, 72.8484], ['Sion circle', 19.0434, 72.8626], ['Chembur naka', 19.0622, 72.9005],
];
const PLATES = ['MH03CD5678', 'MH02AB1234', 'MH47Z9087', 'MH04GT2231', 'MH02EN7719', 'MH03BX4410', 'MH01EF9012', 'MH46T1189'];
const REPEAT = ['MH03CD5678', 'MH47Z9087', 'MH04GT2231']; // these show up as repeat offenders

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const daysAgo = (d) => new Date(Date.now() - d * 864e5 - rnd() * 8 * 36e5);
const near = ([, lat, lng]) => ({ lat: lat + (rnd() - 0.5) * 0.004, lng: lng + (rnd() - 0.5) * 0.004 });

// Create, then set the date it "happened" (Mongoose would otherwise stamp it with now)
const backdate = async (Model, doc, at) => {
  const created = await Model.create(doc);
  await Model.updateOne({ _id: created._id }, { $set: { createdAt: at, updatedAt: at } }, { timestamps: false });
  return created;
};

module.exports = async function addDemoData() {
  if ((await Complaint.countDocuments()) > 0) return false;
  const users = [];
  for (const [name, phone] of PEOPLE) {
    users.push(await User.findOneAndUpdate({ phone }, { name, phone, role: 'user', emergencyContacts: [{ name: 'Home', phone: '9820000000' }] }, { upsert: true, new: true }));
  }

  // Fare reports (some fair, most overcharged), refusals and misconduct
  const NOTES = ['Driver called to the RTO office and warned.', 'Meter sent for re-checking; driver fined under the MV Act.', 'Driver refunded the extra fare to the passenger.', 'Permit holder counselled; repeat offence will be escalated.', 'Spoke to the driver and the passenger; case closed.'];
  for (let i = 0; i < 40; i++) {
    const u = pick(users);
    const from = pick(PLACES), to = pick(PLACES.filter((p) => p !== from));
    const plate = i < 12 ? pick(REPEAT) : pick(PLATES);
    const kind = i % 5 === 0 ? 'refusal' : i % 7 === 0 ? 'misconduct' : 'fare';
    const created = daysAgo(Math.floor(rnd() * 28));
    const status = created < daysAgo(6) ? pick(['resolved', 'resolved', 'in_progress']) : pick(['pending', 'pending', 'in_progress']);
    const base = { userId: u._id, autoPlate: plate, location: { ...near(from), address: from[0] }, status, ...(status === 'resolved' ? { adminNotes: pick(NOTES) } : {}) };
    if (kind === 'fare') {
      const expected = Math.round(27 + rnd() * 140);
      const actual = Math.round(expected * (1 + 0.05 + rnd() * 0.7));
      const v = getVerdict(expected, actual);
      await backdate(Complaint, { ...base, type: 'fare', categories: ['overcharging'], expectedFare: v.expectedFare, actualFare: v.actualFare,
        difference: v.difference, differencePercent: v.differencePercent, verdict: v.verdict,
        priority: v.verdict === 'likely_overcharged' ? 'high' : 'normal',
        description: `Meter showed ₹${actual}, official fare is ₹${expected}.`, route: { pickup: from[0], dropoff: to[0] } }, created);
    } else if (kind === 'refusal') {
      await backdate(Complaint, { ...base, type: 'misconduct', categories: ['refusal_to_go'], priority: 'low', description: `Refused to go to ${to[0]}.` }, created);
    } else {
      await backdate(Complaint, { ...base, type: 'misconduct', categories: [pick(['rude_behavior', 'unsafe_driving'])], priority: 'normal', description: 'Driver was rude and drove rashly.' }, created);
    }
  }

  // Ratings
  for (const plate of PLATES) {
    const good = !REPEAT.includes(plate);
    for (const u of users.slice(0, 3 + Math.floor(rnd() * 4))) {
      await DriverReview.create({ plate, userId: u._id, stars: good ? 4 + Math.round(rnd()) : 1 + Math.round(rnd() * 1.5),
        tags: good ? ['used_meter', 'polite'] : ['refused_meter', 'long_route'] }).catch(() => {});
    }
  }

  // SOS: one active right now, two handled earlier
  const sos = [
    [users[3], PLACES[1], 'active', 23, 'harassment', 0.02],
    [users[5], PLACES[4], 'resolved', 61, 'unsafe', 2],
    [users[1], PLACES[10], 'resolved', 48, 'rash_driving', 5],
  ];
  for (const [u, place, status, battery, reason, ago] of sos) {
    const at = new Date(Date.now() - ago * 864e5);
    await backdate(SosAlert, { userId: u._id, location: { ...near(place), address: place[0], accuracy: 12 }, batteryPercent: battery, reason, status,
      ...(status === 'resolved' ? { resolvedAt: new Date(at.getTime() + 18 * 6e4) } : {}) }, at);
  }
  return true;
};

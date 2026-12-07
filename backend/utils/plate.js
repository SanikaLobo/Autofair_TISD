// Indian number plates, e.g. "MH 02 AB 1234" -> "MH02AB1234" (one spelling for lookups)
const normalizePlate = (raw) => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const isPlate = (p) => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(p);

// The badge a passenger sees before getting in
const badgeFor = ({ avg, reviews, recentComplaints }) => {
  if (recentComplaints >= 3 || (reviews >= 3 && avg < 2.5)) return 'avoid';
  if (reviews >= 3 && avg >= 4 && recentComplaints === 0) return 'good';
  if (reviews < 3 && recentComplaints === 0) return 'new';
  return 'mixed';
};

module.exports = { normalizePlate, isPlate, badgeFor };

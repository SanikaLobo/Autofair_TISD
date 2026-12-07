const { z } = require('zod');

// Validates req.body against a zod schema and replaces it with the parsed (typed, coerced) value.
// On failure responds 400 with { success: false, message, code: 'VALIDATION_ERROR' }.
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first.path.join('.');
    return res.status(400).json({
      success: false,
      message: field ? `${field}: ${first.message}` : first.message,
      code: 'VALIDATION_ERROR',
    });
  }
  req.body = result.data;
  next();
};

// Multipart forms send everything as strings; these helpers accept both forms.
const num = z.coerce.number();
// "false" must stay false (z.coerce.boolean would turn any non-empty string into true)
const bool = z.preprocess((v) => v === true || v === 'true', z.boolean());
const jsonOf = (schema) =>
  z.preprocess((v) => {
    if (typeof v !== 'string') return v;
    try { return JSON.parse(v); } catch { return v; }
  }, schema);

const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'must be a 10-digit Indian mobile number');
const location = z.object({ lat: num.min(-90).max(90), lng: num.min(-180).max(180), address: z.string().max(300).optional() });

const schemas = {
  phoneLogin: z.object({
    proof: z.string().min(1).max(4096),
    name: z.string().trim().min(2).max(100).optional(),
    language: z.enum(['en', 'hi', 'mr']).optional(),
  }),
  login: z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(128),
  }),
  fareEstimate: z.object({
    pickup: z.object({ address: z.string().min(1).max(300), lat: num.optional(), lng: num.optional() }),
    dropoff: z.object({ address: z.string().min(1).max(300), lat: num.optional(), lng: num.optional() }),
    distance: num.positive().max(200),
    duration: num.nonnegative().optional(),
    waitingMinutes: num.nonnegative().max(600).optional(),
    departureTime: z.coerce.date().optional(),
    hasToll: bool.optional(),
    tollAmount: num.nonnegative().max(2000).optional(),
  }),
  fareVerify: z.object({
    expectedFare: num.positive(),
    actualFare: num.positive(),
    estimateId: z.string().optional(),
  }),
  complaint: z.object({
    type: z.enum(['fare', 'misconduct']),
    categories: jsonOf(z.array(z.string()).max(10)).optional(),
    description: z.string().trim().max(1000).optional(),
    descriptionEn: z.string().trim().max(2000).optional(),
    autoPlate: z.string().trim().max(20).optional(),
    expectedFare: num.positive().optional(),
    actualFare: num.positive().optional(),
    waitingMinutes: num.nonnegative().max(600).optional(),
    location: jsonOf(location).optional(),
    route: jsonOf(z.object({
      pickup: z.string().max(300).optional(),
      dropoff: z.string().max(300).optional(),
      distance: num.nonnegative().optional(),
      duration: num.nonnegative().optional(),
    })).optional(),
    ocrValue: num.optional(),
    ocrConfidence: num.optional(),
    isManuallyVerified: bool.optional(),
    labels: z.any().optional(),
  }),
  review: z.object({
    stars: num.int().min(1).max(5),
    tags: z.array(z.string()).max(8).optional(),
    comment: z.string().trim().max(500).optional(),
    commentLang: z.enum(['en', 'hi', 'mr']).optional(),
    commentEn: z.string().trim().max(1000).optional(),
  }),
  refusal: z.object({
    plate: z.string().trim().max(20).optional(),
    location: location.optional(),
    note: z.string().trim().max(300).optional(),
  }),
  tripStart: z.object({
    plate: z.string().trim().max(20).optional(),
    startedBy: z.enum(['manual', 'plate', 'detected', 'sos']).optional(),
    sos: bool.optional(),
  }),
  tripPoints: z.object({
    points: z.array(z.object({ lat: num.min(-90).max(90), lng: num.min(-180).max(180), t: num })).min(1).max(200),
  }),
  sos: z.object({
    location: z.object({ lat: num.min(-90).max(90), lng: num.min(-180).max(180), accuracy: num.optional(), address: z.string().optional() }),
    batteryPercent: num.min(0).max(100).optional(),
    reason: z.enum(['unsafe', 'harassment', 'overcharging', 'rash_driving', 'other']).optional(),
    reasonText: z.string().max(200).optional(),
    // Set by the app's offline queue so a retried SOS is not stored twice
    clientId: z.string().max(64).optional(),
  }),
};

module.exports = { validate, schemas };

// Mumbai Auto-Rickshaw Fare Calculation Engine
// Official rates as per Mumbai Traffic Police tariff

export const MUMBAI_FARE_RULES = {
  BASE_FARE: 27,          // ₹27 for first 1.5 km (MMRTA, from 1 Sep 2026)
  BASE_DISTANCE: 1.5,     // km included in base fare
  PER_KM_RATE: 18.22,    // ₹ per km after first 1.5 km
  WAITING_RATE: 1,        // ₹ per 80 seconds waiting
  WAITING_INTERVAL: 80,   // seconds per unit
  NIGHT_SURCHARGE_RATE: 0.25, // 25% surcharge
  NIGHT_START_HOUR: 0,    // 12:00 AM
  NIGHT_END_HOUR: 5,      // 5:00 AM
  TOLERANCE_PERCENT: 10,  // ±10% tolerance band
} as const;

export interface FareBreakdown {
  baseFare: number;
  distanceCharge: number;
  waitingCharge: number;
  nightSurcharge: number;
  tollCharge: number;
  subtotal: number;
  total: number;
}

export interface FareInput {
  distance: number;           // km
  waitingMinutes?: number;    // minutes
  departureTime?: Date;       // for night surcharge detection
  hasToll?: boolean;
  tollAmount?: number;        // ₹
}

export interface FareResult {
  breakdown: FareBreakdown;
  totalFare: number;
  fareRangeMin: number;
  fareRangeMax: number;
  isNightSurcharge: boolean;
  appliedRules: string[];
}

export type VerdictType = 'fair' | 'slightly_high' | 'suspicious' | 'likely_overcharged';

export interface VerificationResult {
  expectedFare: number;
  actualFare: number;
  difference: number;
  differencePercent: number;
  verdict: VerdictType;
  isOvercharged: boolean;
  toleranceBandMin: number;
  toleranceBandMax: number;
}

// The tariff follows Mumbai time (IST = UTC+5:30, no daylight saving), whatever zone the phone is set to
const IST_OFFSET_MS = 330 * 60 * 1000;

export const isNightTime = (date: Date): boolean => {
  const hour = new Date(date.getTime() + IST_OFFSET_MS).getUTCHours();
  return hour >= MUMBAI_FARE_RULES.NIGHT_START_HOUR && hour < MUMBAI_FARE_RULES.NIGHT_END_HOUR;
};

export const calculateFare = (input: FareInput): FareResult => {
  const {
    distance,
    waitingMinutes = 0,
    departureTime,
    hasToll = false,
    tollAmount = 0,
  } = input;

  const appliedRules: string[] = [];

  // Base fare
  const baseFare = MUMBAI_FARE_RULES.BASE_FARE;
  appliedRules.push(`Base fare: ₹${baseFare} for first ${MUMBAI_FARE_RULES.BASE_DISTANCE} km`);

  // Distance charge (only beyond base distance)
  let distanceCharge = 0;
  if (distance > MUMBAI_FARE_RULES.BASE_DISTANCE) {
    const extraDistance = distance - MUMBAI_FARE_RULES.BASE_DISTANCE;
    distanceCharge = extraDistance * MUMBAI_FARE_RULES.PER_KM_RATE;
    appliedRules.push(`Distance: ${extraDistance.toFixed(2)} km × ₹${MUMBAI_FARE_RULES.PER_KM_RATE}/km = ₹${distanceCharge.toFixed(2)}`);
  }

  // Waiting charge: ₹1 per 80 seconds
  const waitingSeconds = waitingMinutes * 60;
  const waitingUnits = Math.floor(waitingSeconds / MUMBAI_FARE_RULES.WAITING_INTERVAL);
  const waitingCharge = waitingUnits * MUMBAI_FARE_RULES.WAITING_RATE;
  if (waitingCharge > 0) {
    appliedRules.push(`Waiting: ${waitingUnits} units × ₹${MUMBAI_FARE_RULES.WAITING_RATE} = ₹${waitingCharge}`);
  }

  const subtotalBeforeNight = baseFare + distanceCharge + waitingCharge;

  // Night surcharge
  const nightActive = departureTime ? isNightTime(departureTime) : false;
  let nightSurcharge = 0;
  if (nightActive) {
    nightSurcharge = subtotalBeforeNight * MUMBAI_FARE_RULES.NIGHT_SURCHARGE_RATE;
    appliedRules.push(`Night surcharge (12 AM–5 AM): 25% = ₹${nightSurcharge.toFixed(2)}`);
  }

  const tollCharge = hasToll ? (tollAmount || 0) : 0;
  if (tollCharge > 0) {
    appliedRules.push(`Toll: ₹${tollCharge}`);
  }

  const subtotal = subtotalBeforeNight + nightSurcharge;
  const total = Math.ceil(subtotal + tollCharge);

  const round2 = (n: number) => Math.round(n * 100) / 100;

  const breakdown: FareBreakdown = {
    baseFare: round2(baseFare),
    distanceCharge: round2(distanceCharge),
    waitingCharge: round2(waitingCharge),
    nightSurcharge: round2(nightSurcharge),
    tollCharge: round2(tollCharge),
    subtotal: round2(subtotal),
    total,
  };

  return {
    breakdown,
    totalFare: total,
    fareRangeMin: Math.floor(total * 0.9),
    fareRangeMax: Math.ceil(total * 1.1),
    isNightSurcharge: nightActive,
    appliedRules,
  };
};

export const getVerdict = (expectedFare: number, actualFare: number): VerificationResult => {
  const difference = actualFare - expectedFare;
  const differencePercent = (difference / expectedFare) * 100;

  let verdict: VerdictType;
  if (differencePercent <= 10) verdict = 'fair';
  else if (differencePercent <= 20) verdict = 'slightly_high';
  else if (differencePercent <= 40) verdict = 'suspicious';
  else verdict = 'likely_overcharged';

  return {
    expectedFare,
    actualFare,
    difference: Math.round(difference * 100) / 100,
    differencePercent: Math.round(differencePercent * 10) / 10,
    verdict,
    isOvercharged: verdict === 'suspicious' || verdict === 'likely_overcharged',
    toleranceBandMin: Math.floor(expectedFare * 0.9),
    toleranceBandMax: Math.ceil(expectedFare * 1.1),
  };
};

export const getVerdictLabel = (verdict: VerdictType): string => {
  const labels: Record<VerdictType, string> = {
    fair: 'Fair',
    slightly_high: 'Slightly High',
    suspicious: 'Suspicious',
    likely_overcharged: 'Likely Overcharged',
  };
  return labels[verdict];
};

export const getVerdictColor = (verdict: VerdictType): string => {
  const colors: Record<VerdictType, string> = {
    fair: 'text-success',
    slightly_high: 'text-warning',
    suspicious: 'text-orange-400',
    likely_overcharged: 'text-danger',
  };
  return colors[verdict];
};

export const formatCurrency = (amount: number): string => {
  return `₹${amount.toFixed(2)}`;
};

export const generateWhatsAppComplaintText = (data: {
  expectedFare: number;
  actualFare: number;
  difference: number;
  verdict: VerdictType;
  autoPlate?: string;
  route?: { pickup?: string; dropoff?: string };
  timestamp: Date;
}): string => {
  const { expectedFare, actualFare, difference, verdict, autoPlate, route, timestamp } = data;
  const date = timestamp.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  let text = `🚨 *AutoFair Complaint Report*\n\n`;
  text += `📅 Date: ${date}\n`;
  if (autoPlate) text += `🚗 Auto No.: ${autoPlate}\n`;
  if (route?.pickup || route?.dropoff) {
    text += `📍 Route: ${route.pickup || '?'} → ${route.dropoff || '?'}\n`;
  }
  text += `\n💰 *Fare Details:*\n`;
  text += `Expected: ₹${expectedFare}\n`;
  text += `Charged: ₹${actualFare}\n`;
  text += `Difference: ₹${difference}\n`;
  text += `\n⚠️ Verdict: ${getVerdictLabel(verdict)}\n`;
  text += `\n_This report was generated by AutoFair. This is an estimate-based comparison._\n`;
  text += `_Download AutoFair to protect your rights as a passenger._`;

  return encodeURIComponent(text);
};

/**
 * The fare to compare with the meter. If the passenger entered the waiting time at the end of the ride
 * (scan page), the estimate is recomputed with it; otherwise the original estimate is used.
 */
export const expectedFareFor = (
  estimatedFare: number | null,
  fareInput: FareInput | null,
  meterWaitingMinutes: number | null,
): number | null => {
  if (fareInput && meterWaitingMinutes !== null) {
    return calculateFare({ ...fareInput, waitingMinutes: meterWaitingMinutes }).totalFare;
  }
  return estimatedFare;
};

/** ₹ charged for a waiting time, as the meter counts it (₹1 per full 80 seconds). */
export const waitingChargeFor = (minutes: number): number =>
  Math.floor((minutes * 60) / MUMBAI_FARE_RULES.WAITING_INTERVAL) * MUMBAI_FARE_RULES.WAITING_RATE;

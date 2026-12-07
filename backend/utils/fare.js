// Mumbai auto-rickshaw fare engine (server copy).
// Must give exactly the same results as frontend/lib/fare.ts:
// tests/fareParity.test.js runs both on the same inputs.

const FARE_RULES = {
  BASE_FARE: 27, // ₹ for the first 1.5 km (MMRTA, from 1 Sep 2026)
  BASE_DISTANCE: 1.5, // km included in the base fare
  PER_KM_RATE: 18.22, // ₹ per km after the first 1.5 km
  WAITING_RATE: 1, // ₹ per waiting unit
  WAITING_INTERVAL: 80, // seconds per waiting unit
  NIGHT_SURCHARGE_RATE: 0.25, // +25% on base + distance + waiting
  NIGHT_START_HOUR: 0, // 12:00 AM
  NIGHT_END_HOUR: 5, // 5:00 AM
};

const round2 = (n) => Math.round(n * 100) / 100;

// The tariff follows Mumbai time (IST = UTC+5:30, no daylight saving), whatever zone the server runs in
const IST_OFFSET_MS = 330 * 60 * 1000;
const istHour = (date) => new Date(new Date(date).getTime() + IST_OFFSET_MS).getUTCHours();

const isNightTime = (date) => {
  const hour = istHour(date);
  return hour >= FARE_RULES.NIGHT_START_HOUR && hour < FARE_RULES.NIGHT_END_HOUR;
};

const calculateFare = ({ distance, waitingMinutes = 0, departureTime, hasToll = false, tollAmount = 0 }) => {
  const baseFare = FARE_RULES.BASE_FARE;
  const distanceCharge = distance > FARE_RULES.BASE_DISTANCE
    ? (distance - FARE_RULES.BASE_DISTANCE) * FARE_RULES.PER_KM_RATE
    : 0;

  const waitingUnits = Math.floor((waitingMinutes * 60) / FARE_RULES.WAITING_INTERVAL);
  const waitingCharge = waitingUnits * FARE_RULES.WAITING_RATE;

  const beforeNight = baseFare + distanceCharge + waitingCharge;
  const isNightSurcharge = departureTime ? isNightTime(departureTime) : false;
  const nightSurcharge = isNightSurcharge ? beforeNight * FARE_RULES.NIGHT_SURCHARGE_RATE : 0;

  const tollCharge = hasToll ? tollAmount || 0 : 0;
  const subtotal = beforeNight + nightSurcharge;
  const total = Math.ceil(subtotal + tollCharge);

  return {
    breakdown: {
      baseFare: round2(baseFare),
      distanceCharge: round2(distanceCharge),
      waitingCharge: round2(waitingCharge),
      nightSurcharge: round2(nightSurcharge),
      tollCharge: round2(tollCharge),
      subtotal: round2(subtotal),
      total,
    },
    totalFare: total,
    fareRangeMin: Math.floor(total * 0.9),
    fareRangeMax: Math.ceil(total * 1.1),
    isNightSurcharge,
  };
};

// Verdict from how much the meter is above the estimate (a meter below the estimate is fair).
const getVerdict = (expectedFare, actualFare) => {
  const difference = actualFare - expectedFare;
  const differencePercent = (difference / expectedFare) * 100;

  let verdict;
  if (differencePercent <= 10) verdict = 'fair';
  else if (differencePercent <= 20) verdict = 'slightly_high';
  else if (differencePercent <= 40) verdict = 'suspicious';
  else verdict = 'likely_overcharged';

  return {
    expectedFare,
    actualFare,
    difference: round2(difference),
    differencePercent: Math.round(differencePercent * 10) / 10,
    verdict,
    isOvercharged: verdict === 'suspicious' || verdict === 'likely_overcharged',
  };
};

module.exports = { FARE_RULES, isNightTime, calculateFare, getVerdict };

const axios = require('axios');
const FareEstimate = require('../models/FareEstimate');
const MeterScan = require('../models/MeterScan');
const RideHistory = require('../models/RideHistory');

// Mumbai auto fare rules
const FARE_RULES = {
  BASE_FARE: 26,          // ₹26 for first 1.5km
  BASE_DISTANCE: 1.5,     // km
  PER_KM_RATE: 17.14,    // ₹/km after first 1.5km
  WAITING_RATE: 1,        // ₹ per 80 seconds
  NIGHT_SURCHARGE: 0.25,  // 25% surcharge
  NIGHT_START: 0,         // 12 AM
  NIGHT_END: 5,           // 5 AM
};

const isNightTime = (date) => {
  const hour = new Date(date).getHours();
  return hour >= FARE_RULES.NIGHT_START && hour < FARE_RULES.NIGHT_END;
};

const calculateFare = ({ distance, waitingMinutes = 0, departureTime, hasToll = false, tollAmount = 0 }) => {
  let baseFare = FARE_RULES.BASE_FARE;
  let distanceCharge = 0;

  if (distance > FARE_RULES.BASE_DISTANCE) {
    distanceCharge = (distance - FARE_RULES.BASE_DISTANCE) * FARE_RULES.PER_KM_RATE;
  }

  // Waiting charge: ₹1 per 80 seconds
  const waitingSeconds = waitingMinutes * 60;
  const waitingCharge = Math.floor(waitingSeconds / 80) * FARE_RULES.WAITING_RATE;

  const subtotal = baseFare + distanceCharge + waitingCharge;

  // Night surcharge
  let nightSurcharge = 0;
  const nightSurchargeActive = departureTime ? isNightTime(departureTime) : false;
  if (nightSurchargeActive) {
    nightSurcharge = subtotal * FARE_RULES.NIGHT_SURCHARGE;
  }

  const tollCharge = hasToll ? (tollAmount || 0) : 0;
  const total = Math.ceil(subtotal + nightSurcharge + tollCharge);

  return {
    baseFare: Math.round(baseFare * 100) / 100,
    distanceCharge: Math.round(distanceCharge * 100) / 100,
    waitingCharge: Math.round(waitingCharge * 100) / 100,
    nightSurcharge: Math.round(nightSurcharge * 100) / 100,
    tollCharge: Math.round(tollCharge * 100) / 100,
    subtotal: Math.round(subtotal * 100) / 100,
    total,
  };
};

const getVerdict = (expectedFare, actualFare) => {
  if (!expectedFare || !actualFare) return null;
  const diff = actualFare - expectedFare;
  const diffPercent = (diff / expectedFare) * 100;

  if (diffPercent <= 10) return 'fair';
  if (diffPercent <= 20) return 'slightly_high';
  if (diffPercent <= 40) return 'suspicious';
  return 'likely_overcharged';
};

// @desc    Estimate fare
// @route   POST /api/fare/estimate
// @access  Public (optional auth)
const estimateFare = async (req, res) => {
  try {
    const {
      pickup, dropoff, distance, duration,
      waitingMinutes, departureTime, hasToll, tollAmount,
    } = req.body;

    if (!distance || distance <= 0) {
      return res.status(400).json({ success: false, message: 'Distance is required.' });
    }

    if (!pickup || !dropoff) {
      return res.status(400).json({ success: false, message: 'Pickup and dropoff locations are required.' });
    }

    const nightSurchargeActive = departureTime ? isNightTime(departureTime) : false;

    const breakdown = calculateFare({
      distance,
      waitingMinutes: waitingMinutes || 0,
      departureTime,
      hasToll: hasToll || false,
      tollAmount: tollAmount || 0,
    });

    const fareRangeMin = Math.floor(breakdown.total * 0.9);
    const fareRangeMax = Math.ceil(breakdown.total * 1.1);

    let savedEstimate = null;
    if (req.user) {
      savedEstimate = await FareEstimate.create({
        userId: req.user._id,
        pickup,
        dropoff,
        distance,
        duration,
        waitingMinutes: waitingMinutes || 0,
        departureTime,
        isNightSurcharge: nightSurchargeActive,
        hasToll: hasToll || false,
        tollAmount: tollAmount || 0,
        breakdown,
        totalFare: breakdown.total,
        fareRangeMin,
        fareRangeMax,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        breakdown,
        totalFare: breakdown.total,
        fareRangeMin,
        fareRangeMax,
        isNightSurcharge: nightSurchargeActive,
        estimateId: savedEstimate?._id,
        fareRules: FARE_RULES,
      },
    });
  } catch (error) {
    console.error('Fare estimate error:', error);
    return res.status(500).json({ success: false, message: 'Failed to calculate fare.' });
  }
};

// @desc    Verify fare (compare estimate vs meter)
// @route   POST /api/fare/verify
// @access  Protected
const verifyFare = async (req, res) => {
  try {
    const { expectedFare, actualFare, estimateId } = req.body;

    if (!expectedFare || !actualFare) {
      return res.status(400).json({ success: false, message: 'Both expected and actual fares are required.' });
    }

    const verdict = getVerdict(expectedFare, actualFare);
    const difference = actualFare - expectedFare;
    const differencePercent = ((difference / expectedFare) * 100).toFixed(1);

    return res.status(200).json({
      success: true,
      data: {
        expectedFare,
        actualFare,
        difference: Math.round(difference * 100) / 100,
        differencePercent: parseFloat(differencePercent),
        verdict,
        isOvercharged: verdict === 'suspicious' || verdict === 'likely_overcharged',
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to verify fare.' });
  }
};

// @desc    Get fare estimate history
// @route   GET /api/fare/history
// @access  Protected
const getFareHistory = async (req, res) => {
  try {
    const estimates = await FareEstimate.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({ success: true, data: { estimates } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch fare history.' });
  }
};

// @desc    Save meter scan
// @route   POST /api/fare/scan
// @access  Protected
const saveMeterScan = async (req, res) => {
  try {
    const { ocrValue, ocrRawText, confidence, isManuallyVerified, manualValue, processingTime, frameCount } = req.body;

    const scan = await MeterScan.create({
      userId: req.user._id,
      image: req.processedFile || req.body.image,
      ocrValue: isManuallyVerified ? (manualValue || ocrValue) : ocrValue,
      ocrRawText,
      confidence,
      isManuallyVerified: isManuallyVerified || false,
      manualValue,
      processingTime,
      frameCount: frameCount || 1,
    });

    return res.status(201).json({
      success: true,
      message: 'Meter scan saved.',
      data: { scan },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save meter scan.' });
  }
};

// @desc    Search addresses (proxy to OSM)
const searchAddress = async (req, res) => {
  const { q } = req.query;
  if (!q) return res.status(400).json({ success: false, message: 'Query is required.' });

  try {
    const response = await axios.get(`https://nominatim.openstreetmap.org/search`, {
      params: {
        format: 'json',
        q: `${q} Mumbai`,
        limit: 5,
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'AutoFair/1.0 (contact@autofair.app)'
      }
    });
    return res.status(200).json(response.data);
  } catch (error) {
    console.error('OSM Search Error:', error.message);
    return res.status(500).json({ success: false, message: 'Location search failed.' });
  }
};

// @desc    Reverse geocode (proxy to OSM)
const reverseGeocode = async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) return res.status(400).json({ success: false, message: 'Coordinates are required.' });

  try {
    const response = await axios.get(`https://nominatim.openstreetmap.org/reverse`, {
      params: {
        format: 'json',
        lat,
        lon
      },
      headers: {
        'User-Agent': 'AutoFair/1.0 (contact@autofair.app)'
      }
    });
    return res.status(200).json(response.data);
  } catch (error) {
    console.error('OSM Reverse Error:', error.message);
    return res.status(500).json({ success: false, message: 'Reverse geocoding failed.' });
  }
};

module.exports = { 
  estimateFare, 
  verifyFare, 
  getFareHistory, 
  saveMeterScan, 
  calculateFare, 
  getVerdict,
  searchAddress,
  reverseGeocode
};

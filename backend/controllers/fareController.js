const FareEstimate = require('../models/FareEstimate');
const MeterScan = require('../models/MeterScan');
const { FARE_RULES, calculateFare, getVerdict } = require('../utils/fare');

// @desc    Estimate fare
// @route   POST /api/fare/estimate
// @access  Public (saved to history only when logged in)
const estimateFare = async (req, res) => {
  try {
    const { pickup, dropoff, distance, duration, waitingMinutes = 0, departureTime, hasToll = false, tollAmount = 0 } = req.body;

    const result = calculateFare({ distance, waitingMinutes, departureTime, hasToll, tollAmount });

    let savedEstimate = null;
    if (req.user) {
      savedEstimate = await FareEstimate.create({
        userId: req.user._id,
        pickup,
        dropoff,
        distance,
        duration,
        waitingMinutes,
        departureTime,
        isNightSurcharge: result.isNightSurcharge,
        hasToll,
        tollAmount,
        breakdown: result.breakdown,
        totalFare: result.totalFare,
        fareRangeMin: result.fareRangeMin,
        fareRangeMax: result.fareRangeMax,
      });
    }

    return res.status(200).json({
      success: true,
      data: { ...result, estimateId: savedEstimate?._id, fareRules: FARE_RULES },
    });
  } catch (error) {
    console.error('Fare estimate error:', error);
    return res.status(500).json({ success: false, message: 'Failed to calculate fare.', code: 'SERVER_ERROR' });
  }
};

// @desc    Verify fare (compare estimate vs meter)
// @route   POST /api/fare/verify
// @access  Protected
const verifyFare = async (req, res) => {
  const { expectedFare, actualFare } = req.body;
  return res.status(200).json({ success: true, data: getVerdict(expectedFare, actualFare) });
};

// @desc    Get fare estimate history
// @route   GET /api/fare/history
// @access  Protected
const getFareHistory = async (req, res) => {
  try {
    const estimates = await FareEstimate.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20);
    return res.status(200).json({ success: true, data: { estimates } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch fare history.', code: 'SERVER_ERROR' });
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
      ocrValue: isManuallyVerified ? manualValue || ocrValue : ocrValue,
      ocrRawText,
      confidence,
      isManuallyVerified: isManuallyVerified || false,
      manualValue,
      processingTime,
      frameCount: frameCount || 1,
    });

    return res.status(201).json({ success: true, message: 'Meter scan saved.', data: { scan } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save meter scan.', code: 'SERVER_ERROR' });
  }
};

module.exports = { estimateFare, verifyFare, getFareHistory, saveMeterScan };

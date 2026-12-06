/**
 * @desc    Process meter image and return extracted text via OCR.space API
 * @route   POST /api/ocr/scan
 * @access  Private
 */
const scanMeter = async (req, res) => {
  try {
    const { image } = req.body; // base64 encoded image string (with data URI prefix)

    if (!image) {
      return res.status(400).json({ success: false, message: 'No image provided' });
    }

    const apiKey = process.env.OCR_SPACE_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ success: false, message: 'OCR service is not configured (missing OCR_SPACE_API_KEY).' });
    }
    
    // We must send data as FormData to OCR.space for robust base64 handling
    const formData = new FormData();
    formData.append('apikey', apiKey);
    formData.append('base64Image', image);
    formData.append('OCREngine', '2'); // Engine 2 is much better for numbers and digital clocks

    const ocrResponse = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      body: formData, // fetch natively supports FormData, which sets the correct multipart boundary
    });

    if (ocrResponse.status === 429) {
      return res.status(429).json({
        success: false,
        message: 'OCR.space free API limit reached. Please wait or use your own API key.',
      });
    }

    if (!ocrResponse.ok) {
      throw new Error(`OCR.space API responded with status ${ocrResponse.status}`);
    }

    const data = await ocrResponse.json();

    if (data.IsErroredOnProcessing) {
      console.error('OCR.space Error:', data.ErrorMessage);
      return res.status(500).json({
        success: false,
        message: 'OCR processing failed',
        error: data.ErrorMessage
      });
    }

    // Extract text from OCR.space response
    let extractedText = '';
    if (data.ParsedResults && data.ParsedResults.length > 0) {
      extractedText = data.ParsedResults[0].ParsedText || '';
    }

    res.json({
      success: true,
      text: extractedText,
    });
  } catch (error) {
    console.error('OCR Controller Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to process image with OCR.space',
      error: error.message 
    });
  }
};

module.exports = {
  scanMeter,
};

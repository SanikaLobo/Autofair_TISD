const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPEG, PNG, WEBP, GIF) are allowed'), false);
  }
};

const sanitizeFilename = (originalname) => {
  const ext = path.extname(originalname).toLowerCase();
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `upload_${timestamp}_${random}${ext}`;
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 5,
  },
});

// Convert buffer to base64 data URL for storage
const processUploadedFiles = (req, res, next) => {
  const toBase64 = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

  if (req.files) {
    if (Array.isArray(req.files)) {
      req.processedFiles = req.files.map(toBase64);
    } else {
      // It's an object (from upload.fields)
      req.processedFields = {};
      Object.keys(req.files).forEach(key => {
        req.processedFields[key] = req.files[key].map(toBase64);
      });
      
      // Specifically for complaints:
      if (req.processedFields.meterImage) {
        req.processedFile = req.processedFields.meterImage[0];
      }
      if (req.processedFields.images) {
        req.processedFiles = req.processedFields.images;
      }
    }
  } else if (req.file) {
    req.processedFile = toBase64(req.file);
  }
  next();
};

module.exports = { upload, sanitizeFilename, processUploadedFiles };

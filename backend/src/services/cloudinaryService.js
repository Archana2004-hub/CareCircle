const cloudinary = require('cloudinary').v2;
const config = require('../config/env');

function hasCloudinaryConfig() {
  return Boolean(
    config.cloudinary.cloudName &&
      config.cloudinary.apiKey &&
      config.cloudinary.apiSecret
  );
}

if (hasCloudinaryConfig()) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
  });
}

async function uploadDocumentBuffer(buffer, filename = 'document') {
  if (!hasCloudinaryConfig()) {
    return {
      url: `mock://cloudinary/${Date.now()}-${encodeURIComponent(filename)}`,
      publicId: '',
      storageMode: 'mock',
      note: 'MOCK_UPLOAD: Cloudinary credentials not configured.',
    };
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'carecircle/verifications', resource_type: 'auto' },
      (err, result) => {
        if (err) return reject(err);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          storageMode: 'cloudinary',
        });
      }
    );
    stream.end(buffer);
  });
}

module.exports = { uploadDocumentBuffer, hasCloudinaryConfig };

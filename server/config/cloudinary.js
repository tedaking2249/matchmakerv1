require('dotenv').config();
const fs = require('fs');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Upload a photo, delete the temporary local copy and return its web address
module.exports = async (filePath) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, { folder: 'unimatch/profiles' });
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload failed:', error.message);
    throw error;
  } finally {
    fs.promises.unlink(filePath).catch(() => {});
  }
};

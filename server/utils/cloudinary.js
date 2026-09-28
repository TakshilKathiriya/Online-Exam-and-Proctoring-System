const cloudinary = require('cloudinary').v2;

// Configure Cloudinary from environment variables
const isCloudinaryConfigured = () => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    return !!(
        cloudName &&
        apiKey &&
        apiSecret &&
        cloudName !== 'your_cloud_name' &&
        apiKey !== 'your_api_key' &&
        apiSecret !== "secrets"
    );
};

if (isCloudinaryConfigured()) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true,
    });
}

/**
 * Upload base64 violation snapshot strictly to Cloudinary
 * Photos are stored EXCLUSIVELY in Cloudinary (never on local disk).
 * @param {string} base64Data - Data URL or base64 string
 * @param {Object} metadata - Optional metadata (examId, studentId, violationType)
 * @returns {Promise<string>} Public Cloudinary image URL
 */
const uploadViolationSnapshot = async (base64Data, metadata = {}) => {
    if (!base64Data) return '';

    if (!isCloudinaryConfigured()) {
        console.warn('Cloudinary is not configured in .env. Violation snapshot could not be uploaded.');
        return '';
    }

    try {
        const uploadResult = await cloudinary.uploader.upload(base64Data, {
            folder: 'exam_proctoring/violations',
            resource_type: 'image',
            tags: [
                metadata.examId ? `exam_${metadata.examId}` : 'exam',
                metadata.studentId ? `student_${metadata.studentId}` : 'student',
                metadata.violationType || 'violation',
            ],
        });
        return uploadResult.secure_url;
    } catch (err) {
        console.error('Cloudinary upload error:', err.message);
        return '';
    }
};

module.exports = {
    cloudinary,
    isCloudinaryConfigured,
    uploadViolationSnapshot,
};

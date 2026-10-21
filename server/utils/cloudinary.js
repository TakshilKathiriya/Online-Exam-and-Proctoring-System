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

const ensureCloudinaryConfig = () => {
    if (isCloudinaryConfigured()) {
        cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
            secure: true,
        });
    }
};

// Initial config attempt
ensureCloudinaryConfig();

/**
 * Upload base64 violation snapshot strictly to Cloudinary
 * Photos are stored EXCLUSIVELY in Cloudinary (never on local disk).
 * @param {string} base64Data - Data URL or base64 string
 * @param {Object} metadata - Optional metadata (examId, studentId, violationType)
 * @returns {Promise<string>} Public Cloudinary image URL
 */
const uploadViolationSnapshot = async (base64Data, metadata = {}) => {
    if (!base64Data) return '';

    ensureCloudinaryConfig();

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

/**
 * Upload a question image to Cloudinary.
 * Falls back to data URL if Cloudinary is not configured or fails, ensuring questions never lose images.
 * @param {string} base64Data - Data URL or raw base64 string
 * @param {Object} metadata - Optional metadata (examId)
 * @returns {Promise<{ url: string, publicId: string }>}
 */
const uploadQuestionImage = async (base64Data, metadata = {}) => {
    if (!base64Data) return { url: '', publicId: '' };

    ensureCloudinaryConfig();

    if (!isCloudinaryConfigured()) {
        console.warn('Cloudinary is not configured in .env. Using data URL fallback.');
        return { url: base64Data, publicId: '' };
    }

    try {
        const uploadResult = await cloudinary.uploader.upload(base64Data, {
            folder: 'exam_proctoring/question_images',
            resource_type: 'image',
            tags: [
                metadata.examId ? `exam_${metadata.examId}` : 'exam',
                'question_image',
            ],
        });
        return { url: uploadResult.secure_url, publicId: uploadResult.public_id };
    } catch (err) {
        console.error('Cloudinary question image upload error:', err.message);
        return { url: base64Data, publicId: '' };
    }
};

/**
 * Delete an image from Cloudinary by its public_id.
 * Safe to call with an empty/null publicId — it will be a no-op.
 * @param {string} publicId - Cloudinary public_id of the image to delete
 */
const deleteCloudinaryImage = async (publicId) => {
    ensureCloudinaryConfig();
    if (!publicId || !isCloudinaryConfigured()) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (err) {
        console.error('Cloudinary image deletion error:', err.message);
    }
};

/**
 * Upload student registration photo to Cloudinary.
 * @param {string} base64Data - Data URL or base64 string
 * @param {Object} metadata - Optional metadata (studentId, email)
 * @returns {Promise<string>} Public Cloudinary image URL
 */
const uploadRegistrationPhoto = async (base64Data, metadata = {}) => {
    if (!base64Data) return '';

    ensureCloudinaryConfig();

    if (!isCloudinaryConfigured()) {
        console.warn('Cloudinary is not configured in .env. Registration photo could not be uploaded.');
        return '';
    }

    try {
        const uploadResult = await cloudinary.uploader.upload(base64Data, {
            folder: 'exam_proctoring/registration_photos',
            resource_type: 'image',
            tags: [
                metadata.studentId ? `student_${metadata.studentId}` : 'student',
                'registration_photo',
            ],
        });
        return uploadResult.secure_url;
    } catch (err) {
        console.error('Cloudinary registration photo upload error:', err.message);
        return '';
    }
};

module.exports = {
    cloudinary,
    isCloudinaryConfigured,
    uploadViolationSnapshot,
    uploadRegistrationPhoto,
    uploadQuestionImage,
    deleteCloudinaryImage,
};

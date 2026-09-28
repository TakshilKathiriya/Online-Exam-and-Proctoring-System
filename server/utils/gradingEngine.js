const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Initialize Gemini client using environment variable
 */
const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
        return null;
    }
    return new GoogleGenerativeAI(apiKey);
};

/**
 * Evaluate a student's descriptive answer using Google Gemini
 *
 * @param {Object} params
 * @param {string} params.questionText     - The question prompt
 * @param {string} params.referenceAnswer  - Instructor's model answer
 * @param {string} params.studentAnswer    - Student's written response
 * @param {number} params.maxMarks         - Maximum marks allocated for this question
 * @returns {Promise<{score: number, feedback: string, evaluatedBy: string}>}
 */
const evaluateDescriptiveAnswer = async ({ questionText, referenceAnswer, studentAnswer, maxMarks = 5 }) => {
    // Guard against empty/blank student submission
    if (!studentAnswer || !String(studentAnswer).trim()) {
        return {
            score: 0,
            feedback: 'No answer was provided by the student for this question.',
            evaluatedBy: 'ai',
        };
    }

    const genAI = getGeminiClient();
    if (!genAI) {
        console.warn('GEMINI_API_KEY is not configured in server/.env. Descriptive evaluation skipped.');
        return {
            score: 0,
            feedback: 'Automatic evaluation pending: GEMINI_API_KEY is not configured in server/.env.',
            evaluatedBy: 'ai',
        };
    }

    try {
        const modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
        const model = genAI.getGenerativeModel({ model: modelName });

        const prompt = `You are a strict and fair academic examiner grading university examination answers.
Your task is to evaluate the student's answer against the reference answer and question requirements.

Evaluation Instructions:
1. Compare factual accuracy, conceptual depth, correct terminology, and completeness against the Reference Answer.
2. Award a numerical score between 0 and ${maxMarks}. Partial marks (e.g. 2.5, 3.0) are encouraged for partially correct answers.
3. If the answer is completely irrelevant, nonsensical, or incorrect, award 0.
4. If the answer covers all essential points of the reference answer, award full marks (${maxMarks}).
5. Provide a constructive, concise rationale (2 to 3 sentences) highlighting what the student explained well and which points were missing or inaccurate.

Output Format:
You must return ONLY a valid JSON object with this exact structure (no markdown, no code fences):
{"score": <number between 0 and ${maxMarks}>, "feedback": "<2-3 sentence constructive evaluation>"}

Question:
${questionText}

Maximum Marks: ${maxMarks}

Reference / Ideal Answer:
${referenceAnswer || 'Evaluate based on general academic accuracy for this question.'}

Student's Answer:
${studentAnswer}`;

        const result = await model.generateContent(prompt);
        const rawContent = result.response.text();

        if (!rawContent) {
            throw new Error('Empty response received from Gemini API');
        }

        // Strip markdown code fences if model adds them despite instructions
        const cleaned = rawContent
            .replace(/```json\s*/gi, '')
            .replace(/```\s*/g, '')
            .trim();

        const parsed = JSON.parse(cleaned);

        // Clamp score between 0 and maxMarks, rounded to 1 decimal place
        let score = Number(parsed.score);
        if (isNaN(score) || score < 0) score = 0;
        if (score > maxMarks) score = maxMarks;
        score = Math.round(score * 10) / 10;

        return {
            score,
            feedback: parsed.feedback ? String(parsed.feedback).trim() : 'Evaluated by Gemini.',
            evaluatedBy: 'ai',
        };
    } catch (err) {
        console.error('Gemini grading error:', err.message);
        return {
            score: 0,
            feedback: `AI evaluation error: ${err.message}`,
            evaluatedBy: 'ai',
        };
    }
};

module.exports = {
    evaluateDescriptiveAnswer,
};

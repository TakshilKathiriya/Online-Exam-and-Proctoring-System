const nodemailer = require('nodemailer');
const crypto = require('crypto');

/**
 * Create and return a Nodemailer transporter using SMTP credentials from .env
 */
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: false, // TLS via STARTTLS
    auth: {
      user: process.env.SMTP_EMAIL,
      pass: process.env.SMTP_PASSWORD,
    },
  });
};

/**
 * Generate a cryptographically-safe 6-digit OTP
 */
const generateOTP = () => {
  // crypto.randomInt is cryptographically secure unlike Math.random()
  return crypto.randomInt(100000, 1000000).toString();
};

/**
 * Send OTP email for email verification during registration
 * @param {string} toEmail  - Recipient email
 * @param {string} otp      - 6-digit OTP code
 * @param {string} name     - Recipient name (for personalisation)
 */
const sendOTPEmail = async (toEmail, otp, name = 'User') => {
  const transporter = createTransporter();

  const fromName = process.env.FROM_NAME || 'Exam Proctoring System';
  const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_EMAIL;

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to: toEmail,
    subject: 'Verify your email — Exam Proctoring System',
    html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Email Verification</title>
        </head>
        <body style="margin:0;padding:0;background:#0f0f17;font-family:'Segoe UI',Arial,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
            <tr>
              <td align="center">
                <table width="480" cellpadding="0" cellspacing="0"
                  style="background:#1a1a2e;border-radius:16px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">

                  <!-- Header -->
                  <tr>
                    <td style="padding:32px 40px 24px;text-align:center;background:linear-gradient(135deg,#6366f1,#4f46e5);">
                      <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;letter-spacing:-0.3px;">
                        Exam Proctoring System
                      </h1>
                      <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:13px;">Email Verification</p>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:36px 40px;">
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 12px;">Hi <strong style="color:#f1f1f4;">${name}</strong>,</p>
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 28px;line-height:1.6;">
                        Use the verification code below to complete your registration.
                        This code is valid for <strong style="color:#f1f1f4;">10 minutes</strong>.
                      </p>

                      <!-- OTP Box -->
                      <div style="text-align:center;margin:0 0 28px;">
                        <div style="display:inline-block;padding:20px 40px;background:rgba(99,102,241,0.12);
                          border:2px solid rgba(99,102,241,0.4);border-radius:12px;">
                          <span style="font-size:42px;font-weight:800;letter-spacing:12px;color:#818cf8;
                            font-family:'Courier New',monospace;">
                            ${otp}
                          </span>
                        </div>
                      </div>

                      <p style="color:#9191a4;font-size:13px;margin:0;text-align:center;">
                        If you didn't request this, you can safely ignore this email.
                      </p>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
                      <p style="color:#5c5c70;font-size:12px;margin:0;">
                        © ${new Date().getFullYear()} BVM Engineering — Exam Proctoring System
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        `,
  };

  await transporter.sendMail(mailOptions);
};

/**
 * Send notification email to student when an exam is published/available
 */
const sendExamPublishedEmail = async ({
  toEmail,
  name = 'Student',
  examTitle,
  subject,
  startTime,
  endTime,
  duration,
  examCode,
}) => {
  const fromName = process.env.FROM_NAME || 'Exam Proctoring System';
  const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_EMAIL;
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
    console.warn(`[EmailService] SMTP credentials not set; skipping exam published email to ${toEmail}`);
    return;
  }

  const transporter = createTransporter();

  const formattedStart = startTime ? new Date(startTime).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Immediately';
  const formattedEnd = endTime ? new Date(endTime).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Open';

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to: toEmail,
    subject: `New Exam Available: ${examTitle} — Exam Proctoring System`,
    html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>New Exam Scheduled</title>
        </head>
        <body style="margin:0;padding:0;background:#0f0f17;font-family:'Segoe UI',Arial,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
            <tr>
              <td align="center">
                <table width="520" cellpadding="0" cellspacing="0"
                  style="background:#1a1a2e;border-radius:16px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">

                  <!-- Header -->
                  <tr>
                    <td style="padding:32px 40px 24px;text-align:center;background:linear-gradient(135deg,#6366f1,#4f46e5);">
                      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;letter-spacing:-0.3px;">
                        New Exam Available
                      </h1>
                      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
                        Exam Proctoring System — BVM Engineering
                      </p>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:36px 40px;">
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 16px;">
                        Hello <strong style="color:#f1f1f4;">${name}</strong>,
                      </p>
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 24px;line-height:1.6;">
                        A new exam has been scheduled and is now available on your dashboard. Please review the details below:
                      </p>

                      <!-- Exam Details Box -->
                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#121224;border-radius:12px;border:1px solid rgba(255,255,255,0.06);margin-bottom:28px;">
                        <tr>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#8e8ea0;font-size:13px;width:35%;">Exam Title:</td>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#f1f1f4;font-size:14px;font-weight:600;">${examTitle}</td>
                        </tr>
                        ${subject ? `
                        <tr>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#8e8ea0;font-size:13px;">Subject:</td>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#f1f1f4;font-size:14px;">${subject}</td>
                        </tr>` : ''}
                        <tr>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#8e8ea0;font-size:13px;">Duration:</td>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#818cf8;font-size:14px;font-weight:600;">${duration || 60} Minutes</td>
                        </tr>
                        <tr>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#8e8ea0;font-size:13px;">Start Window:</td>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#f1f1f4;font-size:13px;">${formattedStart}</td>
                        </tr>
                        <tr>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#8e8ea0;font-size:13px;">End Window:</td>
                          <td style="padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.05);color:#f1f1f4;font-size:13px;">${formattedEnd}</td>
                        </tr>
                        ${examCode ? `
                        <tr>
                          <td style="padding:14px 20px;color:#8e8ea0;font-size:13px;">Exam Code:</td>
                          <td style="padding:14px 20px;color:#fbbf24;font-size:15px;font-family:monospace;font-weight:700;">${examCode}</td>
                        </tr>` : ''}
                      </table>

                      <!-- Proctoring Reminder -->
                      <div style="background:rgba(239,68,68,0.08);border-left:3px solid #ef4444;padding:12px 16px;border-radius:4px;margin-bottom:28px;">
                        <p style="margin:0;color:#fca5a5;font-size:12px;line-height:1.5;">
                          <strong>Proctoring Notice:</strong> Fullscreen mode, webcam face monitoring, and single-display rules will be enforced during this session.
                        </p>
                      </div>

                      <!-- Button CTA -->
                      <div style="text-align:center;margin:0 0 24px;">
                        <a href="${clientUrl}/student/exams"
                          style="display:inline-block;padding:14px 32px;background:#6366f1;color:#ffffff;
                            font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;
                            box-shadow:0 4px 14px rgba(99,102,241,0.4);">
                          View Exam on Dashboard
                        </a>
                      </div>

                      <p style="color:#9191a4;font-size:13px;margin:0;text-align:center;">
                        Make sure your webcam is functioning and test your environment prior to start time.
                      </p>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
                      <p style="color:#5c5c70;font-size:12px;margin:0;">
                        © ${new Date().getFullYear()} BVM Engineering — Exam Proctoring System
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        `,
  };

  await transporter.sendMail(mailOptions);
};

/**
 * Send notification email to student when exam results are officially declared/published
 */
const sendResultsPublishedEmail = async ({
  toEmail,
  name = 'Student',
  examTitle,
  totalScore,
  maxScore,
  percentage,
  gradeLetter,
  submissionId,
}) => {
  const fromName = process.env.FROM_NAME || 'Exam Proctoring System';
  const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_EMAIL;
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
    console.warn(`[EmailService] SMTP credentials not set; skipping results email to ${toEmail}`);
    return;
  }

  const transporter = createTransporter();

  // Determine color accent based on percentage
  const isPassing = (percentage || 0) >= 40;
  const gradeColor = isPassing ? '#22c55e' : '#ef4444';

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to: toEmail,
    subject: `Results Declared: ${examTitle} — Exam Proctoring System`,
    html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Exam Results Declared</title>
        </head>
        <body style="margin:0;padding:0;background:#0f0f17;font-family:'Segoe UI',Arial,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
            <tr>
              <td align="center">
                <table width="520" cellpadding="0" cellspacing="0"
                  style="background:#1a1a2e;border-radius:16px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">

                  <!-- Header -->
                  <tr>
                    <td style="padding:32px 40px 24px;text-align:center;background:linear-gradient(135deg,#6366f1,#4f46e5);">
                      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;letter-spacing:-0.3px;">
                        Exam Results Released
                      </h1>
                      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
                        ${examTitle}
                      </p>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:36px 40px;">
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 16px;">
                        Hi <strong style="color:#f1f1f4;">${name}</strong>,
                      </p>
                      <p style="color:#c7c7d4;font-size:15px;margin:0 0 28px;line-height:1.6;">
                        Your proctor has reviewed and officially released the scores for <strong style="color:#f1f1f4;">${examTitle}</strong>. Here is your result summary:
                      </p>

                      <!-- Score Card -->
                      <div style="background:#121224;border-radius:12px;border:1px solid rgba(255,255,255,0.06);padding:24px;text-align:center;margin-bottom:28px;">
                        <table width="100%" cellpadding="0" cellspacing="0">
                          <tr>
                            <td align="center" style="padding-bottom:12px;">
                              <span style="color:#9191a4;font-size:12px;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Total Score</span>
                              <div style="color:#f1f1f4;font-size:36px;font-weight:800;margin-top:4px;">
                                ${totalScore} <span style="font-size:18px;color:#71718a;font-weight:500;">/ ${maxScore}</span>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td align="center">
                              <table cellpadding="0" cellspacing="0">
                                <tr>
                                  <td style="padding:0 16px;border-right:1px solid rgba(255,255,255,0.08);">
                                    <span style="color:#9191a4;font-size:11px;text-transform:uppercase;font-weight:600;">Percentage</span>
                                    <div style="color:#818cf8;font-size:20px;font-weight:700;margin-top:2px;">${percentage}%</div>
                                  </td>
                                  <td style="padding:0 16px;">
                                    <span style="color:#9191a4;font-size:11px;text-transform:uppercase;font-weight:600;">Grade</span>
                                    <div style="color:${gradeColor};font-size:20px;font-weight:700;margin-top:2px;">${gradeLetter || (isPassing ? 'PASS' : 'FAIL')}</div>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>
                      </div>

                      <!-- Button CTA -->
                      <div style="text-align:center;margin:0 0 24px;">
                        <a href="${clientUrl}/student/results${submissionId ? `?submissionId=${submissionId}` : ''}"
                          style="display:inline-block;padding:14px 32px;background:#6366f1;color:#ffffff;
                            font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;
                            box-shadow:0 4px 14px rgba(99,102,241,0.4);">
                          View Full Breakdown & Feedback
                        </a>
                      </div>

                      <p style="color:#9191a4;font-size:13px;margin:0;text-align:center;">
                        You can view per-question evaluation, AI feedback, and download your grade report on your portal.
                      </p>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
                      <p style="color:#5c5c70;font-size:12px;margin:0;">
                        © ${new Date().getFullYear()} BVM Engineering — Exam Proctoring System
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        `,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = {
  generateOTP,
  sendOTPEmail,
  sendExamPublishedEmail,
  sendResultsPublishedEmail,
};


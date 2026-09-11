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
                        📋 Exam Proctoring System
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

module.exports = { generateOTP, sendOTPEmail };

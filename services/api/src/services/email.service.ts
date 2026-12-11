
import { Resend } from 'resend';

import { env } from '../config/env.js';

let resend: Resend | null = null;

function getResendClient(): Resend {
  if (!env.RESEND_API_KEY) {
    throw new Error('EMAIL_SERVICE_NOT_CONFIGURED');
  }

  if (!resend) {
    resend = new Resend(env.RESEND_API_KEY);
  }

  return resend;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[character] ?? character;
  });
}

function createOtpEmailHtml(
  heading: string,
  name: string,
  description: string,
  otp: string,
): string {
  return `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#34483A">
      <h2>${heading}</h2>
      <p>Hello ${escapeHtml(name)},</p>
      <p>${description}</p>

      <div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:20px;background:#F2F6F1;border-radius:12px;text-align:center">
        ${otp}
      </div>

      <p>This code expires in 10 minutes.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
      <p style="color:#879187;font-size:12px">Bubilo — Every little moment matters.</p>
    </div>
  `;
}

export async function sendVerificationEmail(
  email: string,
  name: string,
  otp: string,
): Promise<void> {
  const client = getResendClient();

  const { error } = await client.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Verify your Bubilo account',
    html: createOtpEmailHtml(
      'Welcome to Bubilo!',
      name,
      'Use this verification code to activate your account:',
      otp,
    ),
  });

  if (error) {
    throw new Error('EMAIL_DELIVERY_FAILED');
  }
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  otp: string,
): Promise<void> {
  const client = getResendClient();

  const { error } = await client.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Your Bubilo password reset code',
    html: createOtpEmailHtml(
      'Reset your password',
      name,
      'Use this code to reset your Bubilo password:',
      otp,
    ),
  });

  if (error) {
    throw new Error('EMAIL_DELIVERY_FAILED');
  }
}

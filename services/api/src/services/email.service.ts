
import * as nodemailer from 'nodemailer';

import { env } from '../config/env.js';

let transporter: nodemailer.Transporter | null = null;

function getEmailTransporter(): nodemailer.Transporter {
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error('EMAIL_SERVICE_NOT_CONFIGURED');
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  return transporter;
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
        ${escapeHtml(otp)}
      </div>

      <p>This code expires in 10 minutes.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
      <p style="color:#879187;font-size:12px">Bubilo â€” Every little moment matters.</p>
    </div>
  `;
}

async function sendOtpEmail(
  email: string,
  subject: string,
  heading: string,
  name: string,
  description: string,
  otp: string,
): Promise<void> {
  try {
    const client = getEmailTransporter();

    await client.sendMail({
      from: env.EMAIL_FROM,
      to: email,
      subject,
      html: createOtpEmailHtml(heading, name, description, otp),
    });
  } catch (error) {
    console.error(
      'Bubilo email delivery failed:',
      error instanceof Error ? error.message : 'Unknown email error',
    );

    throw new Error('EMAIL_DELIVERY_FAILED');
  }
}

export async function sendVerificationEmail(
  email: string,
  name: string,
  otp: string,
): Promise<void> {
  await sendOtpEmail(
    email,
    'Verify your Bubilo account',
    'Welcome to Bubilo!',
    name,
    'Use this verification code to activate your account:',
    otp,
  );
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  otp: string,
): Promise<void> {
  await sendOtpEmail(
    email,
    'Your Bubilo password reset code',
    'Reset your password',
    name,
    'Use this code to reset your Bubilo password:',
    otp,
  );
}


export async function sendFamilyInvitationEmail(
  email: string,
  inviterName: string,
  invitationToken: string,
): Promise<void> {
  try {
    const client = getEmailTransporter();
    const safeName = escapeHtml(inviterName);
    const safeToken = encodeURIComponent(invitationToken);
    const inviteUrl = `bubilo://family/invite?token=${safeToken}`;

    await client.sendMail({
      from: env.EMAIL_FROM,
      to: email,
      subject: 'You are invited to join a Bubilo family',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#34483A">
          <h2>Family invitation</h2>
          <p>${safeName} invited you to join their family on Bubilo.</p>
          <p>Open Bubilo and accept the invitation using this link:</p>
          <p><a href="${inviteUrl}">Accept family invitation</a></p>
          <p>This invitation expires in 7 days and can only be used by the invited email address.</p>
          <p>If you were not expecting this invitation, you can ignore this email.</p>
          <p style="color:#879187;font-size:12px">Bubilo â€” Every little moment matters.</p>
        </div>
      `,
    });
  } catch (error) {
    console.error(
      'Bubilo family invitation email failed:',
      error instanceof Error ? error.message : 'Unknown email error',
    );
    throw new Error('EMAIL_DELIVERY_FAILED');
  }
}

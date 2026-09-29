import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

// ─── Transports (Gmail SMTP or Resend) ───────────────────────────────────────
let _resend: Resend | null = null;
let _transporter: Transporter | null = null;

function getEmailTransporter(): Transporter | null {
  if (_transporter) return _transporter;
  const gmailUser =
    process.env.GMAIL_USER ||
    (process.env.EMAIL_FROM?.includes('@gmail.com')
      ? process.env.EMAIL_FROM.match(/<([^>]+)>/)?.[1] || process.env.EMAIL_FROM
      : null);
  const gmailPass = process.env.GMAIL_APP_PASSWORD;

  if (gmailUser && gmailPass) {
    _transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass.replace(/\s+/g, ''),
      },
    });
    return _transporter;
  }
  return null;
}

function getResend(): Resend {
  if (_resend) return _resend;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    throw new Error(
      '[emailService] Neither GMAIL_APP_PASSWORD nor RESEND_API_KEY is configured.'
    );
  }
  _resend = new Resend(key);
  return _resend;
}

const FROM_ADDRESS = process.env.EMAIL_FROM || 'Klyro <klyrodev2026@gmail.com>';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// ─── Email verification OTP ───────────────────────────────────────────────────

/**
 * Sends a 6-digit OTP verification email to a newly registered user.
 * The raw code is sent by email only — never returned to the caller.
 */
export async function sendEmailVerificationCode(
  to: string,
  name: string,
  code: string
): Promise<void> {
  const transporter = getEmailTransporter();
  if (transporter) {
    const from = process.env.EMAIL_FROM || `Klyro <${process.env.GMAIL_USER}>`;
    await transporter.sendMail({
      from,
      to,
      subject: `${code} — Your Klyro verification code`,
      html: buildVerificationEmailHtml(name, code),
      text: buildVerificationEmailText(name, code),
    });
    return;
  }

  const resend = getResend();
  const from = FROM_ADDRESS.includes('@gmail.com')
    ? 'onboarding@resend.dev'
    : FROM_ADDRESS;

  const { error } = await resend.emails.send({
    from,
    to,
    subject: `${code} — Your Klyro verification code`,
    html: buildVerificationEmailHtml(name, code),
    text: buildVerificationEmailText(name, code),
  });

  if (error) {
    // Do not expose provider error details externally — log internally only.
    console.error('[emailService] Failed to send verification email:', error);
    throw new Error('Failed to send verification email. Please try again.');
  }
}

// ─── Password reset ───────────────────────────────────────────────────────────

/**
 * Sends a password reset email.
 * The reset URL is constructed server-side and sent by email only.
 * The raw token is never returned to the caller.
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  rawToken: string
): Promise<void> {
  const resetUrl = `${APP_URL}/auth/reset-password?token=${rawToken}`;
  const transporter = getEmailTransporter();
  if (transporter) {
    const from = process.env.EMAIL_FROM || `Klyro <${process.env.GMAIL_USER}>`;
    await transporter.sendMail({
      from,
      to,
      subject: 'Reset your Klyro password',
      html: buildPasswordResetEmailHtml(name, resetUrl),
      text: buildPasswordResetEmailText(name, resetUrl),
    });
    return;
  }

  const resend = getResend();
  const from = FROM_ADDRESS.includes('@gmail.com')
    ? 'onboarding@resend.dev'
    : FROM_ADDRESS;

  const { error } = await resend.emails.send({
    from,
    to,
    subject: 'Reset your Klyro password',
    html: buildPasswordResetEmailHtml(name, resetUrl),
    text: buildPasswordResetEmailText(name, resetUrl),
  });

  if (error) {
    console.error('[emailService] Failed to send password reset email:', error);
    throw new Error('Failed to send password reset email. Please try again.');
  }
}

// ─── Organization Invitation ──────────────────────────────────────────────────

export interface SendOrgInviteEmailParams {
  to: string;
  inviterName: string;
  orgName: string;
  role: string;
  inviteUrl: string;
  teamNames?: string[];
}

/**
 * Sends an organization invitation email with the secure direct acceptance link.
 */
export async function sendOrganizationInvitationEmail(
  params: SendOrgInviteEmailParams
): Promise<void> {
  const { to, inviterName, orgName, role, inviteUrl, teamNames } = params;
  const subject = `${inviterName} invited you to join ${orgName} on Klyro`;

  const transporter = getEmailTransporter();
  if (transporter) {
    const from = process.env.EMAIL_FROM || `Klyro <${process.env.GMAIL_USER}>`;
    await transporter.sendMail({
      from,
      to,
      subject,
      html: buildOrgInviteEmailHtml(inviterName, orgName, role, inviteUrl, teamNames),
      text: buildOrgInviteEmailText(inviterName, orgName, role, inviteUrl, teamNames),
    });
    return;
  }

  const resend = getResend();
  const from = FROM_ADDRESS.includes('@gmail.com')
    ? 'onboarding@resend.dev'
    : FROM_ADDRESS;

  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    html: buildOrgInviteEmailHtml(inviterName, orgName, role, inviteUrl, teamNames),
    text: buildOrgInviteEmailText(inviterName, orgName, role, inviteUrl, teamNames),
  });

  if (error) {
    console.error('[emailService] Failed to send organization invitation email:', error);
    throw new Error('Failed to send invitation email. Please check the recipient email address.');
  }
}

// ─── HTML templates ───────────────────────────────────────────────────────────

function buildOrgInviteEmailHtml(
  inviterName: string,
  orgName: string,
  role: string,
  inviteUrl: string,
  teamNames?: string[]
): string {
  const teamsBlock =
    teamNames && teamNames.length > 0
      ? `<div style="background:#0f0f11;border:1px solid #2a2a32;border-radius:10px;padding:16px 20px;margin:20px 0 28px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;font-weight:600;">Pre-assigned Teams</p>
          <p style="margin:0;color:#e2e8f0;font-size:14px;font-weight:600;">${teamNames.join(', ')}</p>
        </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invitation to join ${orgName}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f11;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0" style="background:#1a1a1f;border-radius:16px;overflow:hidden;border:1px solid #2a2a32;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#2563EB,#4f46e5);padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">Klyro</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Organization Invitation</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 8px;color:#e2e8f0;font-size:16px;font-weight:600;">You've been invited!</p>
              <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;line-height:1.6;">
                <strong style="color:#e2e8f0;">${inviterName}</strong> has invited you to join
                <strong style="color:#e2e8f0;">${orgName}</strong> on Klyro as a
                <strong style="color:#60a5fa;text-transform:capitalize;">${role}</strong>.
              </p>

              ${teamsBlock}

              <!-- CTA button -->
              <div style="text-align:center;margin:32px 0;">
                <a href="${inviteUrl}"
                   style="display:inline-block;background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#fff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;letter-spacing:0.2px;box-shadow:0 4px 14px rgba(37,99,235,0.4);">
                  Accept Invitation
                </a>
              </div>

              <p style="margin:0 0 8px;color:#64748b;font-size:12px;line-height:1.6;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 28px;word-break:break-all;">
                <a href="${inviteUrl}" style="color:#60a5fa;font-size:12px;">${inviteUrl}</a>
              </p>

              <p style="margin:0;color:#64748b;font-size:12px;line-height:1.6;">
                This invitation expires in 7 days. If you were not expecting this invitation, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid #2a2a32;">
              <p style="margin:0;color:#475569;font-size:12px;text-align:center;">
                &copy; ${new Date().getFullYear()} Klyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildOrgInviteEmailText(
  inviterName: string,
  orgName: string,
  role: string,
  inviteUrl: string,
  teamNames?: string[]
): string {
  const teamsPart =
    teamNames && teamNames.length > 0
      ? `\nPre-assigned teams: ${teamNames.join(', ')}\n`
      : '';

  return [
    `You've been invited to join ${orgName} on Klyro!`,
    '',
    `${inviterName} has invited you to join ${orgName} as a ${role}.${teamsPart}`,
    '',
    `Accept your invitation by visiting the link below (expires in 7 days):`,
    inviteUrl,
    '',
    'If you were not expecting this invitation, you can safely ignore this email.',
    '',
    '— The Klyro Team',
  ].join('\n');
}


function buildVerificationEmailHtml(name: string, code: string): string {
  const firstName = name.split(' ')[0] || name;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your Klyro account</title>
</head>
<body style="margin:0;padding:0;background:#0f0f11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f11;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0" style="background:#1a1a1f;border-radius:16px;overflow:hidden;border:1px solid #2a2a32;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">Klyro</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.75);font-size:14px;">Your workspace, secured.</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 8px;color:#e2e8f0;font-size:16px;">Hi ${firstName},</p>
              <p style="margin:0 0 32px;color:#94a3b8;font-size:14px;line-height:1.6;">
                Thanks for signing up! Enter the verification code below to activate your account.
                This code expires in <strong style="color:#e2e8f0;">10 minutes</strong>.
              </p>

              <!-- OTP code block -->
              <div style="background:#0f0f11;border:1px solid #2a2a32;border-radius:12px;padding:28px;text-align:center;margin:0 0 32px;">
                <p style="margin:0 0 8px;color:#64748b;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;">Your verification code</p>
                <p style="margin:0;color:#a78bfa;font-size:40px;font-weight:700;letter-spacing:0.25em;font-variant-numeric:tabular-nums;">${code}</p>
              </div>

              <p style="margin:0;color:#64748b;font-size:12px;line-height:1.6;">
                If you didn't create a Klyro account, you can safely ignore this email.
                Do not share this code with anyone.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid #2a2a32;">
              <p style="margin:0;color:#475569;font-size:12px;text-align:center;">
                &copy; ${new Date().getFullYear()} Klyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildVerificationEmailText(name: string, code: string): string {
  const firstName = name.split(' ')[0] || name;
  return [
    `Hi ${firstName},`,
    '',
    'Thanks for signing up for Klyro!',
    '',
    `Your verification code is: ${code}`,
    '',
    'This code expires in 10 minutes. Do not share it with anyone.',
    '',
    'If you did not create a Klyro account, you can safely ignore this email.',
    '',
    '— The Klyro Team',
  ].join('\n');
}

function buildPasswordResetEmailHtml(name: string, resetUrl: string): string {
  const firstName = name.split(' ')[0] || name;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset your Klyro password</title>
</head>
<body style="margin:0;padding:0;background:#0f0f11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f11;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0" style="background:#1a1a1f;border-radius:16px;overflow:hidden;border:1px solid #2a2a32;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">Klyro</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.75);font-size:14px;">Password reset request</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 8px;color:#e2e8f0;font-size:16px;">Hi ${firstName},</p>
              <p style="margin:0 0 32px;color:#94a3b8;font-size:14px;line-height:1.6;">
                We received a request to reset the password for your Klyro account.
                Click the button below to set a new password. This link expires in
                <strong style="color:#e2e8f0;">30 minutes</strong>.
              </p>

              <!-- CTA button -->
              <div style="text-align:center;margin:0 0 32px;">
                <a href="${resetUrl}"
                   style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600;">
                  Reset Password
                </a>
              </div>

              <p style="margin:0 0 16px;color:#64748b;font-size:12px;line-height:1.6;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 32px;word-break:break-all;">
                <a href="${resetUrl}" style="color:#a78bfa;font-size:12px;">${resetUrl}</a>
              </p>

              <p style="margin:0;color:#64748b;font-size:12px;line-height:1.6;">
                If you didn't request a password reset, please ignore this email.
                Your password will not be changed.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid #2a2a32;">
              <p style="margin:0;color:#475569;font-size:12px;text-align:center;">
                &copy; ${new Date().getFullYear()} Klyro. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildPasswordResetEmailText(name: string, resetUrl: string): string {
  const firstName = name.split(' ')[0] || name;
  return [
    `Hi ${firstName},`,
    '',
    'We received a request to reset the password for your Klyro account.',
    '',
    'Reset your password by visiting the link below (expires in 30 minutes):',
    '',
    resetUrl,
    '',
    'If you did not request a password reset, please ignore this email.',
    'Your password will not be changed.',
    '',
    '— The Klyro Team',
  ].join('\n');
}

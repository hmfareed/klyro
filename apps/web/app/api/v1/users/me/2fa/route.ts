export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import {
  getUserById,
  isMongoAvailable,
  devStore,
  generateMFASetup,
  verifyEncryptedTOTP,
  verifyPassword,
  recordAuditEvent,
} from '@klyro/core';
import { User } from '@klyro/db';

/**
 * GET /api/v1/users/me/2fa
 * Returns whether 2FA is currently enabled for the logged-in user.
 */
export async function GET() {
  const session = await getSession();
  if (!session?.sub) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await getUserById(session.sub);
  const enabled = Boolean((user as any)?.twoFactor?.enabled);

  return NextResponse.json({ enabled });
}

/**
 * POST /api/v1/users/me/2fa
 *
 * Actions:
 * - action: "setup"   → generate secret, otpauth URI, recovery codes
 * - action: "confirm" → verify code, activate 2FA with AES-256-GCM encrypted secret and hashed recovery codes
 * - action: "disable" → verify current password (reauthentication §70), deactivate 2FA
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.sub) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body?.action;
    const mongoOk = await isMongoAvailable();

    // ── Setup Action ─────────────────────────────────────────────────────────
    if (action === 'setup') {
      const setup = generateMFASetup(session.email);
      return NextResponse.json({
        success: true,
        secret: setup.secret,
        otpauthUri: setup.otpauthUri,
        recoveryCodes: setup.recoveryCodes,
        secretEncrypted: setup.secretEncrypted,
        recoveryCodeHashes: setup.recoveryCodeHashes,
      });
    }

    // ── Confirm Action ───────────────────────────────────────────────────────
    if (action === 'confirm') {
      const { code, secretEncrypted, recoveryCodeHashes } = body;
      if (!code || !secretEncrypted || !Array.isArray(recoveryCodeHashes)) {
        return NextResponse.json(
          { error: 'Missing required fields for 2FA activation.' },
          { status: 400 }
        );
      }

      const valid = verifyEncryptedTOTP(code.trim(), secretEncrypted);
      if (!valid) {
        return NextResponse.json(
          { error: 'Invalid verification code. Please check your authenticator app and try again.' },
          { status: 400 }
        );
      }

      // Persist enabled 2FA state
      if (mongoOk) {
        await User.updateOne(
          { _id: session.sub },
          {
            $set: {
              'twoFactor.enabled': true,
              'twoFactor.secretEncrypted': secretEncrypted,
              'twoFactor.recoveryCodeHashes': recoveryCodeHashes,
              'twoFactor.confirmedAt': new Date(),
            },
          }
        );
      } else {
        const u = devStore.users.get(session.sub);
        if (u) {
          u.twoFactor = {
            enabled: true,
            secretEncrypted,
            recoveryCodeHashes,
            confirmedAt: new Date(),
          };
          devStore.users.set(session.sub, u);
        }
      }

      await recordAuditEvent({
        userId: session.sub,
        event: 'MFA_ENABLED',
        actor: {
          userId: session.sub,
          email: session.email,
          ip: req.headers.get('x-forwarded-for') || undefined,
          userAgent: req.headers.get('user-agent') || undefined,
        },
        status: 'success',
      });

      return NextResponse.json({
        success: true,
        message: 'Two-Factor Authentication is now enabled on your account.',
      });
    }

    // ── Disable Action (Re-authentication required §70) ───────────────────────
    if (action === 'disable') {
      const { password } = body;
      if (!password) {
        return NextResponse.json(
          { error: 'Password re-authentication is required to disable Two-Factor Authentication.' },
          { status: 400 }
        );
      }

      // Verify current password
      let userDoc: any = null;
      if (mongoOk) {
        userDoc = await User.findById(session.sub).select('passwordHash');
      } else {
        userDoc = devStore.users.get(session.sub);
      }

      if (!userDoc || !userDoc.passwordHash) {
        return NextResponse.json({ error: 'User account not found.' }, { status: 400 });
      }

      const passwordValid = await verifyPassword(password, userDoc.passwordHash);
      if (!passwordValid) {
        await recordAuditEvent({
          userId: session.sub,
          event: 'MFA_DISABLED',
          actor: {
            userId: session.sub,
            email: session.email,
            ip: req.headers.get('x-forwarded-for') || undefined,
            userAgent: req.headers.get('user-agent') || undefined,
          },
          status: 'failure',
          metadata: { reason: 'Incorrect password re-authentication' },
        });

        return NextResponse.json(
          { error: 'Incorrect password. Two-Factor Authentication could not be disabled.' },
          { status: 403 }
        );
      }

      // Deactivate 2FA
      if (mongoOk) {
        await User.updateOne(
          { _id: session.sub },
          {
            $set: {
              'twoFactor.enabled': false,
              'twoFactor.secretEncrypted': null,
              'twoFactor.recoveryCodeHashes': [],
              'twoFactor.confirmedAt': null,
            },
          }
        );
      } else {
        const u = devStore.users.get(session.sub);
        if (u) {
          u.twoFactor = {
            enabled: false,
            secretEncrypted: null,
            recoveryCodeHashes: [],
            confirmedAt: null,
          };
          devStore.users.set(session.sub, u);
        }
      }

      await recordAuditEvent({
        userId: session.sub,
        event: 'MFA_DISABLED',
        actor: {
          userId: session.sub,
          email: session.email,
          ip: req.headers.get('x-forwarded-for') || undefined,
          userAgent: req.headers.get('user-agent') || undefined,
        },
        status: 'success',
      });

      return NextResponse.json({
        success: true,
        message: 'Two-Factor Authentication has been disabled.',
      });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to process 2FA request.' },
      { status: 500 }
    );
  }
}

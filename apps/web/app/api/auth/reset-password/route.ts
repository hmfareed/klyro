export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { PasswordResetConfirmSchema } from '@klyro/types';
import { resetPasswordWithToken } from '@klyro/core';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = PasswordResetConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reset data' },
        { status: 422 }
      );
    }

    await resetPasswordWithToken(parsed.data.token, parsed.data.newPassword);

    return NextResponse.json({
      success: true,
      message: 'Your password has been successfully reset. You can now log in with your new password.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to reset password' },
      { status: 400 }
    );
  }
}

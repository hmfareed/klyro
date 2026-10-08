export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { handleSlackSlashCommand } from '@klyro/core';
import { SlackSlashCommandPayload } from '@klyro/types';

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let payload: Partial<SlackSlashCommandPayload> = {};

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await req.formData();
      payload = {
        command: formData.get('command')?.toString(),
        text: formData.get('text')?.toString(),
        user_id: formData.get('user_id')?.toString(),
        user_name: formData.get('user_name')?.toString(),
        channel_id: formData.get('channel_id')?.toString(),
        channel_name: formData.get('channel_name')?.toString(),
        response_url: formData.get('response_url')?.toString(),
        trigger_id: formData.get('trigger_id')?.toString(),
      };
    } else {
      payload = await req.json().catch(() => ({}));
    }

    // Optional query param ?workspaceId=... or default
    const url = new URL(req.url);
    const workspaceId = url.searchParams.get('workspaceId') || 'default-workspace';

    const response = await handleSlackSlashCommand(payload as SlackSlashCommandPayload, workspaceId);
    return NextResponse.json(response);
  } catch (err: any) {
    return NextResponse.json(
      {
        response_type: 'ephemeral',
        text: `Error processing Slack command: ${err.message || 'Internal error'}`,
      },
      { status: 200 } // Slack expects 200 with error message in body
    );
  }
}

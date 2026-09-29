# 16 — Video Calls & Meetings

_Add-on. Meetings in the PDF cover "Agendas, notes, decisions, action items and task creation". Live video is added here. Phase: meetings P0, video P1._

## 1. Approach options

| Option | Effort | Notes |
|--------|--------|-------|
| **A. External link** (Google Meet / Zoom / Jitsi link stored on the meeting) | Very low | Ship in MVP; Google Calendar integration can auto-create Meet links |
| **B. Managed SFU: LiveKit Cloud** (recommended) | Medium | WebRTC SFU, React components, recording, webhooks; you pay per usage |
| **C. Self-hosted LiveKit / Jitsi** | High | Cheaper at scale, you operate TURN, scaling, recording |
| **D. Other managed:** Daily, 100ms, Agora, Twilio | Medium | Similar integration shape |

Recommended path: **A at MVP → B when meetings become a core loop** → C only if cost demands it. Keep the meeting model provider-agnostic (`provider: 'livekit' | 'external'`, `joinUrl`) so switching does not touch the rest of the app.

## 2. Architecture (LiveKit)

```mermaid
flowchart LR
  U[Browser] -->|"1. request token"| API["Next.js /api/livekit-token"]
  API -->|"2. check can(meeting.join)"| DB[(MongoDB)]
  API -->|"3. signed access token"| U
  U <-->|"4. WebRTC media"| LK[LiveKit SFU]
  LK -->|"5. webhooks: room_started, participant_joined, room_finished, egress_ended"| WH["Next.js /api/webhooks/livekit"]
  WH --> Q[(BullMQ)] --> W[Worker]
  W --> DB
  LK -->|recording egress| R2[(R2 / S3)]
  W --> AI[Transcription + AI summary]
```

## 3. Token endpoint

```ts
// apps/web/app/api/livekit-token/route.ts
import { AccessToken } from 'livekit-server-sdk';

export async function POST(req: Request) {
  const ctx = await requireUser(req);
  const { meetingId } = await req.json();
  const meeting = await Meeting.findById(meetingId);
  await assertCan(ctx, 'meeting.join', meeting);              // membership, invite, time window
  await limit('livekit.token', ctx.userId);

  const role = await meetingRole(ctx, meeting);               // host | cohost | participant | viewer
  const at = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
    identity: ctx.userId,
    name: ctx.user.name,
    ttl: '2h',
  });
  at.addGrant({
    roomJoin: true,
    room: meeting.roomName,                                    // unguessable: `m_${meeting._id}_${random}`
    canPublish: role !== 'viewer',
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: role === 'host' || role === 'cohost',
  });
  return Response.json({ token: await at.toJwt(), url: process.env.LIVEKIT_URL });
}
```

Client: `@livekit/components-react` provides `LiveKitRoom`, `VideoConference` and building blocks (`ParticipantTile`, `ControlBar`, chat). Build a custom layout so the **agenda and notes panel** sit beside the video.

## 4. Meeting lifecycle

```mermaid
stateDiagram-v2
  [*] --> Scheduled
  Scheduled --> Live: host joins or start time + early-join window
  Live --> Ended: host ends / last participant leaves + grace / max duration
  Scheduled --> Canceled
  Ended --> Processed: recording + transcript + AI notes ready
  Processed --> [*]
```

## 5. Meeting types

| Type | Behavior |
|------|----------|
| Scheduled | Agenda, invitees, calendar invite, reminder notifications (15 min, 1 min) |
| Instant ("Meet now") | Creates a live room immediately from a project/channel; posts a "call started" card in chat |
| Channel huddle | Lightweight audio-first call from a project/group channel; join/leave freely |
| Recurring | RRULE stored; each occurrence creates its own meeting doc (daily standup) |
| Public/community session (P2) | Open to followers of a public project, with participant caps and host controls |

## 6. Roles and controls

| Capability | Host | Co-host | Participant | Viewer/guest |
|-----------|:---:|:---:|:---:|:---:|
| End meeting for all | ✅ | ❌ | ❌ | ❌ |
| Mute/remove participants | ✅ | ✅ | ❌ | ❌ |
| Start/stop recording | ✅ | ✅ | ❌ | ❌ |
| Screen share | ✅ | ✅ | ✅ (setting) | ❌ |
| Camera/mic | ✅ | ✅ | ✅ | ❌ |
| Edit agenda/notes | ✅ | ✅ | ✅ (setting) | ❌ |
| Chat / raise hand / reactions | ✅ | ✅ | ✅ | ✅ |

Extra controls: waiting room (lobby) with host admit, lock meeting, mute-all, disable participant screen share, "everyone must be a project member" vs "guests allowed via link".

**Guests:** guest join links are signed, single-meeting, expiring, with display name required; they get `viewer` or `participant` per host setting and never see project data beyond the room.

## 7. In-call experience

- Pre-join screen: camera/mic preview, device selection, display name, noise suppression toggle.
- Layouts: grid, speaker, screen-share focus; picture-in-picture when navigating the app.
- Side panel tabs: **Agenda** (check off items), **Notes** (shared markdown, autosaved), **Chat** (in-room; optionally mirrored to the project channel), **Tasks** (quick-create action items with assignee and due date), **Participants**.
- **Live action items:** typing `/action Fix login bug @sara by Friday` creates an action-item draft; on end, the host converts drafts to tasks.

## 8. Recording, transcript and AI

```mermaid
sequenceDiagram
  participant H as Host
  participant K as Klyro
  participant L as LiveKit
  participant W as Worker
  participant A as AI service
  H->>K: Start recording (consent banner shown to all)
  K->>L: start egress (room composite -> R2)
  L-->>K: webhook egress_ended (file url)
  K->>W: enqueue process-meeting
  W->>W: transcribe audio (STT provider)
  W->>A: summary, decisions, action items (permission-scoped to participants)
  A-->>W: structured JSON
  W->>K: save notes + suggested tasks, notify host
  H->>K: Review and confirm -> tasks created
```

Rules:
- **Consent:** show a visible recording indicator and announce to participants; store consent events; regional laws vary, so make recording opt-in per meeting and disable it on Free plans.
- Access to recordings/transcripts = meeting participants + project maintainers (configurable). Retention per plan; auto-delete after N days.
- AI output is a **draft**; nothing becomes a task until confirmed ([05](05-ai-direction.md)).

## 9. Data model additions (on `meetings`, see [10](10-database-schema.md))

```ts
{
  provider: 'livekit' | 'external', joinUrl?: string, roomName: string,
  settings: { waitingRoom, allowGuests, participantsCanShare, recordingAllowed, maxParticipants },
  presence: [{ userId, joinedAt, leftAt }],          // from webhooks, for attendance
  recording: { status: 'none'|'recording'|'processing'|'ready'|'failed', fileId?, startedBy },
  transcript: { status, fileId?, language },
  ai: { summary, decisions: [], actionItemSuggestions: [], generatedAt }
}
```

## 10. Calendar integration

- ICS attachment in invitation emails (works everywhere); `Add to calendar` button.
- Google Calendar / Outlook (V2 in the PDF): OAuth, create/update/delete events, two-way sync of time changes via push notifications/webhooks.
- Time zones: store UTC + IANA timezone; show each participant's local time.

## 11. Limits and cost control

- Max duration and participants per plan ([14](14-rules-restrictions-rate-limiting.md)); LiveKit room `emptyTimeout` and `maxParticipants` set at room creation.
- Auto-end rooms after N minutes with no host.
- Track per-workspace minutes (from webhooks) for billing/abuse detection.
- Bandwidth: enable simulcast/adaptive streaming (default in LiveKit) and dynacast; test on 3G/4G. This matters for users on limited connections.

## 12. Fallback and failure handling

- If the SFU is down: show "Meeting service unavailable", offer the external join link fallback (`provider: 'external'`).
- If mic/camera permission is denied: allow joining as listener with chat.
- Reconnect logic is built into the client SDK; surface connection quality indicator.
- Handle host disconnect: promote a co-host or end after grace period.

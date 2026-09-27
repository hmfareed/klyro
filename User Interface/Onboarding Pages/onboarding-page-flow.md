# KLYRO — PROFILE ONBOARDING SYSTEM
## Complete UI + Functional Implementation Specification

> **IMPORTANT:** Implement this as a real functional onboarding flow, not static UI. All selections must be stored, restored, validated, and connected to the user's Klyro profile. Do not add additional onboarding fields beyond the fields explicitly defined below.

The onboarding consists of:

```text
Step 1 / 5
Identity & Handle

Step 2 / 5
Specializations

Step 3 / 5
Tech Stack

Step 4 / 5
Profile Polish

Step 5 / 5
Complete
```

The design should closely follow the supplied Klyro screenshots.

---

# 1. Overall Design Direction

The onboarding should feel like a polished enterprise developer platform.

### Visual characteristics

- Light interface
- White primary surfaces
- Very light blue/gray page background
- Klyro blue as primary interaction color
- Dark navy typography
- Thin borders
- Very subtle shadows
- Rounded cards
- Large whitespace
- Clean hierarchy
- No excessive gradients
- No purple-heavy styling
- No glassmorphism
- No unnecessary illustrations
- No excessive animations

### Primary colors

```css
--background: #f7f9fc;
--surface: #ffffff;

--primary: #2563eb;
--primary-hover: #1d4ed8;
--primary-soft: #eff6ff;

--text-primary: #0f1b33;
--text-secondary: #58708f;
--text-muted: #8da0b8;

--border: #e2e8f0;
--border-soft: #edf2f7;

--success: #10b981;
--danger: #ef4444;
```

---

# 2. Overall Page Structure

Every onboarding step should use the same shell.

```text
┌─────────────────────────────────────────────────────────────┐
│ Klyro                                      Step 3 of 5      │
│                                           ━━━━━━━░░░░       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                                                             │
│                    ONBOARDING CONTENT                       │
│                                                             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Header:

- Klyro logo left
- Step indicator right
- Progress bar beside step indicator
- fixed/sticky at top
- white background
- bottom border

---

# 3. Step Progress

The progress indicator must be dynamic.

```text
Step 1 of 5
████░░░░░░░░

Step 2 of 5
███████░░░░░

Step 3 of 5
██████████░░

Step 4 of 5
█████████████

Step 5 of 5
████████████████
```

Do not hard-code the displayed step.

Use:

```ts
currentStep
totalSteps = 5
```

Calculate:

```ts
progress = (currentStep / totalSteps) * 100
```

---

# 4. Routing

Use separate onboarding routes or a controlled onboarding route.

Recommended:

```text
/onboarding/identity
/onboarding/specializations
/onboarding/tech-stack
/onboarding/profile
/onboarding/complete
```

The onboarding controller should know:

```ts
type OnboardingStep =
  | "identity"
  | "specializations"
  | "tech-stack"
  | "profile"
  | "complete";
```

---

# 5. Onboarding State

Create one central onboarding state.

```ts
interface OnboardingData {
  identity: {
    displayName: string;
    username: string;
    email: string;
    avatarId?: string;
  };

  specializations: string[];

  techStack: string[];

  profile: {
    headline?: string;
    bio?: string;
    location?: string;
    website?: string;
  };
}
```

This state should be persisted.

---

# 6. Persistence

Do **not** rely exclusively on React state.

If the user:

```text
Step 1
↓
Step 2
↓
Step 3
↓
closes browser
```

their information must not disappear.

Persist onboarding progress server-side.

Recommended database structure:

```text
user_profiles
user_specializations
user_technologies
user_onboarding
```

Example:

```ts
interface UserOnboarding {
  userId: string;

  currentStep: number;

  identityCompleted: boolean;
  specializationsCompleted: boolean;
  techStackCompleted: boolean;
  profileCompleted: boolean;

  completed: boolean;

  updatedAt: Date;
}
```

---

# 7. Step 1 — Identity & Handle

## Purpose

Collect exactly:

- Display Name
- Unique Username
- Account Email
- Avatar

Nothing else.

---

## Layout

Use a two-column composition.

```text
┌─────────────────────────────────────────────────────────────┐
│ Identity & Handle                                      Skip │
│                                                             │
│ Welcome to Klyro! Set up your developer profile.           │
│ Choose your display name, unique handle, and avatar...     │
│                                                             │
│ ┌────────────────────────┐  ┌───────────────────────────┐ │
│ │ FORM                   │  │ LIVE PROFILE PREVIEW       │ │
│ │                        │  │                            │ │
│ │ Display Name           │  │        Avatar              │ │
│ │ [________________]     │  │                            │ │
│ │                        │  │ Mohammed Fareed            │ │
│ │ Username               │  │ @mohfareedtest1_4220      │ │
│ │ [ @____________ ✓ ]    │  │ email                     │ │
│ │ ✓ Available            │  │                            │ │
│ │                        │  │ [System Avatar]            │ │
│ │ Account Email          │  │                            │ │
│ │ [________________]     │  │                            │ │
│ │                        │  │                            │ │
│ │ Choose an Avatar       │  │                            │ │
│ │ [avatar][avatar]...    │  │                            │ │
│ │                        │  │                            │ │
│ │ [System icon] Shuffle  │  │                            │ │
│ └────────────────────────┘  └───────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

# 8. Display Name

Input:

```text
Display Name
```

Example:

```text
Mohammed Fareed
```

Rules:

- required
- trim whitespace
- minimum 2 characters
- maximum 80 characters

---

# 9. Username

Input:

```text
Unique Username
```

Display:

```text
@username
```

Rules:

```text
3–30 characters
letters
numbers
underscore
hyphen
```

Normalize:

```text
MohammedFareed
```

to something like:

```text
mohammedfareed
```

Do not allow:

```text
spaces
special characters
duplicate usernames
```

---

# 10. Username availability

Availability must be real.

When user types:

```text
@mohfareed
```

debounce the request.

For example:

```text
GET /api/users/check-username?username=mohfareed
```

Return:

```ts
{
  available: true
}
```

Show:

```text
✓ @mohfareed is available
```

If unavailable:

```text
✕ @mohfareed is already taken
```

Do not perform the check on every keystroke without debouncing.

---

# 11. Account Email

Display the authenticated user's email.

Example:

```text
mohfareedtest1@gmail.com
```

It should be read-only during onboarding.

Do not allow the onboarding form to arbitrarily change the authentication email.

---

# 12. Avatar Selection

Use the existing avatar system.

The user can:

- select an avatar
- shuffle
- use system-generated avatar

The selected avatar must be stored.

Example:

```ts
avatarId: "klyro-avatar-17"
```

Do not store the entire avatar image in the user record if it is a predefined asset.

---

# 13. Avatar system

Assets:

```text
/public/avatars/
  avatar-01.svg
  avatar-02.svg
  ...
  avatar-30.svg
```

Use IDs:

```ts
avatar-01
avatar-02
...
avatar-30
```

When selected:

```text
selectedAvatarId = "avatar-07"
```

---

# 14. Shuffle Avatar

Click:

```text
Shuffle Icon
```

should choose another avatar.

Avoid immediately selecting the same avatar.

Example:

```ts
function shuffleAvatar(currentId: string) {
  const available = avatars.filter(a => a.id !== currentId);

  return randomItem(available);
}
```

---

# 15. Live Profile Preview

The preview must update immediately.

If the user changes:

```text
Display Name
Username
Email
Avatar
```

the preview updates without saving.

Example:

```text
Avatar

Mohammed Fareed
@mohfareed
mohfareed@gmail.com

System Avatar (Auto)
```

This is a real preview, not a static image.

---

# 16. Step 1 Continue

When Continue is clicked:

```text
validate
↓
save identity
↓
mark step 1 complete
↓
navigate to step 2
```

If validation fails:

```text
stay on step
```

and display field-level errors.

---

# 17. Step 2 — Specializations

The screenshot currently uses:

```text
Specializations

What are your engineering interests?

Select the engineering domains and topics you love working on.
This customizes your feed and project suggestions.
```

Do not add additional fields.

---

# 18. Specialization cards

Use selectable cards.

Current options:

```text
Frontend Architecture
Backend Systems & APIs
AI & LLM Engineering
DevOps & Cloud CI/CD
Mobile App Development
System Design & High Scale
Open Source Software
Cybersecurity & Auth
Developer Tooling
```

Each card contains:

```text
icon

title

description

selection indicator
```

---

# 19. Specialization selection

Unselected:

```text
┌─────────────────────┐
│ [icon]              │
│                     │
│ Frontend Architecture
│ Next.js, React...   │
└─────────────────────┘
```

Selected:

```text
┌─────────────────────┐
│ [blue icon]      ✓  │
│                     │
│ Frontend Architecture
│ Next.js, React...   │
└─────────────────────┘
```

Selected card:

```text
border: primary
background: primary-soft
```

---

# 20. Selection state

```ts
selectedSpecializations: string[]
```

Example:

```ts
[
  "frontend-architecture",
  "backend-systems"
]
```

Clicking an unselected card:

```text
add
```

Clicking a selected card:

```text
remove
```

---

# 21. Specialization limits

If you want to preserve the screenshot behavior:

```text
minimum: 0
maximum: 9
```

The step is optional.

The user can select none.

Do not invent a forced minimum.

---

# 22. Specialization counter

Display:

```text
Selected: 2 areas
```

This must update dynamically.

If zero:

```text
Selected: 0 areas
```

---

# 23. Skip Specializations

Skip must:

```text
save empty/unchanged selection
↓
mark step complete
↓
go to step 3
```

Skipping must not delete existing selections if the user returns later.

---

# 24. Step 3 — Tech Stack

This page must preserve exactly the information shown in the supplied design.

Heading:

```text
Select your programming languages & frameworks
```

Description:

```text
Tag the languages you write in daily. You can click on presets
or type your own custom tools.
```

---

# 25. Custom technology input

Input:

```text
Add custom language or tool (e.g. Bun, Elixir, Kafka)...
```

Button:

```text
+ Add
```

User can enter:

```text
Bun
Elixir
Kafka
Terraform
Prisma
etc.
```

The custom technology becomes a selectable technology.

---

# 26. Preset technologies

Use the technologies shown in the current onboarding.

```text
TypeScript
JavaScript
Python
Rust
Go
C++
Java
C#
Swift
Kotlin
PHP
Ruby
SQL
React
Next.js
Node.js
Vue.js
Tailwind CSS
Docker
PostgreSQL
MongoDB
Redis
GraphQL
```

You may preserve the current list exactly.

Do not add unnecessary technologies to the onboarding screen.

---

# 27. Technology chips

Each technology is a pill/button.

Unselected:

```text
┌───────────────┐
│ TypeScript    │
└───────────────┘
```

Selected:

```text
┌───────────────┐
│ TypeScript ✓  │
└───────────────┘
```

Selected:

```css
background: #2563eb;
color: white;
border: #2563eb;
```

---

# 28. Technology icons

Use recognizable technology icons.

Store metadata:

```ts
interface Technology {
  id: string;
  name: string;
  icon: string;
  category: "language" | "framework" | "database" | "tool";
  isPreset: boolean;
}
```

Do not hard-code icon rendering inside every chip.

Create:

```tsx
<TechnologyIcon technology={technology} />
```

---

# 29. Selected technologies

Display:

```text
Selected: 3 technologies
```

Then show selected items.

Example:

```text
[ TypeScript × ]
[ React × ]
[ Next.js × ]
```

Clicking `×` removes the technology.

---

# 30. Duplicate custom technologies

If user enters:

```text
React
```

and React already exists:

```text
React is already available.
```

Do not create:

```text
React
React
```

---

# 31. Tech stack storage

Store normalized IDs.

Example:

```ts
user_technologies

userId
technologyId
source
createdAt
```

For custom technologies:

```ts
custom_technologies

id
userId
name
normalizedName
```

---

# 32. Step 4 — Profile Polish

This is the screenshot you just provided.

Keep **exactly these fields**:

```text
Headline
Short Bio
Location
Website / Portfolio / GitHub
```

Do not add:

- job title dropdown
- company
- timezone
- social media
- skills
- experience
- education
- anything else

Those can be handled elsewhere in the actual profile system later.

---

# 33. Step 4 layout

The main card should be approximately:

```text
┌────────────────────────────────────────────────────────────┐
│ Profile Polish                                        Skip │
│                                                            │
│ Tell the community a little about yourself                 │
│ All these details are optional and can be updated anytime  │
│ from your account settings.                                │
│                                                            │
│ Headline                                                    │
│ ┌────────────────────────────────────────────────────────┐ │
│ │ e.g. Senior Software Engineer @ Acme | ...             │ │
│ └────────────────────────────────────────────────────────┘ │
│                                                    0/120   │
│                                                            │
│ Short Bio                                                   │
│ ┌────────────────────────────────────────────────────────┐ │
│ │ Briefly describe what you're working on...             │ │
│ │                                                        │ │
│ └────────────────────────────────────────────────────────┘ │
│                                                    0/300   │
│                                                            │
│ Location                         Website / Portfolio / GitHub│
│ ┌──────────────────────┐        ┌────────────────────────┐ │
│ │ 📍 ...               │        │ 🌐 https://github...  │ │
│ └──────────────────────┘        └────────────────────────┘ │
│                                                            │
│ ────────────────────────────────────────────────────────── │
│                                                            │
│ [ Back ]                           Skip this step [Continue]│
└────────────────────────────────────────────────────────────┘
```

---

# 34. Headline

Input:

```text
Headline
```

Placeholder:

```text
e.g. Senior Software Engineer @ Acme | Building open systems
```

Maximum:

```text
120 characters
```

Show:

```text
0/120
```

Counter must update live.

---

# 35. Short Bio

Textarea.

Placeholder:

```text
Briefly describe what you're working on or interested in...
```

Maximum:

```text
300 characters
```

Display:

```text
0/300
```

Auto-resize only within a controlled range.

Do not allow the entire page to jump around while typing.

---

# 36. Location

Input:

```text
Location
```

Placeholder:

```text
e.g. San Francisco, CA or Remote
```

Optional.

Store as a normal profile string.

Do not require GPS/location permission.

---

# 37. Website / Portfolio / GitHub

One field only.

Label:

```text
Website / Portfolio / GitHub
```

Placeholder:

```text
https://github.com/...
```

Optional.

Validate URL format when provided.

Accept:

```text
https://github.com/user
https://myportfolio.com
https://example.com
```

Reject malformed URLs.

---

# 38. Step 4 save

When Continue:

```text
validate
↓
save profile fields
↓
mark step complete
↓
go to Step 5
```

Because every field is optional, empty values should be valid.

---

# 39. Skip behavior

Every optional step should have:

```text
Skip
```

or:

```text
Skip this step
```

Skipping should not mean:

```text
delete existing information
```

It means:

```text
continue without changing the current values
```

---

# 40. Back button

Back must preserve entered information.

Example:

```text
Step 4
↓
Back
↓
Step 3
```

Selected technologies must still be selected.

Then:

```text
Continue
↓
Step 4
```

previous profile values should still be present.

---

# 41. Step 5 — Complete

The final page should not introduce new profile fields.

It should simply confirm onboarding completion.

Example:

```text
┌─────────────────────────────────────────────┐
│                                             │
│                  ✓                          │
│                                             │
│        Your Klyro profile is ready          │
│                                             │
│   Your profile and preferences have been    │
│   successfully configured.                  │
│                                             │
│          [ Go to Klyro ]                    │
│                                             │
└─────────────────────────────────────────────┘
```

Show a summary based on actual saved information.

For example:

```text
Mohammed Fareed
@mohfareed
3 technologies
2 specializations
```

But don't create additional configuration fields.

---

# 42. Completion logic

When Step 5 is reached:

```text
user_onboarding.completed = true
```

Then:

```text
onboardingCompletedAt = now()
```

The user should be redirected to the main Klyro application.

Recommended:

```text
/dashboard
```

or your existing Klyro home route.

---

# 43. Prevent onboarding from appearing repeatedly

On every authenticated application load:

```text
fetch onboarding state
```

If:

```ts
completed === true
```

don't show onboarding.

If:

```ts
completed === false
```

redirect the user to their current incomplete step.

Example:

```text
currentStep = 3

User logs in

↓

/onboarding/tech-stack
```

---

# 44. Resume behavior

If the user closes the browser at:

```text
Step 3
```

and returns later:

```text
login
↓
check onboarding
↓
currentStep = 3
↓
open Step 3
```

All previously saved data is restored.

---

# 45. Save strategy

Do not wait until the entire onboarding is finished to save everything.

Save after each successful step.

```text
Step 1 Continue
        ↓
Database save

Step 2 Continue
        ↓
Database save

Step 3 Continue
        ↓
Database save

Step 4 Continue
        ↓
Database save

Step 5
        ↓
completed = true
```

This protects users from losing progress.

---

# 46. Save states

Buttons need proper states.

Normal:

```text
Continue →
```

Saving:

```text
Saving...
```

Success:

```text
Continue →
```

Error:

```text
Unable to save
```

Do not allow multiple simultaneous submissions.

Disable the button while saving.

---

# 47. Error handling

If database save fails:

```text
Unable to save your changes.
Please try again.
```

Keep the user's current form state.

Do not erase everything.

Next.js supports Server Actions and server-side validation for form mutations, and the current Next.js documentation recommends validating submitted form data on the server rather than relying only on client-side validation. 

---

# 48. Validation architecture

Use a schema for each step.

For example:

```ts
identitySchema
specializationSchema
techStackSchema
profileSchema
```

Example:

```ts
const identitySchema = z.object({
  displayName: z.string().min(2).max(80),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_-]+$/),
  avatarId: z.string().optional(),
});
```

Profile:

```ts
const profileSchema = z.object({
  headline: z.string().max(120).optional(),
  bio: z.string().max(300).optional(),
  location: z.string().max(120).optional(),
  website: z.string().url().optional().or(z.literal("")),
});
```

---

# 49. Backend actions

Create dedicated server actions/services.

For example:

```text
updateIdentity()
updateSpecializations()
updateTechStack()
updateProfile()
completeOnboarding()
```

Don't put the entire onboarding mutation into one giant function.

Next.js Server Actions are designed for this type of server-side form mutation and can be combined with validation and cache revalidation. 

---

# 50. Suggested API/service structure

```text
/api/onboarding
│
├── GET
│   └── current state
│
├── identity
│   └── update
│
├── specializations
│   └── update
│
├── technologies
│   └── update
│
├── profile
│   └── update
│
└── complete
    └── finalize
```

If the application already uses Server Actions, use those consistently instead of unnecessarily creating API endpoints for every form.

---

# 51. Database architecture

Recommended:

```text
users
```

Existing authentication user.

Then:

```text
user_profiles
```

```text
id
user_id
display_name
username
avatar_id
headline
bio
location
website_url
created_at
updated_at
```

---

## Specializations

```text
specializations

id
slug
name
description
icon
sort_order
```

Relationship:

```text
user_specializations

user_id
specialization_id
created_at
```

---

## Technologies

```text
technologies

id
slug
name
icon
category
is_preset
```

Relationship:

```text
user_technologies

user_id
technology_id
created_at
```

---

## Custom technologies

```text
custom_technologies

id
user_id
name
normalized_name
created_at
```

---

## Onboarding

```text
user_onboarding

user_id
current_step
identity_completed
specializations_completed
tech_stack_completed
profile_completed
completed
completed_at
updated_at
```

---

# 52. Username database constraint

This is important.

Don't rely only on:

```text
check username API
```

because two users could submit the same username simultaneously.

The database must enforce:

```text
UNIQUE(username)
```

The backend then handles the race condition gracefully.

---

# 53. Recommended component architecture

Do not create one enormous:

```text
Onboarding.tsx
```

Instead:

```text
components/onboarding/
│
├── onboarding-shell.tsx
├── onboarding-header.tsx
├── onboarding-progress.tsx
├── onboarding-navigation.tsx
│
├── identity/
│   ├── identity-step.tsx
│   ├── identity-form.tsx
│   ├── username-field.tsx
│   ├── avatar-picker.tsx
│   └── profile-preview.tsx
│
├── specializations/
│   ├── specialization-step.tsx
│   └── specialization-card.tsx
│
├── tech-stack/
│   ├── tech-stack-step.tsx
│   ├── technology-chip.tsx
│   └── technology-input.tsx
│
├── profile/
│   └── profile-polish-step.tsx
│
└── complete/
    └── onboarding-complete.tsx
```

---

# 54. Reusable components

Create reusable components for:

```text
StepBadge
StepHeader
StepProgress
InputField
TextareaField
CharacterCounter
SelectionCard
TechnologyChip
AvatarPicker
ContinueButton
BackButton
SkipButton
```

This ensures all steps feel like one product.

---

# 55. Responsive behavior

Desktop should match the screenshots.

But it must also work on:

```text
1440px
1280px
1024px
768px
390px
```

On desktop:

```text
large centered content
```

On tablet:

```text
reduced margins
```

On mobile:

```text
single column
```

For Step 1:

```text
Form
↓
Preview
```

rather than side-by-side.

---

# 56. Loading states

When onboarding data is being retrieved, don't render empty fields and then suddenly replace them.

Use:

```text
skeleton
```

for:

- header
- input fields
- avatar
- cards

---

# 57. Transition behavior

Use subtle transitions.

For page transitions:

```text
opacity
transform: translateY(4px)
```

Duration:

```text
150–200ms
```

Do not use dramatic animations.

---

# 58. Selection animation

Cards/chips should subtly animate:

```text
border
background
check icon
```

Example:

```text
150ms ease
```

No bouncing.

---

# 59. Keyboard support

Everything must work without a mouse.

Users should be able to:

```text
Tab
Shift + Tab
Enter
Space
Escape
```

Selection cards must be keyboard accessible.

Don't make a `<div>` act like a button without proper keyboard handling.

---

# 60. Accessibility

Use:

```text
label
aria-label
aria-describedby
aria-invalid
role
```

where appropriate.

Error messages should be associated with their fields.

Color cannot be the only indication of selection or errors.

Next.js's accessibility guidance specifically emphasizes semantic controls, keyboard navigation, form validation, and accessible error handling. 

---

# 61. Important UX rule

Do not make the user feel like they're filling out a government form.

Each page should have:

```text
small category badge
↓
large question
↓
short explanation
↓
focused interaction
↓
clear navigation
```

The current screenshots already follow this hierarchy.

Preserve it.

---

# 62. Do NOT add unnecessary fields

The agent must explicitly follow this rule:

### Step 1

Only:

```text
Display Name
Username
Account Email
Avatar
```

### Step 2

Only:

```text
Specializations
```

### Step 3

Only:

```text
Programming languages
Frameworks
Tools
Custom technologies
```

### Step 4

Only:

```text
Headline
Short Bio
Location
Website / Portfolio / GitHub
```

### Step 5

Only:

```text
Completion
```

Do **not** add:

```text
Company
Job title
Education
Experience
Phone
Timezone
Social networks
Skills
Interests
Salary
Resume
etc.
```

---

# 63. How this connects to the actual Klyro profile

After onboarding, the information becomes real profile data.

```text
ONBOARDING
      ↓
USER PROFILE
      ↓
┌──────────────────────────────┐
│ Mohammed Fareed              │
│ @mohfareed                   │
│ Frontend Developer           │
│                              │
│ TypeScript React Next.js     │
│                              │
│ Frontend Architecture        │
│ Backend Systems & APIs       │
│                              │
│ Bio                          │
│ Location                     │
│ Website                      │
└──────────────────────────────┘
```

This same data should appear later in:

```text
Profile
Teams
Projects
Tasks
Roadmaps
Comments
Chat
Meetings
Activity
Notifications
```

So the onboarding isn't an isolated feature.

---

# 64. Project/team avatar usage

When the user joins a project:

```text
Project
│
├── Sarah
├── Mohammed
├── Daniel
└── James
```

use the same:

```text
user_profiles.avatar_id
```

and:

```text
user_profiles.display_name
user_profiles.username
```

Do not create separate project-specific identities.

---

# 65. Profile data relationship

The overall architecture should become:

```text
                    AUTH USER
                       │
                       ↓
                USER PROFILE
                       │
       ┌───────────────┼────────────────┐
       ↓               ↓                ↓
Specializations   Technologies       Profile
       │               │                │
       └───────────────┴────────────────┘
                       │
                       ↓
                 KLYRO IDENTITY
                       │
       ┌───────────────┼─────────────────┐
       ↓               ↓                 ↓
     Teams          Projects           Tasks
       ↓               ↓                 ↓
     Members        Members           Assignees
       │               │                 │
       └───────────────┼─────────────────┘
                       ↓
                    Activity
                       ↓
                 Achievements
```

---

# 66. Exact visual rules for the agent

Tell the agent:

> **Do not redesign the onboarding from scratch. Improve the visual quality while preserving the existing information architecture and interaction model shown in the supplied screenshots.**

### Header

```text
height: ~92px
background: white
border-bottom: 1px solid #e5eaf2
```

Klyro logo:

```text
left: 40px
```

Step indicator:

```text
right: 32px–40px
```

---

# 67. Main content width

Desktop:

```text
max-width: 1110–1140px
```

Centered.

Step 4 card:

```text
width: ~1110px
```

Step 2/3 can use slightly wider content where necessary.

---

# 68. Main background

```css
background: #f7f9fc;
```

The main card:

```css
background: #ffffff;
border: 1px solid #e7edf5;
border-radius: 28px;
```

Very subtle shadow:

```css
box-shadow:
  0 10px 30px rgba(15, 27, 51, 0.04);
```

---

# 69. Typography

Use:

```text
Inter
```

Heading:

```text
36–40px
font-weight: 700/800
letter-spacing: -0.03em
```

Description:

```text
17–18px
```

Labels:

```text
15px
font-weight: 600
```

Input:

```text
16px
```

---

# 70. Inputs

Height:

```text
52–56px
```

Border:

```text
#dfe7f1
```

Radius:

```text
12–14px
```

Focus:

```text
border: #2563eb
box-shadow: 0 0 0 3px #eff6ff
```

---

# 71. Primary button

Continue:

```text
background: #2563eb
color: white
height: 48–52px
padding: 0 28px
border-radius: 12px
font-weight: 600
```

Hover:

```text
#1d4ed8
```

---

# 72. Secondary buttons

Back:

```text
white
border
dark text
```

Skip:

```text
transparent/white
border
```

Do not make every button blue.

---

# 73. Agent implementation rule

The agent should first inspect the existing project before modifying anything.

It must determine:

```text
existing authentication
existing user model
existing database
existing UI components
existing Tailwind configuration
existing shadcn components
existing routing
existing profile implementation
```

Do not duplicate existing infrastructure.

---

# 74. If existing authentication already exists

Use the currently authenticated user.

Do not create another user.

For example:

```ts
const session = await getSession();
const userId = session.user.id;
```

Then use:

```text
userId
```

for every onboarding record.

---

# 75. If profile already exists

Extend it.

Do not create:

```text
NewUserProfile
```

if Klyro already has:

```text
UserProfile
```

Instead add the missing fields.

---

# 76. No mock data in production

The agent must not use:

```ts
const fakeUser = {...}
```

for the actual onboarding.

Preset data is acceptable for:

```text
specializations
technologies
avatars
```

because these are system configuration.

But user information must come from the authenticated user.

---

# 77. No fake username availability

Don't do:

```ts
setTimeout(() => true, 500)
```

Username availability must query the real database.

---

# 78. No fake save

Don't do:

```ts
console.log("saved");
```

The data must actually persist.

---

# 79. No page reload dependency

When clicking Continue:

```text
save
navigate
```

without forcing:

```text
window.location.reload()
```

The onboarding should behave like a proper application.

---

# 80. Error recovery

If:

```text
network error
database error
validation error
username conflict
```

show a useful message and preserve input.

Example:

```text
Unable to save your profile right now.
Your information is still here. Please try again.
```

---

# 81. Final acceptance tests

The agent should not consider this complete until these work.

### Test 1

New user opens onboarding.

Expected:

```text
Step 1 of 5
```

---

### Test 2

Enter:

```text
Mohammed Fareed
@mohfareed
```

Preview updates immediately.

---

### Test 3

Enter existing username.

Expected:

```text
Username already taken
```

Continue disabled or submission blocked.

---

### Test 4

Select avatar.

Expected:

```text
preview changes
```

---

### Test 5

Refresh Step 1.

Expected:

```text
data remains
```

---

### Test 6

Complete Step 1.

Expected:

```text
Step 2 of 5
```

---

### Test 7

Select two specializations.

Expected:

```text
Selected: 2 areas
```

---

### Test 8

Return to Step 2.

Expected:

```text
previous selections remain
```

---

### Test 9

Select:

```text
TypeScript
React
Next.js
```

Expected:

```text
Selected: 3 technologies
```

---

### Test 10

Add:

```text
Bun
```

Expected:

```text
Bun
```

appears as a custom technology and persists.

---

### Test 11

Add the same custom technology twice.

Expected:

```text
no duplicate
```

---

### Test 12

Step 4:

Enter a 121-character headline.

Expected:

```text
validation error
```

---

### Test 13

Enter 300-character bio.

Expected:

```text
300/300
```

---

### Test 14

Enter invalid URL.

Expected:

```text
invalid website URL
```

---

### Test 15

Skip Step 4.

Expected:

```text
Step 5
```

No fields are lost.

---

### Test 16

Complete onboarding.

Expected:

```text
onboarding.completed = true
```

---

### Test 17

Logout and login.

Expected:

```text
Klyro dashboard
```

not onboarding.

---

### Test 18

Database inspection.

Expected:

```text
profile data
specializations
technologies
onboarding state
```

all correctly associated with the authenticated user.

---

# 82. Final implementation architecture

The final feature should look approximately like:

```text
app/
│
├── onboarding/
│   ├── identity/
│   │   └── page.tsx
│   │
│   ├── specializations/
│   │   └── page.tsx
│   │
│   ├── tech-stack/
│   │   └── page.tsx
│   │
│   ├── profile/
│   │   └── page.tsx
│   │
│   └── complete/
│       └── page.tsx
│
components/
│
├── onboarding/
│   ├── shell/
│   ├── identity/
│   ├── specializations/
│   ├── tech-stack/
│   ├── profile/
│   └── complete/
│
lib/
│
├── onboarding/
│   ├── actions.ts
│   ├── validation.ts
│   ├── queries.ts
│   └── types.ts
│
├── profile/
│
├── users/
│
└── database/
```

This fits naturally with the Next.js App Router architecture, where the application can keep route-specific UI and server-side data logic organized while using Server Actions for mutations. 

---

# 83. The instruction I would put at the very top of the agent prompt

Give your agent this **before everything else**:

> **You are implementing Klyro's real production onboarding system. Do not treat the supplied screenshots as static mockups. Reproduce their visual hierarchy, spacing, typography, colors, card treatment, controls, progress indicator, and interaction patterns while making every interaction functional and persistent. Do not add fields or features that are not specified in this document. First inspect the existing Klyro codebase and reuse its authentication, database, UI components, design tokens, and routing where available. Do not replace working infrastructure unnecessarily.**
>
> **The five onboarding steps are Identity & Handle, Specializations, Tech Stack, Profile Polish, and Complete. Every user-entered value must belong to the authenticated Klyro user, be validated on the server, persist to the database, survive refresh/navigation, and be restored when the user returns. Continue, Back, Skip, avatar selection, username availability, specialization selection, technology selection, custom technology creation, character counters, validation, loading states, errors, and completion must all work for real.**
>
> **Do not use fake saves, fake username availability, fake user data, hardcoded completion state, or mock profile information in production.**
>
> **Do not add additional onboarding fields. The exact fields are defined in the specification below.**
>
> **After implementation, run the complete acceptance test list and fix every failure before considering the onboarding complete.**

That gives your agent both the **visual target** and, more importantly, the **actual system behavior** behind those screens.
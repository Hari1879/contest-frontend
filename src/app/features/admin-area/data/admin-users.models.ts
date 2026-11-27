/** GET /admin/admins */
export interface AdminAccount {
  id: string;
  email: string;
  role: 'admin' | 'approver';
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  disabledAt: string | null;
  invitedBy: string | null;
}

export interface AdminInvite {
  id: string;
  email: string;
  role: 'admin' | 'approver';
  status: 'pending' | 'completed' | 'revoked' | 'expired' | 'locked';
  createdAt: string;
  expiresAt: string;
  lastSentAt: string | null;
  completedAt: string | null;
  invitedBy: string;
}

export interface AdminEvent {
  id: number | string;
  action: string;
  entityId: string | null;
  after: { email?: string; role?: string; from?: string; to?: string; wrongCodes?: number } | null;
  ip: string | null;
  createdAt: string;
  actor: string | null;
}

export interface AdminsOverview {
  admins: AdminAccount[];
  invites: AdminInvite[];
  events: AdminEvent[];
}

export interface InviteResult {
  id: string;
  email: string;
  expiresAt: string;
  emailSent: boolean;
}

/** POST /admin/setup/open — the only response that ever carries a TOTP secret (shown once). */
export interface SetupInfo {
  email: string;
  role: 'admin' | 'approver';
  expiresAt: string;
  manualKey: string;
  qrPng: string;
  passwordRules: { minLength: number; maxLength: number };
}

export const ADMIN_EVENT_LABELS: Record<string, string> = {
  admin_invited: 'Invited',
  admin_invite_email_sent: 'Invite email sent',
  admin_invite_email_failed: 'Invite email FAILED',
  admin_invite_resent: 'Invite resent (new link)',
  admin_invite_revoked: 'Invite revoked',
  admin_invite_expired: 'Invite expired',
  admin_invite_locked: 'Invite locked (too many wrong codes)',
  admin_setup_opened: 'Setup page opened',
  admin_setup_wrong_code: 'Wrong code on setup page',
  admin_activated: 'Account activated',
  admin_disabled: 'Admin disabled',
  admin_role_changed: 'Role changed',
};

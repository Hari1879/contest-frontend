import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AdminApiService } from '../data/admin-api.service';
import { AdminSessionService } from '../data/admin-session.service';
import { ADMIN_EVENT_LABELS, AdminAccount, AdminEvent, AdminInvite, AdminsOverview } from '../data/admin-users.models';
import { ToastService } from '../data/toast.service';

/** Admin users: invite (as approver), roles, disable, invites (revoke / resend) and recent activity. Admin role only. */
@Component({
  selector: 'app-admins',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>Admins</h1>

    @if (forbidden()) {
      <div class="card a-empty">Only admins can manage admin accounts. Go to the <a routerLink="/admin/reward-plan">Reward plan</a>.</div>
    } @else {
      <section class="card m-stepup" aria-labelledby="su-h">
        <div>
          <h2 id="su-h">Confirm with your authenticator</h2>
          <p class="small muted">Every change on this page needs the current 6-digit code from <strong>your</strong> authenticator app.</p>
        </div>
        <label class="a-field m-code">Your code
          <input class="a-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"
                 [ngModel]="code()" (ngModelChange)="code.set($event)" [attr.aria-invalid]="codeError() ? 'true' : null" />
        </label>
      </section>

      <section class="card stack" aria-labelledby="inv-h">
        <h2 id="inv-h">Invite a new admin</h2>
        <p class="small muted">They get a one-time setup link by email (valid 48 hours), set a password and scan a QR code.
          New people join as <strong>Approver</strong>; make them Admin below once they are active.</p>
        <form class="a-row" (ngSubmit)="invite()">
          <label class="a-field m-email">Email
            <input class="a-input" type="email" name="email" autocomplete="off" maxlength="254" [(ngModel)]="email" required />
          </label>
          <button type="submit" class="a-btn a-btn-primary" [disabled]="busy()">Send invite</button>
        </form>
      </section>

      @if (message(); as m) {
        <p class="alert" [class.alert-error]="m.error" [class.alert-info]="!m.error" role="status">{{ m.text }}</p>
      }

      @if (data(); as d) {
        <section class="card a-scroll" aria-labelledby="adm-h">
          <h2 id="adm-h">Admins ({{ activeCount() }} active)</h2>
          <table class="a-table">
            <thead><tr>
              <th scope="col" class="l">Email</th><th scope="col" class="l">Role</th><th scope="col" class="l">Status</th>
              <th scope="col" class="l">Invited by</th><th scope="col" class="l">Created</th><th scope="col" class="l">Last sign-in</th>
              <th scope="col"><span class="visually-hidden">Actions</span></th>
            </tr></thead>
            <tbody>
              @for (a of d.admins; track a.id) {
                <tr>
                  <th scope="row" class="l">{{ a.email }} @if (a.email === me()) { <small class="muted">(you)</small> }</th>
                  <td class="l">
                    @if (a.active) {
                      <select class="a-input m-role" [attr.aria-label]="'Role of ' + a.email" [ngModel]="a.role" (ngModelChange)="setRole(a, $event)" [disabled]="busy()">
                        <option value="admin">Admin</option>
                        <option value="approver">Approver</option>
                      </select>
                    } @else { {{ a.role === 'admin' ? 'Admin' : 'Approver' }} }
                  </td>
                  <td class="l"><span class="a-badge" [class.a-badge-published]="a.active" [class.m-off]="!a.active">{{ a.active ? 'Active' : 'Disabled' }}</span></td>
                  <td class="l">{{ a.invitedBy ?? '—' }}</td>
                  <td class="l">{{ when(a.createdAt) }}</td>
                  <td class="l">{{ a.lastLoginAt ? when(a.lastLoginAt) : '—' }}</td>
                  <td>
                    @if (a.active) {
                      <button type="button" class="a-btn m-danger" (click)="disable(a)" [disabled]="busy()">Disable</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        <section class="card a-scroll" aria-labelledby="invs-h">
          <h2 id="invs-h">Invites</h2>
          @if (!d.invites.length) {
            <p class="a-empty">No invites yet.</p>
          } @else {
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">Email</th><th scope="col" class="l">Status</th><th scope="col" class="l">Invited by</th>
                <th scope="col" class="l">Last sent</th><th scope="col" class="l">Expires</th>
                <th scope="col"><span class="visually-hidden">Actions</span></th>
              </tr></thead>
              <tbody>
                @for (i of d.invites; track i.id) {
                  <tr>
                    <th scope="row" class="l">{{ i.email }}</th>
                    <td class="l"><span class="a-badge" [class]="'a-badge m-st-' + i.status">{{ statusLabel(i.status) }}</span></td>
                    <td class="l">{{ i.invitedBy }}</td>
                    <td class="l">{{ when(i.lastSentAt ?? i.createdAt) }}</td>
                    <td class="l">{{ i.status === 'completed' ? '—' : when(i.expiresAt) }}</td>
                    <td class="m-actions">
                      @if (i.status === 'pending' || i.status === 'expired' || i.status === 'locked') {
                        <button type="button" class="a-btn" (click)="resend(i)" [disabled]="busy()">Resend</button>
                      }
                      @if (i.status === 'pending' || i.status === 'locked') {
                        <button type="button" class="a-btn m-danger" (click)="revoke(i)" [disabled]="busy()">Revoke</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>

        <section class="card a-scroll" aria-labelledby="ev-h">
          <h2 id="ev-h">Recent activity</h2>
          @if (!d.events.length) {
            <p class="a-empty">Nothing yet.</p>
          } @else {
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">When</th><th scope="col" class="l">Event</th><th scope="col" class="l">By</th>
                <th scope="col" class="l">Account</th><th scope="col" class="l">IP</th>
              </tr></thead>
              <tbody>
                @for (e of d.events; track e.id) {
                  <tr>
                    <td class="l">{{ when(e.createdAt) }}</td>
                    <td class="l">{{ eventLabel(e) }}</td>
                    <td class="l">{{ e.actor ?? (e.action.startsWith('admin_setup') || e.action === 'admin_activated' || e.action === 'admin_invite_locked' ? 'invitee' : 'system') }}</td>
                    <td class="l">{{ e.after?.email ?? '—' }}</td>
                    <td class="l mono">{{ e.ip ?? '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      } @else if (!forbidden()) {
        <div class="card stack" aria-busy="true">@for (i of [1, 2, 3]; track i) { <div class="a-skel"></div> }</div>
      }
    }
  `,
  styles: `
    .m-stepup { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px; border-left: 4px solid var(--c-gold); }
    .m-stepup h2 { margin-bottom: 4px; }
    .m-stepup p { margin: 0; }
    .m-code { width: 160px; }
    .m-code input { font-size: 20px; letter-spacing: 4px; text-align: center; }
    .m-email { flex: 1; min-width: 260px; max-width: 420px; }
    .m-role { width: 140px; min-width: 140px; }
    .m-danger { border-color: #f0c4c1; color: var(--c-error); }
    .m-off, .m-st-revoked, .m-st-expired { background: #eef1f4; color: #52606d; }
    .m-st-pending { background: #fff1c2; color: #7a5a00; }
    .m-st-completed { background: var(--c-success-bg); color: var(--c-success); }
    .m-st-locked { background: var(--c-error-bg); color: var(--c-error); }
    .m-actions { display: flex; gap: 8px; justify-content: flex-end; }
  `,
})
export class AdminsComponent {
  private readonly api = inject(AdminApiService);
  private readonly session = inject(AdminSessionService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly data = signal<AdminsOverview | null>(null);
  protected readonly code = signal('');
  protected readonly codeError = signal(false);
  protected readonly busy = signal(false);
  protected readonly forbidden = signal(false);
  protected readonly message = signal<{ text: string; error: boolean } | null>(null);
  protected email = '';
  protected readonly me = computed(() => this.session.user()?.email ?? '');
  protected readonly activeCount = computed(() => (this.data()?.admins ?? []).filter((a) => a.active).length);

  constructor() {
    this.load();
  }

  protected invite(): void {
    const email = this.email.trim();
    if (!email) return this.fail('Enter the email address to invite.');
    this.run(() => this.api.inviteAdmin(email, this.code()), (r) => {
      this.email = '';
      return r.emailSent
        ? `Invite sent to ${r.email}. The link is valid for 48 hours.`
        : `Invite created for ${r.email}, but the email could not be sent. Use "Resend" in the Invites list.`;
    });
  }

  protected resend(i: AdminInvite): void {
    if (!confirm(`Send a new setup link to ${i.email}? The old link stops working.`)) return;
    this.run(() => this.api.resendInvite(i.id, this.code()), (r) =>
      r.emailSent ? `New link sent to ${i.email}.` : `New link created for ${i.email}, but the email could not be sent.`);
  }

  protected revoke(i: AdminInvite): void {
    if (!confirm(`Revoke the invite for ${i.email}? Their link stops working.`)) return;
    this.run(() => this.api.revokeInvite(i.id, this.code()), () => `Invite for ${i.email} revoked.`);
  }

  protected disable(a: AdminAccount): void {
    const self = a.email === this.me();
    if (!confirm(self ? 'Disable YOUR OWN account? You will be signed out.' : `Disable ${a.email}? They are signed out immediately.`)) return;
    this.run(() => this.api.disableAdmin(a.id, this.code()), () => `${a.email} disabled.`);
  }

  protected setRole(a: AdminAccount, role: 'admin' | 'approver'): void {
    if (role === a.role) return;
    const restore = () => this.data.update((d) => d && { ...d }); // re-render the select with the stored role
    if (!confirm(`Change ${a.email} to ${role === 'admin' ? 'Admin' : 'Approver'}?`)) return restore();
    this.run(() => this.api.setAdminRole(a.id, role, this.code()), () => `${a.email} is now ${role === 'admin' ? 'an Admin' : 'an Approver'}.`, restore);
  }

  protected when(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(d);
  }

  protected statusLabel(s: AdminInvite['status']): string {
    return { pending: 'Pending', completed: 'Activated', revoked: 'Revoked', expired: 'Expired', locked: 'Locked' }[s];
  }

  protected eventLabel(e: AdminEvent): string {
    const base = ADMIN_EVENT_LABELS[e.action] ?? e.action.replace(/_/g, ' ');
    if (e.action === 'admin_role_changed' && e.after?.to) return `${base}: ${e.after.from} → ${e.after.to}`;
    return base;
  }

  /** Builds the request only after the step-up code is present. */
  private run<T>(call: () => Observable<T>, ok: (r: T) => string, onError?: () => void): void {
    if (!/^\d{6}$/.test(this.code())) {
      this.codeError.set(true);
      onError?.();
      return this.fail('Enter the current 6-digit code from your authenticator app at the top of the page first.');
    }
    this.busy.set(true);
    this.message.set(null);
    call().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.codeError.set(false);
        this.code.set(''); // a fresh code for the next change
        const text = ok(r);
        this.message.set({ text, error: false });
        this.toast.success(text);
        this.load();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const status = e instanceof HttpErrorResponse ? e.status : 0;
        this.codeError.set(status === 422 || status === 429);
        onError?.();
        this.fail(errorText(e));
      },
    });
  }

  private fail(text: string): void {
    this.message.set({ text, error: true });
  }

  private load(): void {
    this.api.getAdmins().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (d) => this.data.set(d),
      error: (e: unknown) => {
        if (e instanceof HttpErrorResponse && e.status === 403) this.forbidden.set(true);
        else this.fail('Could not load admin accounts.');
      },
    });
  }
}

function errorText(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const m = (e.error as { message?: string | string[] } | null)?.message;
    if (Array.isArray(m)) return m.join(' ');
    if (m) return m;
    if (e.status === 429) return 'Too many attempts. Try again later.';
  }
  return 'Something went wrong. Try again.';
}

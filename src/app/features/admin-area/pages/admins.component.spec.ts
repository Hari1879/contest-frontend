import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../data/admin-api.service';
import { AdminSessionService } from '../data/admin-session.service';
import { AdminsOverview } from '../data/admin-users.models';
import { ToastService } from '../data/toast.service';
import { AdminsComponent } from './admins.component';

const overview: AdminsOverview = {
  admins: [
    { id: 'a1', email: 'me@example.com', role: 'admin', active: true, createdAt: '2026-11-01T05:00:00Z', lastLoginAt: '2026-11-28T05:00:00Z', disabledAt: null, invitedBy: null },
    { id: 'a2', email: 'new@example.com', role: 'approver', active: true, createdAt: '2026-11-27T05:00:00Z', lastLoginAt: null, disabledAt: null, invitedBy: 'me@example.com' },
  ],
  invites: [{ id: 'i1', email: 'pending@example.com', role: 'approver', status: 'pending', createdAt: '2026-11-28T05:00:00Z', expiresAt: '2026-11-30T05:00:00Z', lastSentAt: null, completedAt: null, invitedBy: 'me@example.com' }],
  events: [{ id: 1, action: 'admin_invited', entityId: 'i1', after: { email: 'pending@example.com' }, ip: '10.0.0.1', createdAt: '2026-11-28T05:00:00Z', actor: 'me@example.com' }],
};

describe('AdminsComponent', () => {
  let fixture: ComponentFixture<AdminsComponent>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const el = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
  const btn = (label: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
  const type = (sel: string, value: string) => {
    const input = el().querySelector(sel) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  beforeEach(async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api = {
      getAdmins: vi.fn(() => of(overview)),
      inviteAdmin: vi.fn(() => of({ id: 'i2', email: 'x@example.com', expiresAt: '', emailSent: true })),
      revokeInvite: vi.fn(() => of({})), resendInvite: vi.fn(() => of({ emailSent: true })),
      disableAdmin: vi.fn(() => of({})), setAdminRole: vi.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      imports: [AdminsComponent],
      providers: [provideRouter([]), { provide: AdminApiService, useValue: api },
        { provide: AdminSessionService, useValue: { user: () => ({ id: 'a1', email: 'me@example.com', role: 'admin' }) } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } }],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => vi.restoreAllMocks());

  it('lists admins (with you), invites and recent activity', () => {
    const t = el().textContent ?? '';
    for (const s of ['Admins (2 active)', 'me@example.com', '(you)', 'new@example.com', 'pending@example.com', 'Pending', 'Invited', '10.0.0.1']) expect(t).toContain(s);
  });

  it('requires your authenticator code before any change, then sends it with the invite', async () => {
    type('input[type=email]', 'x@example.com');
    btn('Send invite').click();
    expect(api['inviteAdmin']).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Enter the current 6-digit code');
    type('input[inputmode=numeric]', '123456');
    btn('Send invite').click();
    expect(api['inviteAdmin']).toHaveBeenCalledWith('x@example.com', '123456');
    expect(el().textContent).toContain('Invite sent to x@example.com');
  });

  it('revoke / resend / disable carry the code; a wrong code shows the server message', async () => {
    type('input[inputmode=numeric]', '111111');
    btn('Revoke').click();
    expect(api['revokeInvite']).toHaveBeenCalledWith('i1', '111111');
    type('input[inputmode=numeric]', '222222');
    btn('Resend').click();
    expect(api['resendInvite']).toHaveBeenCalledWith('i1', '222222');
    api['disableAdmin'].mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: { message: 'Wrong authenticator code.' } })));
    type('input[inputmode=numeric]', '333333');
    [...el().querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Disable')[1].click();
    expect(api['disableAdmin']).toHaveBeenCalledWith('a2', '333333');
    expect(el().textContent).toContain('Wrong authenticator code.');
  });

  it('shows a clear message to approvers (403)', async () => {
    api['getAdmins'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    fixture = TestBed.createComponent(AdminsComponent);
    expect(el().textContent).toContain('Only admins can manage admin accounts');
  });
});

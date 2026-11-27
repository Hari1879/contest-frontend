import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../data/admin-api.service';
import { AdminSetupComponent } from './setup.component';

const TOKEN = 'A'.repeat(43);
const info = { email: 'new@example.com', role: 'approver' as const, expiresAt: '2026-11-30T05:00:00Z', manualKey: 'ABCD EFGH IJKL',
  qrPng: 'data:image/png;base64,iVBORw0KGgo=', passwordRules: { minLength: 12, maxLength: 72 } };

describe('AdminSetupComponent', () => {
  let fixture: ComponentFixture<AdminSetupComponent>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const el = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
  const type = (sel: string, value: string) => {
    const input = el().querySelector(sel) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const create = async (hash: string) => {
    history.replaceState(null, '', `/admin/setup${hash}`);
    fixture = TestBed.createComponent(AdminSetupComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    api = { openSetup: vi.fn(() => of(info)), completeSetup: vi.fn(() => of({ email: 'new@example.com', role: 'approver', loginPath: '/admin/login' })) };
    await TestBed.configureTestingModule({
      imports: [AdminSetupComponent],
      providers: [provideRouter([]), { provide: AdminApiService, useValue: api }],
    }).compileComponents();
  });
  afterEach(() => history.replaceState(null, '', '/'));

  it('reads the token from the URL fragment, shows QR + manual key once, sets noindex + no-referrer', async () => {
    await create(`#${TOKEN}`);
    expect(api['openSetup']).toHaveBeenCalledWith(TOKEN);
    const t = el().textContent ?? '';
    expect(t).toContain('new@example.com');
    expect(t).toContain('ABCD EFGH IJKL');
    expect((el().querySelector('img.s-qr') as HTMLImageElement).src).toContain('data:image/png;base64');
    const meta = TestBed.inject(Meta);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(meta.getTag('name="referrer"')?.content).toBe('no-referrer');
  });

  it('a missing or bad token never calls the API and shows the generic message', async () => {
    await create('#short');
    expect(api['openSetup']).not.toHaveBeenCalled();
    expect(el().textContent).toContain('This setup link is invalid or has expired');
  });

  it('validates the password, then activates and forgets the key', async () => {
    await create(`#${TOKEN}`);
    type('#s-pw', 'short');
    type('#s-pw2', 'short');
    type('#s-code', '123456');
    (el().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(api['completeSetup']).not.toHaveBeenCalled();
    expect(el().textContent).toContain('12 to 72 characters');
    type('#s-pw', 'a-strong-password-1');
    type('#s-pw2', 'a-strong-password-1');
    (el().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(api['completeSetup']).toHaveBeenCalledWith(TOKEN, '123456', 'a-strong-password-1');
    const t = el().textContent ?? '';
    expect(t).toContain('is active');
    expect(t).not.toContain('ABCD EFGH IJKL');
  });

  it('a wrong code keeps the form with the server message', async () => {
    api['completeSetup'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 422, error: { message: 'That code is not correct. 4 tries left.' } })));
    await create(`#${TOKEN}`);
    type('#s-pw', 'a-strong-password-1');
    type('#s-pw2', 'a-strong-password-1');
    type('#s-code', '000000');
    (el().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(el().textContent).toContain('4 tries left');
    expect(el().querySelector('img.s-qr')).not.toBeNull();
  });
});

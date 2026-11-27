import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../data/admin-api.service';
import { SetupInfo } from '../data/admin-users.models';

const GENERIC = 'This setup link is invalid or has expired. Ask an admin for a new invite.';

/**
 * Public page behind the emailed invite link: /admin/setup#<token>. The token sits in the URL fragment, which browsers
 * never send to a server (so it is not in access logs or Referer headers). Each load gets a NEW authenticator secret
 * and QR code, shown only here; the account becomes active only after the first correct code.
 */
@Component({
  selector: 'app-admin-setup',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="card stack s-card">
      <h1>Set up your admin account</h1>

      @switch (state()) {
        @case ('loading') { <p class="muted">Checking your link…</p> }

        @case ('invalid') {
          <p class="alert alert-error" role="alert">{{ error() }}</p>
          <a routerLink="/admin/login">Go to admin sign in</a>
        }

        @case ('done') {
          <p class="alert alert-info" role="status">Your account <strong>{{ doneEmail() }}</strong> is active.
            Sign in with your email, the password you chose and the code from your authenticator app.</p>
          <a class="btn btn-primary" routerLink="/admin/login">Go to sign in</a>
        }

        @case ('ready') {
          @if (info(); as i) {
            <p>You were invited as <strong>{{ i.role === 'admin' ? 'Admin' : 'Approver' }}</strong> for <strong>{{ i.email }}</strong>.
              This link works until {{ when(i.expiresAt) }}.</p>

            <ol class="s-steps">
              <li>
                <strong>Scan this QR code</strong> with an authenticator app (Google Authenticator, Microsoft Authenticator…).
                <img class="s-qr" [src]="i.qrPng" width="240" height="240" alt="Authenticator QR code" />
                <span class="small muted">Can't scan? Enter this key manually:</span>
                <code class="s-key">{{ i.manualKey }}</code>
                <span class="small muted">The code and key are shown only on this page. Reloading the page creates a new one (scan again).</span>
              </li>
              <li>
                <strong>Choose a password</strong> ({{ i.passwordRules.minLength }}–{{ i.passwordRules.maxLength }} characters).
              </li>
              <li><strong>Enter the 6-digit code</strong> your app now shows.</li>
            </ol>

            <form class="stack" (ngSubmit)="submit()" novalidate>
              <label for="s-pw">Password</label>
              <input id="s-pw" name="pw" type="password" autocomplete="new-password" [minlength]="i.passwordRules.minLength"
                     [maxlength]="i.passwordRules.maxLength" [(ngModel)]="password" required />
              <label for="s-pw2">Repeat password</label>
              <input id="s-pw2" name="pw2" type="password" autocomplete="new-password" [maxlength]="i.passwordRules.maxLength" [(ngModel)]="password2" required />
              <label for="s-code">6-digit code from your app</label>
              <input id="s-code" name="code" class="s-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code" required />
              @if (error()) { <p class="alert alert-error" role="alert">{{ error() }}</p> }
              <button class="btn btn-primary" type="submit" [disabled]="busy()">Activate my account</button>
            </form>
          }
        }
      }
    </div>
  `,
  styles: `
    .s-card { max-width: 560px; margin: 24px auto; }
    label { display: block; margin-bottom: -8px; font-weight: 600; }
    input { display: block; width: 100%; min-height: 44px; padding: 0 12px; border: 1.5px solid var(--c-border); border-radius: 8px; background: #fff; font: inherit; }
    input:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 1px; border-color: var(--c-primary); }
    .s-code { font-size: 22px; letter-spacing: 6px; text-align: center; max-width: 220px; }
    .s-steps { margin: 0; padding-left: 20px; display: grid; gap: 14px; }
    .s-steps li { display: grid; gap: 6px; }
    .s-qr { display: block; margin: 6px 0; border: 1px solid var(--c-border); border-radius: 8px; background: #fff; }
    .s-key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16px; letter-spacing: 1px; background: #f3f6f6;
             padding: 6px 10px; border-radius: 6px; word-break: break-all; user-select: all; }
    button { width: 100%; }
  `,
})
export class AdminSetupComponent implements OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tags = [
    this.meta.addTag({ name: 'robots', content: 'noindex, nofollow' }),
    this.meta.addTag({ name: 'referrer', content: 'no-referrer' }),
  ];
  private readonly token = (typeof location !== 'undefined' ? location.hash : '').replace(/^#/, '');

  protected readonly state = signal<'loading' | 'invalid' | 'ready' | 'done'>('loading');
  protected readonly info = signal<SetupInfo | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly doneEmail = signal('');
  protected password = '';
  protected password2 = '';
  protected code = '';

  constructor() {
    if (!/^[A-Za-z0-9_-]{43}$/.test(this.token)) {
      this.error.set(GENERIC);
      this.state.set('invalid');
      return;
    }
    this.api.openSetup(this.token).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (i) => {
        this.info.set(i);
        this.state.set('ready');
      },
      error: (e: unknown) => {
        this.error.set(message(e) ?? GENERIC);
        this.state.set('invalid');
      },
    });
  }

  ngOnDestroy(): void {
    for (const t of this.tags) t?.remove();
  }

  protected submit(): void {
    const rules = this.info()?.passwordRules ?? { minLength: 12, maxLength: 72 };
    if (this.password.length < rules.minLength || this.password.length > rules.maxLength) {
      return this.error.set(`The password must be ${rules.minLength} to ${rules.maxLength} characters.`);
    }
    if (this.password !== this.password2) return this.error.set('The two passwords do not match.');
    if (!/^\d{6}$/.test(this.code.trim())) return this.error.set('Enter the 6-digit code from your authenticator app.');
    this.busy.set(true);
    this.error.set('');
    this.api.completeSetup(this.token, this.code.trim(), this.password).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.password = this.password2 = this.code = '';
        this.info.set(null); // forget the key and QR
        this.doneEmail.set(r.email);
        this.state.set('done');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.code = '';
        const status = e instanceof HttpErrorResponse ? e.status : 0;
        if (status === 410) {
          this.info.set(null);
          this.state.set('invalid');
        }
        this.error.set(message(e) ?? 'Something went wrong. Try again.');
      },
    });
  }

  protected when(iso: string): string {
    return `${new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(new Date(iso))} IST`;
  }
}

function message(e: unknown): string | null {
  if (!(e instanceof HttpErrorResponse)) return null;
  const m = (e.error as { message?: string | string[] } | null)?.message;
  if (e.status === 429) return 'Too many attempts. Wait a few minutes and try again.';
  return Array.isArray(m) ? m.join(' ') : (m ?? null);
}

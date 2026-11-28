import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { statusGuard } from '../../core/guards/flow.guards';
import { EntryOutcome } from '../../core/models/contest.models';
import { EntryState, EntryStateService } from '../../core/services/entry-state.service';
import { QuizComponent } from './quiz.component';

const quiz = {
  token: 't'.repeat(43), model: 'Y11' as const, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  firstName: 'Priya', maskedImei: '*********** 1234', storeName: 'Sri Mobiles Velachery',
  questions: [
    { id: 'y11-battery', text: 'What is the typical battery capacity of the vivo Y11 5G?',
      options: [{ key: 'A', label: '4000 mAh' }, { key: 'B', label: '5000 mAh' }, { key: 'C', label: '6500 mAh' }, { key: 'D', label: '4500 mAh' }] },
    { id: 'y11-refresh', text: 'What is the maximum display refresh rate of the vivo Y11 5G?',
      options: [{ key: 'A', label: '60 Hz' }, { key: 'B', label: '120 Hz' }, { key: 'C', label: '90 Hz' }, { key: 'D', label: '50 Hz' }] },
  ],
};

describe('QuizComponent', () => {
  let fixture: ComponentFixture<QuizComponent>;
  let state: BehaviorSubject<EntryState>;
  let submitQuiz: ReturnType<typeof vi.fn>;
  let router: Router;
  const el = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
  const pick = (name: string, value: string) => {
    const input = el().querySelector(`input[name="${name}"][value="${value}"]`) as HTMLInputElement;
    input.checked = true;
    input.dispatchEvent(new Event('change'));
  };
  const submitBtn = () => el().querySelector('button[type=submit]') as HTMLButtonElement;
  const typeTagline = (text: string) => {
    const t = el().querySelector('#tagline') as HTMLTextAreaElement;
    t.value = text;
    t.dispatchEvent(new Event('input'));
  };

  const setup = async (withQuiz = true, outcome: EntryOutcome = { kind: 'not_won' }) => {
    state = new BehaviorSubject<EntryState>({ submitting: false, lastOutcome: null, completed: null, storeId: null, quiz: withQuiz ? quiz : null });
    submitQuiz = vi.fn(() => of(outcome));
    await TestBed.configureTestingModule({
      imports: [QuizComponent],
      providers: [provideRouter([]), { provide: EntryStateService, useValue: { state, get snapshot() { return state.value; }, submitQuiz } }],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(QuizComponent);
    fixture.detectChanges();
  };
  afterEach(() => TestBed.resetTestingModule());

  it('shows the model’s questions and options; submit only when every question is answered', async () => {
    await setup();
    const t = el().textContent ?? '';
    for (const s of ['Answer 2 questions about your vivo Y11 5G', 'battery capacity', '6500 mAh', 'refresh rate', '120 Hz', 'one attempt', 'Answer every question correctly']) {
      expect(t).toContain(s);
    }
    expect(submitBtn().disabled).toBe(true);
    pick('y11-battery', 'C');
    expect(submitBtn().disabled).toBe(true);
    pick('y11-refresh', 'B');
    expect(submitBtn().disabled).toBe(true); // the tagline is still empty
    expect(el().textContent).toContain('I love vivo because');
    typeTagline(Array.from({ length: 16 }, (_, i) => `w${i}`).join(' '));
    expect(el().textContent).toContain('16 / 15 words');
    expect(submitBtn().disabled).toBe(true);
    typeTagline('  its   camera is amazing ');
    expect(el().textContent).toContain('4 / 15 words');
    expect(submitBtn().disabled).toBe(false);
    submitBtn().click();
    expect(submitQuiz).toHaveBeenCalledWith({ 'y11-battery': 'C', 'y11-refresh': 'B' }, 'its camera is amazing');
  });

  it('a win opens the coupon (claim) page', async () => {
    await setup(true, { kind: 'won', amount: 750, claimUrl: `${location.origin}/claim/abcDEF123_-xyz` });
    pick('y11-battery', 'C');
    pick('y11-refresh', 'B');
    typeTagline('it lasts all day');
    submitBtn().click();
    expect(router.navigate).toHaveBeenCalledWith(['/claim', 'abcDEF123_-xyz'], { replaceUrl: true });
  });

  it('wrong answers (or not won) go to the status screen; a network error keeps the answers for a retry', async () => {
    await setup(true, { kind: 'quiz_failed' });
    pick('y11-battery', 'A');
    pick('y11-refresh', 'B');
    typeTagline('it lasts all day');
    submitBtn().click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/status', { replaceUrl: true });

    submitQuiz.mockReturnValue(of({ kind: 'network_error' }));
    submitBtn().click();
    expect(el().textContent).toContain('tap Submit answers again');
  });

  it('one question (the normal case): singular wording, submit after one answer', async () => {
    const one = { ...quiz, questions: [quiz.questions[1]] };
    state = new BehaviorSubject<EntryState>({ submitting: false, lastOutcome: null, completed: null, storeId: null, quiz: one });
    submitQuiz = vi.fn(() => of({ kind: 'not_won' } as EntryOutcome));
    await TestBed.configureTestingModule({
      imports: [QuizComponent],
      providers: [provideRouter([]), { provide: EntryStateService, useValue: { state, get snapshot() { return state.value; }, submitQuiz } }],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(QuizComponent);
    const t = el().textContent ?? '';
    expect(t).toContain('Answer this question about your vivo Y11 5G');
    expect(t).toContain('Answer correctly to qualify');
    expect(t).not.toContain('1.');
    pick('y11-refresh', 'B');
    typeTagline('smooth display');
    submitBtn().click();
    expect(submitQuiz).toHaveBeenCalledWith({ 'y11-refresh': 'B' }, 'smooth display');
  });

  it('a refused tagline stays on the page with the server message', async () => {
    await setup(true, { kind: 'rejected', message: 'Please keep it to 15 words or fewer (you wrote 16).' });
    pick('y11-battery', 'C');
    pick('y11-refresh', 'B');
    typeTagline('fine');
    submitBtn().click();
    expect(el().textContent).toContain('15 words or fewer');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('without an active quiz it explains the time ran out', async () => {
    await setup(false);
    expect(el().textContent).toContain('Your answer time ran out');
  });
});

describe('statusGuard', () => {
  it('lets the offline-coupon and quiz outcomes reach the status screen (they used to be sent home)', () => {
    for (const kind of ['not_eligible', 'not_open', 'coupons_exhausted', 'quiz_failed', 'quiz_expired', 'not_won'] as const) {
      const st = { snapshot: { lastOutcome: { kind } } };
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: EntryStateService, useValue: st }] });
      const ok = TestBed.runInInjectionContext(() => statusGuard({} as never, {} as never));
      expect(ok).toBe(true);
    }
  });
});

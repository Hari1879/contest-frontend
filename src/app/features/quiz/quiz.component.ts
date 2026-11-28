import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { EntryOutcome } from '../../core/models/contest.models';
import { EntryStateService } from '../../core/services/entry-state.service';
import { claimTokenFromUrl } from '../../core/utils/claim-url';

/** Terms 4.2 (c): "I love vivo because __________" (maximum 15 words). */
const TAGLINE_MAX_WORDS = 15;

/**
 * Skill step (V-Fest): after the entry form is accepted, the participant answers the product questions for their
 * phone's model. The server marks the answers; all correct -> the usual coupon result, otherwise "not qualified".
 */
@Component({
  selector: 'app-quiz',
  imports: [RouterLink],
  template: `
    @if (quiz(); as q) {
      <section class="card stack quiz" aria-labelledby="quiz-h">
        <p class="eyebrow">One more step</p>
        <h1 id="quiz-h">{{ q.questions.length === 1 ? 'Answer this question' : 'Answer ' + q.questions.length + ' questions' }} about your vivo {{ q.model }} 5G</h1>
        <p class="muted small">
          {{ q.firstName }} · IMEI {{ q.maskedImei }}@if (q.storeName) { · {{ q.storeName }} }<br />
          {{ q.questions.length === 1 ? 'Answer correctly' : 'Answer every question correctly' }} to qualify for a coupon. You have one attempt.
          @if (secondsLeft() > 0) { <strong class="timer" [class.low]="secondsLeft() < 60">{{ timeLeft() }} left</strong> }
        </p>

        <form class="stack" (submit)="$event.preventDefault(); submit()" novalidate>
          @for (question of q.questions; track question.id; let i = $index) {
            <fieldset class="question">
              <legend>@if (q.questions.length > 1) { <span class="num">{{ i + 1 }}.</span> }{{ question.text }}</legend>
              <div class="options">
                @for (o of question.options; track o.key) {
                  <label class="option" [class.selected]="answers()[question.id] === o.key">
                    <input type="radio" [name]="question.id" [value]="o.key" [checked]="answers()[question.id] === o.key"
                           (change)="choose(question.id, o.key)" [disabled]="busy()" />
                    <span class="key">{{ o.key }}</span>
                    <span>{{ o.label }}</span>
                  </label>
                }
              </div>
            </fieldset>
          }

          <div class="tagline">
            <label for="tagline"><strong>Complete the line</strong> <span class="muted small">(up to {{ maxWords }} words)</span></label>
            <div class="tag-box" [class.over]="words() > maxWords">
              <span class="prefix" aria-hidden="true">I love vivo because</span>
              <textarea id="tagline" name="tagline" rows="2" maxlength="200" [disabled]="busy()"
                        aria-describedby="tagline-count" placeholder="…" [value]="tagline()"
                        (input)="tagline.set($any($event.target).value)"></textarea>
            </div>
            <p id="tagline-count" class="small count" [class.bad]="words() > maxWords" aria-live="polite">{{ words() }} / {{ maxWords }} words</p>
          </div>

          @if (error()) { <p class="alert alert-error" role="alert">{{ error() }}</p> }

          <button class="btn btn-primary" type="submit" [disabled]="!ready() || busy() || secondsLeft() <= 0">
            {{ busy() ? 'Checking…' : 'Submit answers' }}
          </button>
          @if (!ready()) {
            <p class="muted small center">
              @if (!allAnswered()) { {{ q.questions.length === 1 ? 'Choose an answer' : 'Choose an answer for every question' }}@if (!taglineOk()) { and complete the line }. }
              @else { Complete the line “I love vivo because …” ({{ maxWords }} words at most). }
            </p>
          }
        </form>
      </section>
    } @else {
      <section class="card stack center" role="alert">
        <h1>Your answer time ran out</h1>
        <p>Please submit your entry again.</p>
        <a class="btn btn-primary" routerLink="/enter">Enter again</a>
      </section>
    }
  `,
  styles: `
    .quiz h1 { font-size: 22px; }
    .eyebrow { margin: 0; color: var(--c-primary); font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; }
    .timer { display: inline-block; margin-left: 6px; color: var(--c-ink); }
    .timer.low { color: var(--c-error); }
    .question { margin: 0; padding: 0; border: 0; }
    .question + .question { margin-top: 14px; }
    legend { font-weight: 700; font-size: 17px; line-height: 1.35; margin-bottom: 10px; padding: 0; }
    .num { color: var(--c-primary); }
    .options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .option {
      display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 10px 12px; cursor: pointer;
      border: 1.5px solid var(--c-border); border-radius: 12px; background: var(--c-surface); font-weight: 600;
    }
    .option input { position: absolute; opacity: 0; pointer-events: none; }
    .option:has(input:focus-visible) { outline: 3px solid var(--c-gold); outline-offset: 2px; }
    .option.selected { border-color: var(--c-primary); background: #e8f5f6; box-shadow: inset 0 0 0 1px var(--c-primary); }
    .key {
      flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%;
      background: #eef2f3; color: var(--c-ink); font-size: 13px; font-weight: 800;
    }
    .option.selected .key { background: var(--c-primary); color: #fff; }
    .center { text-align: center; }
    .tagline { display: grid; gap: 6px; }
    .tagline label { font-size: 16px; }
    .tagline label .muted { margin-left: 6px; }
    .tag-box { border: 1.5px solid var(--c-border); border-radius: 12px; background: var(--c-surface); padding: 10px 12px; }
    .tag-box:focus-within { border-color: var(--c-primary); outline: 3px solid var(--c-gold); outline-offset: 1px; }
    .tag-box.over { border-color: var(--c-error); }
    .prefix { display: block; font-weight: 700; color: var(--c-primary); margin-bottom: 2px; }
    .tag-box textarea { width: 100%; border: 0; outline: none; resize: none; font: inherit; font-size: 17px; background: transparent; padding: 0; }
    .count { margin: 0; text-align: right; color: var(--c-muted); }
    .count.bad { color: var(--c-error); font-weight: 700; }
    button { width: 100%; }
    @media (max-width: 360px) { .options { grid-template-columns: 1fr; } }
  `,
})
export class QuizComponent implements OnInit {
  private readonly entry = inject(EntryStateService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = toSignal(this.entry.state, { requireSync: true });

  protected readonly quiz = computed(() => this.state().quiz);
  protected readonly busy = computed(() => this.state().submitting);
  protected readonly answers = signal<Record<string, string>>({});
  protected readonly maxWords = TAGLINE_MAX_WORDS;
  protected readonly tagline = signal('');
  protected readonly words = computed(() => {
    const t = this.tagline().trim();
    return t ? t.split(/\s+/).length : 0;
  });
  protected readonly taglineOk = computed(() => this.words() >= 1 && this.words() <= TAGLINE_MAX_WORDS);
  protected readonly ready = computed(() => this.allAnswered() && this.taglineOk());
  protected readonly error = signal('');
  private readonly now = signal(Date.now());
  protected readonly secondsLeft = computed(() => {
    const q = this.quiz();
    return q ? Math.max(0, Math.floor((Date.parse(q.expiresAt) - this.now()) / 1000)) : 0;
  });
  protected readonly timeLeft = computed(() => {
    const s = this.secondsLeft();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  protected readonly allAnswered = computed(() => {
    const q = this.quiz();
    return !!q && q.questions.every((x) => !!this.answers()[x.id]);
  });

  ngOnInit(): void {
    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.now.set(Date.now()));
  }

  protected choose(id: string, key: string): void {
    this.answers.update((a) => ({ ...a, [id]: key }));
    this.error.set('');
  }

  protected submit(): void {
    if (!this.ready() || this.busy()) return;
    this.error.set('');
    this.entry.submitQuiz(this.answers(), this.tagline().replace(/\s+/g, ' ').trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((o) => this.handle(o));
  }

  private handle(outcome: EntryOutcome): void {
    switch (outcome.kind) {
      case 'won': {
        const token = claimTokenFromUrl(outcome.claimUrl);
        if (token) void this.router.navigate(['/claim', token], { replaceUrl: true });
        else this.error.set('Congratulations, you won! We could not open your coupon automatically. Please contact the store.');
        return;
      }
      case 'network_error':
        this.error.set('We couldn’t reach the server. Check your connection and tap Submit answers again.');
        return;
      case 'server_error':
        this.error.set('Something went wrong on our side. Please tap Submit answers again.');
        return;
      case 'rejected':
        this.error.set(outcome.message || 'Please check your answer and the line “I love vivo because …”.');
        return;
      case 'rate_limited':
        this.error.set(outcome.message || 'Too many attempts. Please wait a moment and try again.');
        return;
      default:
        void this.router.navigateByUrl('/status', { replaceUrl: true });
    }
  }
}

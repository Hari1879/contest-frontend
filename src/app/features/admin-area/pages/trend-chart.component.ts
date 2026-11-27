import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';

export interface ChartSeries {
  name: string;
  /** Mark color (CSS color or var). Text never uses it: labels stay in the text inks. */
  color: string;
  values: number[];
}

type Kind = 'stacked' | 'grouped' | 'line';
type Format = 'count' | 'inr';

const H = 230;
const M = { top: 14, right: 14, bottom: 30 };
const LINE_LABEL_SPACE = 64;

/**
 * Small dependency-free SVG chart: stacked columns, grouped columns or lines over time.
 * Marks follow the dataviz spec: columns <= 24px with a 4px rounded top and square base, 2px surface gaps,
 * 2px lines, >= 8px end dots with a surface ring, hairline grid, one y-axis. Hover / keyboard focus on a period shows
 * one tooltip with every series. Legend for 2+ series; lines with 2-4 series are also labeled at their end.
 */
@Component({
  selector: 'app-trend-chart',
  template: `
    <div class="t-wrap" [class.t-busy]="busy()">
      @if (series().length > 1) {
        <ul class="t-legend" aria-label="Legend">
          @for (s of series(); track s.name) {
            <li>
              @if (kind() === 'line') { <i class="t-key-line" [style.background]="s.color"></i> }
              @else { <i class="t-key-box" [style.background]="s.color"></i> }
              {{ s.name }}
            </li>
          }
        </ul>
      }
      <svg [attr.width]="width()" [attr.height]="H" role="img" [attr.aria-label]="label()">
        <!-- grid + y ticks -->
        @for (t of yTicks(); track t) {
          <line class="t-grid" [class.t-base]="t === 0" [attr.x1]="left()" [attr.x2]="width() - right()" [attr.y1]="y(t)" [attr.y2]="y(t)" />
          <text class="t-tick" [attr.x]="left() - 8" [attr.y]="y(t) + 4" text-anchor="end">{{ fmtAxis(t) }}</text>
        }
        <!-- x labels -->
        @for (l of labels(); track $index) {
          @if ($index % xStep() === 0) {
            <text class="t-tick" [attr.x]="cx($index)" [attr.y]="H - 10" text-anchor="middle">{{ l }}</text>
          }
        }

        @if (kind() === 'line') {
          @if (hover() !== null) {
            <line class="t-cross" [attr.x1]="cx(hover()!)" [attr.x2]="cx(hover()!)" [attr.y1]="M.top" [attr.y2]="H - M.bottom" />
          }
          @if (series().length === 1) {
            <path class="t-area" [attr.d]="areaPath(series()[0].values)" [style.fill]="series()[0].color" />
          }
          @for (s of series(); track s.name) {
            <path class="t-line" [attr.d]="linePath(s.values)" [style.stroke]="s.color" />
            @if (n() > 0) {
              <circle class="t-dot" [attr.cx]="cx(n() - 1)" [attr.cy]="y(s.values[n() - 1])" r="4" [style.fill]="s.color" />
              @if (series().length > 1 && series().length <= 4) {
                <text class="t-end" [attr.x]="cx(n() - 1) + 9" [attr.y]="endLabelY($index)">{{ s.name }}</text>
              }
            }
            @if (hover() !== null) {
              <circle class="t-dot" [attr.cx]="cx(hover()!)" [attr.cy]="y(s.values[hover()!])" r="4" [style.fill]="s.color" />
            }
          }
        } @else {
          @for (b of bars(); track b.key) {
            <path [attr.d]="b.d" [style.fill]="b.color" [class.t-dim]="hover() !== null && hover() !== b.i" />
          }
        }

        <!-- hit targets: the whole period column, bigger than any mark -->
        @for (l of labels(); track $index) {
          <rect class="t-hit" [attr.x]="left() + $index * band()" [attr.y]="M.top" [attr.width]="band()" [attr.height]="plotH"
                tabindex="0" [attr.aria-label]="tipTitle($index) + ': ' + tipText($index)"
                (pointerenter)="hover.set($index)" (pointerleave)="hover.set(null)"
                (focus)="hover.set($index)" (blur)="hover.set(null)" />
        }
      </svg>

      @if (hover() !== null) {
        <div class="t-tip" [style.left.px]="tipLeft()" role="presentation">
          <div class="t-tip-title">{{ tipTitle(hover()!) }}</div>
          @for (s of tipRows(); track s.name) {
            <div class="t-tip-row"><i [style.background]="s.color"></i><strong>{{ fmtValue(s.value) }}</strong><span>{{ s.name }}</span></div>
          }
          @if (kind() === 'stacked' && series().length > 1) {
            <div class="t-tip-row t-tip-total"><i></i><strong>{{ fmtValue(total(hover()!)) }}</strong><span>Total</span></div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .t-wrap { position: relative; transition: opacity .2s; }
    .t-busy { opacity: .45; }
    svg { display: block; overflow: visible; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
    .t-grid { stroke: #e7e7e7; stroke-width: 1; }
    .t-base { stroke: #c2c2c2; }
    .t-tick { fill: #666666; font-size: 11px; font-variant-numeric: tabular-nums; }
    .t-end { fill: #191919; font-size: 12px; font-weight: 600; dominant-baseline: middle; }
    .t-line { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
    .t-area { opacity: .1; }
    .t-dot { stroke: #ffffff; stroke-width: 2; }
    .t-cross { stroke: #c2c2c2; stroke-width: 1; }
    .t-dim { opacity: .45; }
    .t-hit { fill: transparent; cursor: crosshair; outline: none; }
    .t-hit:focus-visible { fill: rgb(8 127 140 / 8%); }
    .t-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; list-style: none; margin: 0 0 8px; padding: 0; font-size: 13px; color: #666666; }
    .t-legend li { display: flex; align-items: center; gap: 6px; }
    .t-key-box { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
    .t-key-line { width: 16px; height: 2px; border-radius: 1px; display: inline-block; }
    .t-tip {
      position: absolute; top: 28px; transform: translateX(-50%); pointer-events: none; z-index: 2; min-width: 150px;
      background: #ffffff; border: 1px solid rgba(11, 11, 11, .10); border-radius: 8px; padding: 8px 10px;
      box-shadow: 0 6px 18px rgb(16 42 67 / 12%); font-size: 13px;
    }
    .t-tip-title { color: #666666; margin-bottom: 4px; white-space: nowrap; }
    .t-tip-row { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    .t-tip-row i { width: 12px; height: 2px; border-radius: 1px; flex: none; }
    .t-tip-row strong { color: #191919; font-variant-numeric: tabular-nums; }
    .t-tip-row span { color: #666666; }
    .t-tip-total { border-top: 1px solid #e7e7e7; margin-top: 4px; padding-top: 4px; }
  `,
})
export class TrendChartComponent {
  readonly kind = input<Kind>('stacked');
  readonly labels = input.required<string[]>();
  /** Full period names for the tooltip (e.g. "24 Nov - 30 Nov 2026"); defaults to labels. */
  readonly titles = input<string[]>([]);
  readonly series = input.required<ChartSeries[]>();
  readonly format = input<Format>('count');
  readonly label = input('Chart');
  readonly busy = input(false);

  protected readonly H = H;
  protected readonly M = M;
  protected readonly plotH = H - M.top - M.bottom;
  protected readonly width = signal(640);
  protected readonly hover = signal<number | null>(null);

  protected readonly n = computed(() => this.labels().length);
  /** Room for the y-axis ticks: rupee ticks ("Rs 8,000") are wider than counts. */
  protected readonly left = computed(() => (this.format() === 'inr' ? 70 : 48));
  protected readonly right = computed(() =>
    M.right + (this.kind() === 'line' && this.series().length > 1 && this.series().length <= 4 ? LINE_LABEL_SPACE : 0));
  protected readonly band = computed(() => Math.max(1, (this.width() - this.left() - this.right()) / Math.max(1, this.n())));
  protected readonly xStep = computed(() => Math.max(1, Math.ceil(this.n() / Math.max(1, Math.floor((this.width() - this.left() - this.right()) / 64)))));

  private readonly maxValue = computed(() => {
    const s = this.series();
    if (!s.length) return 0;
    const n = this.n();
    let max = 0;
    for (let i = 0; i < n; i++) {
      max = Math.max(max, this.kind() === 'stacked' ? s.reduce((a, x) => a + (x.values[i] ?? 0), 0) : Math.max(...s.map((x) => x.values[i] ?? 0)));
    }
    return max;
  });

  /** Clean ticks: 0 and four steps of 1 / 2 / 2.5 / 5 x 10^k. */
  protected readonly yTicks = computed(() => {
    const max = this.maxValue();
    if (max <= 0) return [0, 1, 2, 3, 4];
    const raw = max / 4;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((v) => v >= raw)!;
    const nice = this.format() === 'count' ? Math.max(1, Math.ceil(step)) : step;
    return [0, 1, 2, 3, 4].map((k) => k * nice);
  });
  private readonly yMax = computed(() => this.yTicks()[4]);

  protected readonly bars = computed(() => {
    const out: { key: string; i: number; d: string; color: string }[] = [];
    const s = this.series();
    const band = this.band();
    const base = this.y(0);
    for (let i = 0; i < this.n(); i++) {
      if (this.kind() === 'stacked') {
        const w = Math.min(24, band * 0.6);
        const x = this.cx(i) - w / 2;
        let top = base;
        const visible = s.map((x, k) => ({ k, v: x.values[i] ?? 0 })).filter((x) => x.v > 0);
        visible.forEach((seg, j) => {
          const h = (seg.v / this.yMax()) * this.plotH;
          const gap = j > 0 ? 2 : 0; // 2px surface gap between stacked segments
          const y1 = top - gap;
          const y0 = y1 - Math.max(0, h - gap);
          out.push({ key: `${i}-${seg.k}`, i, color: s[seg.k].color, d: column(x, y0, w, y1 - y0, j === visible.length - 1) });
          top = y0;
        });
      } else {
        const k = s.length;
        const w = Math.min(24, Math.max(2, (band * 0.7 - 2 * (k - 1)) / k));
        const groupW = k * w + 2 * (k - 1);
        s.forEach((ser, j) => {
          const v = ser.values[i] ?? 0;
          if (v <= 0) return;
          const h = (v / this.yMax()) * this.plotH;
          const x = this.cx(i) - groupW / 2 + j * (w + 2);
          out.push({ key: `${i}-${j}`, i, color: ser.color, d: column(x, base - h, w, h, true) });
        });
      }
    }
    return out;
  });

  protected readonly tipRows = computed(() => {
    const i = this.hover();
    if (i === null) return [];
    return this.series().map((s) => ({ name: s.name, color: s.color, value: s.values[i] ?? 0 }));
  });
  protected readonly tipLeft = computed(() => {
    const i = this.hover();
    if (i === null) return 0;
    return Math.min(Math.max(this.cx(i), 90), this.width() - 90);
  });

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const measure = () => this.width.set(Math.max(280, Math.floor(host.clientWidth || 640)));
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(measure);
        ro.observe(host);
        destroyRef.onDestroy(() => ro.disconnect());
      }
    });
  }

  protected cx(i: number): number {
    return this.left() + (i + 0.5) * this.band();
  }

  protected y(v: number): number {
    return M.top + this.plotH - (Math.max(0, v) / this.yMax()) * this.plotH;
  }

  protected linePath(values: number[]): string {
    return values.map((v, i) => `${i ? 'L' : 'M'}${this.cx(i).toFixed(1)},${this.y(v).toFixed(1)}`).join('');
  }

  protected areaPath(values: number[]): string {
    if (!values.length) return '';
    const base = this.y(0).toFixed(1);
    return `${this.linePath(values)}L${this.cx(values.length - 1).toFixed(1)},${base}L${this.cx(0).toFixed(1)},${base}Z`;
  }

  /** End labels in value order, at least 14px apart so they never overlap. */
  protected endLabelY(index: number): number {
    const last = this.n() - 1;
    const ys = this.series().map((s, k) => ({ k, y: this.y(s.values[last] ?? 0) })).sort((a, b) => a.y - b.y);
    for (let j = 1; j < ys.length; j++) if (ys[j].y - ys[j - 1].y < 14) ys[j].y = ys[j - 1].y + 14;
    return ys.find((x) => x.k === index)!.y;
  }

  protected total(i: number): number {
    return this.series().reduce((a, s) => a + (s.values[i] ?? 0), 0);
  }

  protected tipTitle(i: number): string {
    return this.titles()[i] ?? this.labels()[i] ?? '';
  }

  protected tipText(i: number): string {
    return this.series().map((s) => `${s.name} ${this.fmtValue(s.values[i] ?? 0)}`).join(', ');
  }

  protected fmtValue(v: number): string {
    const n = Math.round(v).toLocaleString('en-IN');
    return this.format() === 'inr' ? `Rs ${n}` : n;
  }

  protected fmtAxis(v: number): string {
    const top = this.yMax();
    const compact = top >= 10_000;
    const n = compact ? `${+(v / 1000).toFixed(1)}K` : v.toLocaleString('en-IN');
    return this.format() === 'inr' ? `Rs ${n}` : n;
  }
}

/** Column path: square at the baseline, 4px rounded data-end (top) when `roundTop`. */
function column(x: number, y: number, w: number, h: number, roundTop: boolean): string {
  if (h <= 0) return '';
  const r = roundTop ? Math.min(4, w / 2, h) : 0;
  const f = (n: number) => n.toFixed(1);
  return `M${f(x)},${f(y + h)}V${f(y + r)}Q${f(x)},${f(y)} ${f(x + r)},${f(y)}H${f(x + w - r)}Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + r)}V${f(y + h)}Z`;
}

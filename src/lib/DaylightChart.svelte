<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ALL_DAYLIGHT_SAMPLES,
    DAYLIGHT_DATASETS,
    MODE_INFO,
    MONTH_FULL,
    MONTH_NAMES,
    MONTH_START_DOY,
    daylightChartAxis,
    fmtDayLength,
    fmtTime,
    formatHour,
    type DaylightMode,
  } from '$lib/utils';

  let {
    mode,
    wakeHour,
    sleepHour,
  }: {
    mode: DaylightMode;
    wakeHour: number;
    sleepHour: number;
  } = $props();

  let canvas: HTMLCanvasElement;
  let overlayCanvas: HTMLCanvasElement;
  let containerEl: HTMLDivElement;

  const activeData = $derived(DAYLIGHT_DATASETS[mode]);
  const ghostMode: DaylightMode = $derived(mode === 'dst' ? 'pdt' : 'dst');
  const ghostData = $derived(DAYLIGHT_DATASETS[ghostMode]);
  const modeInfo = $derived(MODE_INFO[mode]);

  // Unified axis across all scenarios keeps the vertical scale steady when comparing modes.
  const axis = daylightChartAxis(ALL_DAYLIGHT_SAMPLES);

  const keyDates = $derived(
    mode === 'dst'
      ? [{ day: 67, label: 'Mar 8 · Spring forward' }, { day: 305, label: 'Nov 1 · Fall back' }]
      : [{ day: 305, label: 'Nov 1 · No fall back' }, { day: 355, label: 'Dec 21 · Winter solstice' }]
  );

  // Default to today's calendar day mapped onto the 2026 model.
  function todayIndex(): number {
    const now = new Date();
    const month = now.getMonth();
    const day = month === 1 && now.getDate() === 29 ? 28 : now.getDate();
    const idx = DAYLIGHT_DATASETS.pdt.findIndex((d) => d.month === month && d.day === day);
    return idx >= 0 ? idx : 354;
  }

  const todayDay = todayIndex();
  let selectedDay = $state(todayDay);
  let chartLayout = { padLeft: 94, padRight: 20, padTop: 30, chartW: 0, chartH: 0, W: 0, H: 0 };
  let mounted = false;

  const selectedDate = $derived(activeData[selectedDay]);
  const dateDetails = $derived(
    `${MONTH_FULL[selectedDate.month]} ${selectedDate.day}, 2026: sunrise ${fmtTime(selectedDate.sunrise)}, sunset ${fmtTime(selectedDate.sunset)}; ${fmtDayLength(selectedDate.sunset - selectedDate.sunrise)} of daylight.`
  );

  const MODE_FILLS: Record<DaylightMode, [string, string, string]> = {
    pdt: ['rgba(251, 191, 36, 0.40)', 'rgba(240, 198, 84, 0.50)', 'rgba(231, 130, 60, 0.35)'],
    dst: ['rgba(139, 148, 158, 0.30)', 'rgba(139, 148, 158, 0.40)', 'rgba(139, 148, 158, 0.25)'],
    pst: ['rgba(88, 166, 255, 0.35)', 'rgba(88, 166, 255, 0.45)', 'rgba(88, 130, 255, 0.30)'],
  };

  function traceLine(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], reverse = false) {
    if (!reverse) {
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
    } else {
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
    }
  }

  function drawHatch(
    ctx: CanvasRenderingContext2D,
    padLeft: number,
    chartW: number,
    clipTop: number,
    clipH: number,
    sunrisePts: { x: number; y: number }[],
    sunsetPts: { x: number; y: number }[],
    strokeStyle: string
  ) {
    if (clipH <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(padLeft, clipTop, chartW, clipH);
    ctx.clip();
    ctx.beginPath();
    traceLine(ctx, sunrisePts);
    traceLine(ctx, sunsetPts, true);
    ctx.closePath();
    ctx.clip();

    // Batch all diagonal hatch segments into one path for smooth slider dragging.
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ly = clipTop - chartW; ly < clipTop + clipH + chartW; ly += 6) {
      ctx.moveTo(padLeft, ly);
      ctx.lineTo(padLeft + chartW, ly + chartW);
    }
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = activeData;
    const ghost = ghostData;
    const WAKE = wakeHour;
    const SLEEP = sleepHour;
    const TEXT_MUTED = '#8b949e';
    const DARK_BG = '#0d1117';

    const dpr = window.devicePixelRatio || 1;
    const W = canvas.parentElement?.getBoundingClientRect().width || 800;
    const viewportH = window.innerHeight || 900;
    const H = viewportH < 680 ? Math.max(220, Math.min(420, viewportH - 360)) : 420;

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const compact = W < 420;
    const padLeft = compact ? 80 : 94;
    const padRight = compact ? 12 : 20;
    const padTop = 30;
    const padBottom = 40;
    const chartW = Math.max(1, W - padLeft - padRight);
    const chartH = Math.max(1, H - padTop - padBottom);

    const { yMin, yMax, labelMin, labelMax } = axis;
    const yPos = (hour: number) => padTop + ((hour - yMin) / (yMax - yMin)) * chartH;
    const xPosDoy = (doy: number) => padLeft + ((doy - 1) / 364) * chartW;

    const wakeY = yPos(WAKE);
    const sleepY = yPos(SLEEP);
    const sunrisePts = data.map((d) => ({ x: xPosDoy(d.dayOfYear), y: yPos(d.sunrise) }));
    const sunsetPts = data.map((d) => ({ x: xPosDoy(d.dayOfYear), y: yPos(d.sunset) }));

    // Base plot background
    ctx.fillStyle = DARK_BG;
    ctx.fillRect(padLeft, padTop, chartW, chartH);

    // Waking window: smooth darkness tint, then opaque base + sunlit gradient clipped to curves
    ctx.save();
    ctx.beginPath();
    ctx.rect(padLeft, wakeY, chartW, sleepY - wakeY);
    ctx.clip();

    ctx.fillStyle = 'rgba(20, 30, 60, 0.65)';
    ctx.fillRect(padLeft, wakeY, chartW, sleepY - wakeY);

    ctx.beginPath();
    traceLine(ctx, sunrisePts);
    traceLine(ctx, sunsetPts, true);
    ctx.closePath();
    ctx.fillStyle = DARK_BG;
    ctx.fill();

    const [fillStart, fillMid, fillEnd] = MODE_FILLS[mode];
    const grad = ctx.createLinearGradient(0, wakeY, 0, sleepY);
    grad.addColorStop(0, fillStart);
    grad.addColorStop(0.5, fillMid);
    grad.addColorStop(1, fillEnd);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Hatched sunlight while asleep (before wake / after bedtime)
    drawHatch(ctx, padLeft, chartW, padTop, wakeY - padTop, sunrisePts, sunsetPts, 'rgba(88, 166, 255, 0.22)');
    drawHatch(ctx, padLeft, chartW, sleepY, padTop + chartH - sleepY, sunrisePts, sunsetPts, 'rgba(88, 166, 255, 0.12)');

    // Faint ghost comparison curves so the 1-hour winter shift is visible without switching back and forth
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.24)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    traceLine(ctx, ghost.map((d) => ({ x: xPosDoy(d.dayOfYear), y: yPos(d.sunrise) })));
    ctx.stroke();
    ctx.beginPath();
    traceLine(ctx, ghost.map((d) => ({ x: xPosDoy(d.dayOfYear), y: yPos(d.sunset) })));
    ctx.stroke();
    ctx.restore();

    // Key date markers
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 148, 158, 0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    keyDates.forEach((marker, i) => {
      const x = xPosDoy(marker.day);
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + chartH);
      ctx.stroke();
      ctx.fillStyle = '#c9d1d9';
      ctx.font = '700 12px "DM Sans"';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x, 16);
    });
    ctx.restore();

    // Wake / sleep dashed lines
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, wakeY);
    ctx.lineTo(padLeft + chartW, wakeY);
    ctx.moveTo(padLeft, sleepY);
    ctx.lineTo(padLeft + chartW, sleepY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active sunrise & sunset curves
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#e76f51';
    ctx.beginPath();
    traceLine(ctx, sunrisePts);
    ctx.stroke();

    ctx.strokeStyle = '#f0c654';
    ctx.beginPath();
    traceLine(ctx, sunsetPts);
    ctx.stroke();

    // Y-axis labels (place wake & sleep first so nearby hour ticks drop cleanly on short charts)
    const labelBaselines: number[] = [];
    const drawAxisLabel = (text: string, baseline: number, font: string, force = false) => {
      if (!force && labelBaselines.some((y) => Math.abs(y - baseline) < 14)) return;
      ctx.fillStyle = TEXT_MUTED;
      ctx.font = font;
      ctx.textAlign = 'right';
      ctx.fillText(text, padLeft - 6, baseline);
      labelBaselines.push(baseline);
    };
    drawAxisLabel(`WAKE ${formatHour(WAKE)}`, wakeY + 3, '600 12px "DM Sans"', true);
    drawAxisLabel(`SLEEP ${formatHour(SLEEP)}`, sleepY + 3, '600 12px "DM Sans"', true);

    const yLabels: { h: number; text: string }[] = [];
    for (let h = labelMin; h <= labelMax; h++) {
      if (h === WAKE || h === SLEEP) continue;
      yLabels.push({ h, text: h === 12 ? 'NOON' : formatHour(h) });
    }
    yLabels.sort((a, b) => Number(b.h === 12 || b.h === 24) - Number(a.h === 12 || a.h === 24));
    for (const { h, text } of yLabels) {
      if (h === 12) {
        ctx.strokeStyle = 'rgba(230, 237, 243, 0.06)';
        ctx.beginPath();
        ctx.moveTo(padLeft, yPos(h));
        ctx.lineTo(padLeft + chartW, yPos(h));
        ctx.stroke();
      }
      drawAxisLabel(text, yPos(h) + 3, '500 12px "DM Sans"');
    }

    // X-axis month labels
    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '600 12px "DM Sans"';
    ctx.textAlign = 'center';
    const monthStep = chartW < 220 ? 3 : chartW < 400 ? 2 : 1;
    MONTH_START_DOY.forEach((doy, i) => {
      if (i % monthStep === 0) ctx.fillText(MONTH_NAMES[i], xPosDoy(doy), padTop + chartH + 24);
    });

    chartLayout = { padLeft, padRight, padTop, chartW, chartH, W, H };

    if (overlayCanvas) {
      overlayCanvas.width = canvas.width;
      overlayCanvas.height = canvas.height;
      overlayCanvas.style.width = canvas.style.width;
      overlayCanvas.style.height = canvas.style.height;
    }
  }

  function drawIndicator() {
    if (!overlayCanvas) return;
    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) return;
    const { padLeft, padTop, chartW, chartH } = chartLayout;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    if (chartW <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const d = selectedDate;
    const x = padLeft + (selectedDay / 364) * chartW;
    const yPos = (hour: number) => padTop + ((hour - axis.yMin) / (axis.yMax - axis.yMin)) * chartH;
    const riseY = yPos(d.sunrise);
    const setY = yPos(d.sunset);

    // Vertical guide line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, padTop);
    ctx.lineTo(x, padTop + chartH);
    ctx.stroke();

    // Glowing sunrise & sunset intersection markers
    for (const [py, color] of [[riseY, '#e76f51'], [setY, '#f0c654']] as const) {
      ctx.beginPath();
      ctx.arc(x, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0d1117';
      ctx.stroke();
    }

    // Floating callout pill inside the plot when there is room beside the guide line
    if (chartW >= 340) {
      const boxW = 148;
      const boxH = 56;
      const onLeft = x + 12 + boxW > padLeft + chartW;
      const bx = Math.max(padLeft + 4, Math.min(padLeft + chartW - boxW - 4, onLeft ? x - boxW - 12 : x + 12));
      const midY = (riseY + setY) / 2;
      const by = Math.max(padTop + 6, Math.min(padTop + chartH - boxH - 6, midY - boxH / 2));

      ctx.fillStyle = 'rgba(13, 17, 23, 0.92)';
      ctx.strokeStyle = '#30363d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, boxW, boxH, 8);
      else ctx.rect(bx, by, boxW, boxH);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f5f0e8';
      ctx.font = '700 12px "DM Sans"';
      ctx.fillText(`${d.label} · ${fmtDayLength(d.sunset - d.sunrise)}`, bx + 10, by + 18);
      ctx.font = '600 12px "DM Sans"';
      ctx.fillStyle = '#e76f51';
      ctx.fillText(`↑ ${fmtTime(d.sunrise)}`, bx + 10, by + 35);
      ctx.fillStyle = '#f0c654';
      ctx.fillText(`↓ ${fmtTime(d.sunset)}`, bx + 10, by + 49);
    }
  }

  function handlePointer(e: PointerEvent) {
    if (!overlayCanvas) return;
    const { padLeft, padTop, chartW, chartH } = chartLayout;
    const rect = overlayCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left - padLeft;
    const y = e.clientY - rect.top - padTop;
    if (chartW <= 0 || x < 0 || x > chartW || y < 0 || y > chartH) return;
    selectedDay = Math.max(0, Math.min(364, Math.round((x / chartW) * 364)));
  }

  $effect(() => {
    mode;
    wakeHour;
    sleepHour;
    if (mounted) {
      draw();
      drawIndicator();
    }
  });

  $effect(() => {
    selectedDay;
    activeData;
    if (mounted) drawIndicator();
  });

  onMount(() => {
    let disposed = false;
    let rafId = 0;
    mounted = true;
    draw();
    drawIndicator();

    const redraw = () => {
      if (disposed) return;
      draw();
      drawIndicator();
    };
    const scheduleRedraw = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        redraw();
      });
    };

    document.fonts?.addEventListener?.('loadingdone', redraw);
    (document.fonts?.ready ?? Promise.resolve()).then(redraw);
    window.addEventListener('resize', redraw);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRedraw) : null;
    if (ro && containerEl) ro.observe(containerEl);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', redraw);
      document.fonts?.removeEventListener?.('loadingdone', redraw);
    };
  });
</script>

<div class="chart-wrapper">
  <div class="chart-header">
    <div class="chart-title">Daylight vs. Waking Hours</div>
    <div class="chart-subtitle">
      {modeInfo.subtitlePrefix} — your {formatHour(wakeHour)}–{formatHour(sleepHour)} window
    </div>
  </div>

  <ol class="key-dates" aria-label="Chart key dates">
    {#each keyDates as marker}
      <li>
        <button
          type="button"
          class="key-date-btn"
          class:active={selectedDay === marker.day - 1}
          onclick={() => (selectedDay = marker.day - 1)}
        >
          {marker.label}
        </button>
      </li>
    {/each}
    {#if selectedDay !== todayDay}
      <li class="key-date-reset">
        <button type="button" class="key-date-btn today-btn" onclick={() => (selectedDay = todayDay)}>
          Jump to today ({DAYLIGHT_DATASETS.pdt[todayDay].label})
        </button>
      </li>
    {/if}
  </ol>

  <div
    class="canvas-container"
    bind:this={containerEl}
    role="img"
    aria-label="Vancouver sunrise and sunset comparison under {modeInfo.label}; summary values below"
  >
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    <canvas
      bind:this={overlayCanvas}
      aria-hidden="true"
      class="overlay-canvas"
      onpointermove={handlePointer}
      onpointerdown={handlePointer}
    ></canvas>
  </div>

  <div class="date-inspector">
    <label for="chart-date">Explore a date <span>(tap the chart or use arrow keys here)</span></label>
    <input
      id="chart-date"
      type="range"
      min="0"
      max="364"
      step="1"
      bind:value={selectedDay}
      aria-valuetext={dateDetails}
      aria-describedby="chart-date-details"
    />
    <p id="chart-date-details" aria-live="polite">{dateDetails}</p>
  </div>

  <div class="legend">
    <div class="legend-item">
      <div class="legend-swatch swatch-daylight" data-mode={mode}></div>
      <span>Sunlight while you're awake</span>
    </div>
    <div class="legend-item">
      <div class="legend-swatch swatch-missed"></div>
      <span>Sunlight while you're asleep</span>
    </div>
    <div class="legend-item">
      <div class="legend-line-swatch" style="background: #e76f51;"></div>
      <span>Sunrise</span>
    </div>
    <div class="legend-item">
      <div class="legend-line-swatch" style="background: #f0c654;"></div>
      <span>Sunset</span>
    </div>
    <div class="legend-item">
      <div class="legend-swatch swatch-dark"></div>
      <span>Darkness while awake</span>
    </div>
    <div class="legend-item">
      <div class="legend-line-swatch swatch-ghost"></div>
      <span>{ghostMode === 'dst' ? 'Old system outline' : 'PCT outline'}</span>
    </div>
  </div>
</div>

<style>
  .chart-wrapper {
    background: var(--card-bg);
    border-radius: 16px;
    padding: clamp(18px, 3vw, 28px) clamp(12px, 2.5vw, 20px) 20px;
    border: 1px solid var(--border);
    position: relative;
    overflow: hidden;
  }

  .chart-header { margin-bottom: 14px; }
  .chart-title { font-weight: 700; font-size: 14px; color: var(--text-primary); margin-bottom: 3px; }
  .chart-subtitle { font-size: 13px; color: var(--text-muted); }

  .key-dates {
    list-style: decimal;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 24px;
    padding-left: 20px;
    margin: 0 0 12px;
    color: #c9d1d9;
    font-size: 13px;
  }
  .key-dates li::marker { font-weight: 700; }
  .key-date-reset { list-style: none; margin-left: auto; }
  .key-date-btn {
    background: transparent;
    border: 1px solid transparent;
    border-radius: 6px;
    padding: 2px 6px;
    color: #c9d1d9;
    font: inherit;
    cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
  }
  .key-date-btn:hover,
  .key-date-btn.active {
    color: var(--accent-gold);
    border-color: rgba(240, 198, 84, 0.35);
    background: rgba(240, 198, 84, 0.08);
  }
  .today-btn { font-size: 12px; color: var(--text-muted); border-color: var(--border); }

  .canvas-container { position: relative; }
  canvas { display: block; width: 100% !important; }
  .overlay-canvas { position: absolute; inset: 0; cursor: crosshair; touch-action: pan-y; }

  .date-inspector { margin-top: 12px; font-size: 13px; }
  .date-inspector label { display: block; font-weight: 600; }
  .date-inspector label span { font-weight: 400; color: var(--text-muted); }
  .date-inspector input { width: 100%; min-height: 32px; accent-color: var(--accent-gold); cursor: pointer; }
  .date-inspector p { min-height: 2.5em; margin: 4px 0 0; line-height: 1.5; color: var(--text-primary); }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    justify-content: center;
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--border-subtle);
  }
  .legend-item { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--text-muted); }
  .legend-swatch { width: 24px; height: 10px; border-radius: 2px; flex-shrink: 0; }
  .swatch-daylight { background: linear-gradient(90deg, rgba(251, 191, 36, 0.5), rgba(240, 198, 84, 0.6)); }
  .swatch-daylight[data-mode='dst'] { background: linear-gradient(90deg, rgba(139, 148, 158, 0.45), rgba(139, 148, 158, 0.6)); }
  .swatch-daylight[data-mode='pst'] { background: linear-gradient(90deg, rgba(88, 166, 255, 0.45), rgba(88, 130, 255, 0.6)); }
  .swatch-missed {
    background: repeating-linear-gradient(45deg, #58a6ff33, #58a6ff33 2px, transparent 2px, transparent 4px);
    border: 1px solid #58a6ff44;
  }
  .swatch-dark { background: rgba(20, 30, 60, 0.9); border: 1px solid rgba(88, 133, 255, 0.25); }
  .legend-line-swatch { width: 24px; height: 2px; border-radius: 1px; flex-shrink: 0; }
  .swatch-ghost { background: repeating-linear-gradient(90deg, rgba(230, 237, 243, 0.55) 0 4px, transparent 4px 8px); }
</style>

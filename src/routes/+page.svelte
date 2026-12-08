<script lang="ts">
  import { onMount } from 'svelte';
  import ContextPanels from '$lib/ContextPanels.svelte';
  import DaylightChart from '$lib/DaylightChart.svelte';
  import FooterReferences from '$lib/FooterReferences.svelte';
  import RegionalClocks from '$lib/RegionalClocks.svelte';
  import { createTourController } from '$lib/tour';
  import {
    DAYLIGHT_DATASETS,
    DAYLIGHT_EXTREMES,
    MODES,
    MODE_INFO,
    SCHOOL_DARK_DAYS,
    WORK_DAYLIGHT_DAYS,
    WORST_SUNRISE,
    awakeDaylightHours,
    fmtTime,
    formatHour,
    type DaylightMode,
  } from '$lib/utils';

  let wakeHour = $state(7);
  let sleepHour = $state(23);
  let mode: DaylightMode = $state('pdt');
  let sourcesOpen = $state(false);

  const tour = createTourController();

  const modeInfo = $derived(MODE_INFO[mode]);
  const stats = $derived(DAYLIGHT_EXTREMES[mode]);

  const wakingHours = $derived({
    pdt: Math.round(awakeDaylightHours(DAYLIGHT_DATASETS.pdt, wakeHour, sleepHour)),
    dst: Math.round(awakeDaylightHours(DAYLIGHT_DATASETS.dst, wakeHour, sleepHour)),
    pst: Math.round(awakeDaylightHours(DAYLIGHT_DATASETS.pst, wakeHour, sleepHour)),
  });

  const deltaSummary = $derived.by(() => {
    const current = wakingHours[mode];
    const fmtDiff = (other: number, name: string) => {
      const d = current - other;
      if (d === 0) return `same as ${name}`;
      return `${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('en-CA')} hrs vs. ${name}`;
    };
    const comparisons = MODES.filter((m) => m !== mode).map((m) => fmtDiff(wakingHours[m], MODE_INFO[m].label));
    return comparisons.join(', ');
  });

  onMount(() => {
    const revealSource = () => {
      if (window.location.hash.startsWith('#ref-')) sourcesOpen = true;
    };
    revealSource();
    window.addEventListener('hashchange', revealSource);
    return () => {
      window.removeEventListener('hashchange', revealSource);
      tour.destroy();
    };
  });
</script>

<svelte:head>
  <title>Vancouver Pacific Time (PCT) — Daylight Impact</title>
</svelte:head>

<div class="container">
  <header>
    <h1>No More Clock Changes<br />for Vancouver</h1>
    <p class="subtitle">
      Vancouver moved its clocks forward for the last time on March 8, 2026.
      It will remain on <strong>Pacific time (PCT, UTC−7)</strong> and will not fall back on November 1.
      Explore the later winter mornings and evenings for your waking hours.
    </p>
    <button type="button" class="tour-launch" onclick={() => tour.start()}>Take a quick tour</button>
  </header>

  <div class="controls-row">
    <div class="selector-row">
      <div class="selector">
        <label for="wake-slider">Wake up</label>
        <div class="stepper">
          <button type="button" onclick={() => { wakeHour = Math.max(4, wakeHour - 0.5); }} aria-label="Earlier wake time" disabled={wakeHour <= 4}>−</button>
          <span class="stepper-value">{formatHour(wakeHour)}</span>
          <button type="button" onclick={() => { wakeHour = Math.min(12, wakeHour + 0.5); }} aria-label="Later wake time" disabled={wakeHour >= 12}>+</button>
        </div>
        <input id="wake-slider" type="range" min="4" max="12" step="0.5" bind:value={wakeHour} />
      </div>
      <div class="selector">
        <label for="sleep-slider">Bedtime</label>
        <div class="stepper">
          <button type="button" onclick={() => { sleepHour = Math.max(18, sleepHour - 0.5); }} aria-label="Earlier bedtime" disabled={sleepHour <= 18}>−</button>
          <span class="stepper-value">{formatHour(sleepHour)}</span>
          <button type="button" onclick={() => { sleepHour = Math.min(26, sleepHour + 0.5); }} aria-label="Later bedtime" disabled={sleepHour >= 26}>+</button>
        </div>
        <input id="sleep-slider" type="range" min="18" max="26" step="0.5" bind:value={sleepHour} />
      </div>
    </div>

    <div class="mode-toggle" role="group" aria-label="Compare time systems">
      {#each MODES as m}
        <button
          type="button"
          class="mode-{m}"
          class:active={mode === m}
          aria-pressed={mode === m}
          onclick={() => (mode = m)}
        >
          {MODE_INFO[m].button}
        </button>
      {/each}
    </div>
  </div>

  {#if modeInfo.note}
    <div class="mode-note">{modeInfo.note}</div>
  {/if}

  <DaylightChart {mode} {wakeHour} {sleepHour} />

  <p class="daylight-takeaway" aria-live="polite" aria-atomic="true">
    Under {modeInfo.label}, the {formatHour(wakeHour)}–{formatHour(sleepHour)} waking window overlaps approximately
    <strong>{wakingHours[mode].toLocaleString('en-CA')} hours of sunlight</strong> across all 365 calendar days in the 2026 model
    <span class="delta-badge">({deltaSummary})</span>.
  </p>

  <div class="stats-strip">
    <div class="stat-item">
      <div class="stat-number orange">{stats.latestSunrise}</div>
      <div class="stat-label">Latest sunrise under {modeInfo.label}</div>
    </div>
    <div class="stat-divider"></div>
    <div class="stat-item">
      <div class="stat-number blue">{stats.earliestSunrise}</div>
      <div class="stat-label">Earliest sunrise</div>
    </div>
    <div class="stat-divider"></div>
    <div class="stat-item">
      <div class="stat-number gold">{stats.latestSunset}</div>
      <div class="stat-label">Latest sunset</div>
    </div>
    <div class="stat-divider"></div>
    <div class="stat-item">
      <div class="stat-number gold">{stats.earliestSunset}</div>
      <div class="stat-label">Earliest sunset</div>
    </div>
    {#if mode === 'dst'}
      <div class="stat-divider"></div>
      <div class="stat-item">
        <div class="stat-number dst-grey">2×</div>
        <div class="stat-label">Clock changes per year</div>
      </div>
    {/if}
  </div>

  <div class="insight-row">
    <div class="insight-card pro">
      {#if mode === 'pdt'}
        <div class="insight-label">Evening win</div>
        <div class="insight-text">
          Under Pacific Time (PCT), sunset stays after 5 PM on <strong>{WORK_DAYLIGHT_DAYS.pdt} calendar days</strong> in the 2026 model — shifting evening light an hour later than permanent standard time.
        </div>
      {:else if mode === 'dst'}
        <div class="insight-label">Familiar rhythm</div>
        <div class="insight-text">
          The old system kept mornings brighter in winter and evenings longer in summer — a seasonal balance most Vancouverites grew up with.
        </div>
      {:else}
        <div class="insight-label">Morning win</div>
        <div class="insight-text">
          Earlier sunrises year-round mean brighter mornings for kids heading to school and commuters leaving the house. December sunrise before <strong>8 AM</strong>.
        </div>
      {/if}
    </div>
    <div class="insight-card con">
      {#if mode === 'pdt'}
        <div class="insight-label">Morning trade-off</div>
        <div class="insight-text">
          Winter sunrises shift an hour later. In December, the sun doesn't rise until after <strong>9 AM</strong> — a real consideration for early commuters and school-age kids.
        </div>
      {:else if mode === 'dst'}
        <div class="insight-label">The hidden cost</div>
        <div class="insight-text">
          Spring clock changes can <a onclick={() => (sourcesOpen = true)} href="#ref-sleep">disrupt sleep</a> and have been linked in some observational studies to <a onclick={() => (sourcesOpen = true)} href="#ref-crashes">more fatal crashes</a>. <a onclick={() => (sourcesOpen = true)} href="#ref-heart">Heart-attack findings vary</a>. Ending clock changes is a separate choice from permanent daylight time: <a onclick={() => (sourcesOpen = true)} href="#ref-aasm">sleep specialists favor permanent standard time</a>.
        </div>
      {:else}
        <div class="insight-label">Evening trade-off</div>
        <div class="insight-text">
          Sunset arrives before 5 PM for much of the year — meaning most after-work hours happen in the dark, especially November through February.
        </div>
      {/if}
    </div>
  </div>

  <section class="scenario-comparison" aria-labelledby="comparison-heading">
    <h2 id="comparison-heading">The scenarios at a glance</h2>
    <p id="comparison-note">Vancouver, 2026. Counts include weekends and holidays, not actual school days or commutes. Twilight is not modeled.</p>
    <p id="comparison-scroll-hint" class="comparison-scroll-hint">↔ Swipe to compare all three systems, or focus the table and use the left and right arrow keys.</p>
    <!-- Keyboard focus lets users scroll the comparison horizontally on narrow screens. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="comparison-scroll" tabindex="0" role="region" aria-label="Scenario comparison table" aria-describedby="comparison-note comparison-scroll-hint">
      <table>
        <caption>Full-year modeled daylight by clock system</caption>
        <thead><tr><th scope="col">Measure</th><th scope="col">PCT</th><th scope="col">Old system</th><th scope="col">PST</th></tr></thead>
        <tbody>
          <tr class="personal-row">
            <th scope="row">Your waking sunlight ({formatHour(wakeHour)}–{formatHour(sleepHour)})</th>
            <td>{wakingHours.pdt.toLocaleString('en-CA')} hrs</td>
            <td>{wakingHours.dst.toLocaleString('en-CA')} hrs</td>
            <td>{wakingHours.pst.toLocaleString('en-CA')} hrs</td>
          </tr>
          <tr><th scope="row">Calendar days with sunrise after 8:30 AM</th><td>{SCHOOL_DARK_DAYS.pdt}</td><td>{SCHOOL_DARK_DAYS.dst}</td><td>{SCHOOL_DARK_DAYS.pst}</td></tr>
          <tr><th scope="row">Calendar days with sunset after 5 PM</th><td>{WORK_DAYLIGHT_DAYS.pdt}</td><td>{WORK_DAYLIGHT_DAYS.dst}</td><td>{WORK_DAYLIGHT_DAYS.pst}</td></tr>
          <tr><th scope="row">Latest sunrise</th><td>{fmtTime(WORST_SUNRISE.pdt.sunrise)}</td><td>{fmtTime(WORST_SUNRISE.dst.sunrise)}</td><td>{fmtTime(WORST_SUNRISE.pst.sunrise)}</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <ContextPanels {mode} onRevealSources={() => (sourcesOpen = true)} />
  <RegionalClocks />
  <FooterReferences bind:sourcesOpen />
</div>

<style>
  .container { max-width: 1100px; margin: 0 auto; padding: clamp(28px, 5vw, 56px) clamp(16px, 4vw, 32px) 64px; }

  header { margin-bottom: 36px; max-width: 720px; }
  h1 {
    font-family: 'Playfair Display', serif; font-weight: 900; font-size: clamp(30px, 5.5vw, 56px);
    line-height: 1.08; letter-spacing: -0.02em; color: #f5f0e8; margin-bottom: 16px;
  }
  .subtitle { color: var(--text-muted); font-size: 15px; max-width: 600px; line-height: 1.65; }
  .subtitle strong { color: var(--text-primary); font-weight: 600; }
  .tour-launch {
    margin-top: 16px; color: var(--accent-gold); background: transparent; border: 1px solid #8b949e;
    border-radius: 8px; padding: 8px 14px; font-size: 14px; cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }
  .tour-launch:hover { border-color: var(--accent-gold); background: rgba(240, 198, 84, 0.08); }

  .controls-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; flex-wrap: wrap; }
  .selector-row { display: flex; gap: 24px; flex-wrap: wrap; }
  .selector { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
  .selector label { font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); }

  .stepper { display: flex; align-items: center; gap: 8px; }
  .stepper button {
    width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--border); background: var(--card-bg);
    color: var(--text-primary); font-size: 18px; font-weight: 700; cursor: pointer;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }
  .stepper button:hover:not(:disabled) { border-color: var(--accent-gold); background: rgba(240, 198, 84, 0.08); }
  .stepper button:disabled { opacity: 0.5; cursor: not-allowed; }
  .stepper-value { font-family: 'Playfair Display', serif; font-weight: 700; font-size: 18px; min-width: 82px; text-align: center; color: var(--text-primary); }
  .selector input[type='range'] { width: 178px; accent-color: var(--accent-gold); cursor: pointer; }

  .mode-toggle { display: flex; background: var(--card-bg); border: 1px solid var(--border); border-radius: 24px; padding: 4px; gap: 2px; }
  .mode-toggle button {
    border: none; border-radius: 20px; padding: 9px 16px; font-size: 12px; font-weight: 600; cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease; background: transparent; color: var(--text-muted); letter-spacing: 0.2px;
  }
  .mode-toggle button:hover:not(.active) { color: var(--text-primary); }
  .mode-toggle button.mode-pdt.active { background: var(--accent-gold); color: var(--dark-bg); }
  .mode-toggle button.mode-dst.active { background: #8b949e; color: var(--dark-bg); }
  .mode-toggle button.mode-pst.active { background: var(--accent-blue); color: var(--dark-bg); }

  .mode-note { font-size: 12.5px; color: var(--text-muted); margin-bottom: 18px; font-style: italic; }

  .daylight-takeaway { margin: 18px 0; color: var(--text-muted); font-size: 15px; line-height: 1.65; }
  .daylight-takeaway strong { color: var(--text-primary); font-weight: 600; }
  .delta-badge { color: var(--accent-gold); font-size: 14px; }

  .stats-strip {
    display: flex; align-items: stretch; margin-top: 20px; background: var(--card-bg);
    border: 1px solid var(--border); border-radius: 12px; overflow: hidden; flex-wrap: wrap;
  }
  .stat-item { flex: 1; min-width: 140px; padding: 18px 20px; display: flex; flex-direction: column; gap: 4px; }
  .stat-divider { width: 1px; background: var(--border-subtle); flex-shrink: 0; align-self: stretch; }
  .stat-number { font-family: 'Playfair Display', serif; font-weight: 900; font-size: clamp(22px, 2.8vw, 30px); line-height: 1.1; white-space: nowrap; }
  .stat-number.gold { color: var(--accent-gold); }
  .stat-number.orange { color: var(--accent-orange); }
  .stat-number.blue { color: var(--accent-blue); }
  .stat-number.dst-grey { color: #8b949e; }
  .stat-label { font-size: 12px; color: var(--text-muted); line-height: 1.4; }

  .insight-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 24px; }
  .insight-card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px; padding: 22px; }
  .insight-label { font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 700; margin-bottom: 10px; }
  .insight-card.pro .insight-label { color: var(--accent-gold); }
  .insight-card.con .insight-label { color: var(--accent-orange); }
  .insight-text { font-size: 13.5px; color: var(--text-muted); line-height: 1.65; }
  .insight-text strong { color: var(--text-primary); font-weight: 600; }
  .insight-text a { color: var(--accent-blue); text-decoration: underline; text-underline-offset: 3px; }

  .scenario-comparison { margin: 28px 0; }
  .scenario-comparison h2 { font-size: 18px; margin: 0 0 10px; color: var(--text-primary); }
  .scenario-comparison p { font-size: 13px; line-height: 1.6; color: var(--text-muted); margin: 0 0 14px; }
  .comparison-scroll-hint { display: none; color: var(--accent-gold); }
  @media (max-width: 520px) { .comparison-scroll-hint { display: block; } }
  .comparison-scroll { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; }
  .comparison-scroll:focus-visible { outline: 2px solid var(--accent-blue); outline-offset: 4px; }
  .comparison-scroll table { width: 100%; min-width: 420px; border-collapse: collapse; font-size: 13px; }
  .comparison-scroll caption { text-align: left; padding: 12px; color: var(--text-muted); }
  .comparison-scroll th, .comparison-scroll td { padding: 12px; border-top: 1px solid var(--border); text-align: left; line-height: 1.5; }
  .comparison-scroll th[scope='row'] { font-weight: 500; width: 46%; }
  .comparison-scroll td { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .comparison-scroll thead { background: var(--card-bg); }
  .personal-row { background: rgba(240, 198, 84, 0.05); }
  .personal-row th, .personal-row td { color: var(--text-primary); font-weight: 600; }

  @media (max-width: 640px) {
    .insight-row { grid-template-columns: 1fr; }
    .controls-row { flex-direction: column; align-items: flex-start; }
    .mode-toggle { width: 100%; }
    .mode-toggle button { flex: 1; padding: 8px 10px; }
    .stat-item { min-width: 120px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .stepper button, .mode-toggle button, .tour-launch { transition: none; }
  }
</style>

<script lang="ts">
  import {
    MODES,
    MODE_INFO,
    MONTH_NAMES,
    SCHOOL_DARK_DAYS,
    WORK_DAYLIGHT_DAYS,
    WORK_DAYLIGHT_RANGE,
    WORST_SUNRISE,
    fmtTime,
    sportsData,
    type DaylightMode,
  } from '$lib/utils';

  let {
    mode,
    onRevealSources,
  }: {
    mode: DaylightMode;
    onRevealSources: () => void;
  } = $props();

  type PanelId = 'sports' | 'school' | 'work' | 'stocks';

  let openPanel: PanelId | null = $state(null);
  // Highlight locally inside panels so comparing columns doesn't silently change the chart scrolled above.
  let highlightMode: DaylightMode = $state('pdt');

  $effect(() => {
    highlightMode = mode;
  });

  const TOGGLES: { id: PanelId; label: string }[] = [
    { id: 'sports', label: '🏒 I like sports' },
    { id: 'school', label: '👧 I have a kid' },
    { id: 'work', label: '💼 I work a 9-to-5' },
    { id: 'stocks', label: '📈 I trade stocks' },
  ];

  const SCHOOL_INSIGHTS: Record<DaylightMode, string> = {
    pdt: `Sun rises after 8:30 AM for ~${Math.round(SCHOOL_DARK_DAYS.pdt / 30.4)} months. The 1-hour shift from PST means more mornings before sunrise at this reference time.`,
    dst: 'The seasonal system moved winter sunrise an hour earlier than Pacific Time (PCT).',
    pst: 'Permanent PST has the fewest dates with sunrise after this reference time.',
  };

  const WORK_INSIGHTS: Record<DaylightMode, string> = {
    pdt: "Pacific Time (PCT)'s main benefit — evening daylight is shifted 1 hour later all year.",
    dst: 'Old system gave you evening daylight in summer but short winter days at 5 PM.',
    pst: 'PST gives the fewest evening daylight days — sunset arrives earlier every day of the year.',
  };

  const NYSE_ROWS = [
    {
      name: '🥶 Winter',
      sub: ['Nov – Mar · EST (UTC−5)', '14:30 UTC'],
      times: {
        pdt: ['7:30 AM', '1hr later than PST'],
        dst: ['6:30 AM', 'old winter time'],
        pst: ['6:30 AM', 'old winter time'],
      },
    },
    {
      name: '☀️ Summer',
      sub: ['Mar – Nov · EDT (UTC−4)', '13:30 UTC'],
      times: {
        pdt: ['6:30 AM', 'same as seasonal PDT'],
        dst: ['6:30 AM', 'same as PDT summer'],
        pst: ['5:30 AM', '1hr earlier — pre-dawn'],
      },
    },
  ] as const;

  const COLOR_CLASS: Record<DaylightMode, { school: string; work: string }> = {
    pdt: { school: 'orange', work: 'gold' },
    dst: { school: 'dst-grey', work: 'dst-grey' },
    pst: { school: 'blue', work: 'blue' },
  };
</script>

{#snippet panelModeBar(ariaLabel: string)}
  <div class="panel-mode-toggle" role="group" aria-label={ariaLabel}>
    {#each MODES as m}
      <button
        type="button"
        class="panel-mode-btn {m}"
        class:active={highlightMode === m}
        aria-pressed={highlightMode === m}
        onclick={() => (highlightMode = m)}
      >
        {MODE_INFO[m].shortButton}
      </button>
    {/each}
  </div>
{/snippet}

<div class="context-toggle-grid">
  {#each TOGGLES as item}
    <button
      type="button"
      class="sports-btn"
      class:active={openPanel === item.id}
      aria-expanded={openPanel === item.id}
      aria-controls="panel-{item.id}"
      onclick={() => (openPanel = openPanel === item.id ? null : item.id)}
    >
      {item.label}
      <span aria-hidden="true" class="chevron" class:open={openPanel === item.id}>▾</span>
    </button>
  {/each}
</div>

<!-- Sports -->
<div id="panel-sports" class="sports-panel" class:open={openPanel === 'sports'} aria-hidden={openPanel !== 'sports'} inert={openPanel !== 'sports'}>
  <div class="sports-panel-inner">
    <div class="panel-header">
      <div class="panel-title">Game Times in Vancouver</div>
      <div class="panel-subtitle">How the time system affects when you watch sports — using real winter UTC offsets.</div>
      {@render panelModeBar('Compare time systems for game times')}
    </div>
    <div class="cards-grid">
      {#each sportsData as sport}
        <div class="card">
          <div class="sport-icon">{sport.icon}</div>
          <div class="sport-league">{sport.league}</div>
          <div class="sport-context">{sport.context}</div>
          <div class="sport-source">{sport.source}</div>
          <div class="sport-times">
            {#each MODES as m}
              <div class="sport-time-row" class:active={highlightMode === m}>
                <span class="mode-pill {m}-pill">{MODE_INFO[m].pill}</span>
                <span class="sport-time-value">{sport[m]}</span>
              </div>
            {/each}
          </div>
          <div class="card-insight">{sport.takeaway}</div>
        </div>
      {/each}
    </div>
    <div class="sports-footnote">
      Illustrative winter times computed from UTC, not a fixture calendar. Winter offsets: EST = UTC−5, CET = UTC+1. PCT = UTC−7 year-round; PST and old system winter = UTC−8.
    </div>
  </div>
</div>

<!-- School mornings -->
<div id="panel-school" class="sports-panel" class:open={openPanel === 'school'} aria-hidden={openPanel !== 'school'} inert={openPanel !== 'school'}>
  <div class="sports-panel-inner">
    <div class="panel-header">
      <div class="panel-title">School Mornings &amp; Sunrise</div>
      <div class="panel-subtitle">
        An illustrative 8:30 AM reference time, not a universal school start or departure time.
        School schedules and travel times vary. This counts calendar days when the sun has not yet risen.
      </div>
      {@render panelModeBar('Compare time systems for school mornings')}
    </div>
    <div class="cards-grid">
      {#each MODES as m}
        {@const worst = WORST_SUNRISE[m]}
        <div class="card" class:card-active={highlightMode === m}>
          <div class="card-header">
            <span class="mode-pill {m}-pill">{MODE_INFO[m].seasonPill}</span>
            <span class="context-mode-label">{MODE_INFO[m].cardTitle}</span>
          </div>
          <div class="context-big-number {COLOR_CLASS[m].school}">{SCHOOL_DARK_DAYS[m]}</div>
          <div class="context-big-label">calendar days with sunrise after 8:30 AM</div>
          <div class="card-detail">
            Worst day: <strong>{MONTH_NAMES[worst.month]} {worst.day}</strong> — sunrise at
            <strong class={COLOR_CLASS[m].school}>{fmtTime(worst.sunrise)}</strong>
          </div>
          <div class="card-insight">{SCHOOL_INSIGHTS[m]}</div>
        </div>
      {/each}
    </div>
    <div class="sports-footnote">
      Counts include all 365 dates in 2026, including weekends and school holidays. Before sunrise does not mean completely dark: twilight is not modeled. Actual school times vary:
      <a onclick={onRevealSources} href="#ref-school-secondary">VSB secondary guidance</a> uses 8:40 AM, while
      <a onclick={onRevealSources} href="#ref-school-elementary">David Oppenheimer Elementary</a> lists 9:00 AM. Check your own school and travel time.
    </div>
  </div>
</div>

<!-- 9-to-5 Work -->
<div id="panel-work" class="sports-panel" class:open={openPanel === 'work'} aria-hidden={openPanel !== 'work'} inert={openPanel !== 'work'}>
  <div class="sports-panel-inner">
    <div class="panel-header">
      <div class="panel-title">Leaving Work in Daylight</div>
      <div class="panel-subtitle">Calendar days when sunset is after 5:00 PM, a reference time for the end of a typical workday.</div>
      {@render panelModeBar('Compare time systems for leaving work')}
    </div>
    <div class="cards-grid">
      {#each MODES as m}
        {@const range = WORK_DAYLIGHT_RANGE[m]}
        <div class="card" class:card-active={highlightMode === m}>
          <div class="card-header">
            <span class="mode-pill {m}-pill">{MODE_INFO[m].seasonPill}</span>
            <span class="context-mode-label">{MODE_INFO[m].cardTitle}</span>
          </div>
          <div class="context-big-number {COLOR_CLASS[m].work}">{WORK_DAYLIGHT_DAYS[m]}</div>
          <div class="context-big-label">calendar days with sunset after 5 PM</div>
          <div class="card-detail">{365 - WORK_DAYLIGHT_DAYS[m]} calendar days with sunset at or before 5 PM</div>
          {#if range.first && range.last}
            <div class="card-detail">
              Dates with sunset after 5 PM:
              <strong>{MONTH_NAMES[range.first.month]} {range.first.day}</strong> →
              <strong>{MONTH_NAMES[range.last.month]} {range.last.day}</strong>
            </div>
          {/if}
          <div class="card-insight">{WORK_INSIGHTS[m]}</div>
        </div>
      {/each}
    </div>
    <div class="sports-footnote">
      Counts cover all 365 dates in 2026, including weekends and holidays, not actual commutes. The two counts add up to 365. Sunset at or before 5 PM does not mean complete darkness: twilight and travel time are not modeled. The old system uses UTC−8 in winter and UTC−7 in summer, changing on March 8 and November 1.
    </div>
  </div>
</div>

<!-- NYSE Open -->
<div id="panel-stocks" class="sports-panel" class:open={openPanel === 'stocks'} aria-hidden={openPanel !== 'stocks'} inert={openPanel !== 'stocks'}>
  <div class="sports-panel-inner">
    <div class="panel-header">
      <div class="panel-title">NYSE Open — Vancouver Clock Time</div>
      <div class="panel-subtitle">NYSE opens at 9:30 AM ET (EST UTC−5 in winter, EDT UTC−4 in summer). What time does the bell ring on your clock in Vancouver?</div>
      {@render panelModeBar('Compare time systems for market opening')}
    </div>
    <div class="nyse-table">
      <div class="nyse-row nyse-head">
        <div>Season</div>
        {#each MODES as m}
          <div class="nyse-col"><span class="mode-pill {m}-pill">{MODE_INFO[m].pill}</span></div>
        {/each}
      </div>
      {#each NYSE_ROWS as row}
        <div class="nyse-row">
          <div class="nyse-season">
            <div class="nyse-season-name">{row.name}</div>
            {#each row.sub as line}<div class="nyse-season-sub">{line}</div>{/each}
          </div>
          {#each MODES as m}
            <div class="nyse-col nyse-time" class:nyse-active={highlightMode === m}>
              <span class="nyse-time-value">{row.times[m][0]}</span>
              <span class="nyse-time-note">{row.times[m][1]}</span>
            </div>
          {/each}
        </div>
      {/each}
    </div>
    <div class="nyse-insight">
      Under Pacific Time (PCT), NYSE opens at <strong>7:30 AM in winter</strong> — an hour later than 6:30 AM under the old system/PST. Under permanent PST, summer trading starts at <strong>5:30 AM</strong>. These comparisons assume current U.S. seasonal clock rules.
    </div>
    <div class="sports-footnote">
      NYSE open = 9:30 AM ET. EST (UTC−5) Nov–Mar; EDT (UTC−4) Mar–Nov. PCT = UTC−7 year-round; PST = UTC−8 year-round; Old system = UTC−8 winter / UTC−7 summer.
    </div>
  </div>
</div>

<style>
  .context-toggle-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 24px; }
  @media (max-width: 560px) { .context-toggle-grid { grid-template-columns: 1fr; } }

  .sports-btn {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%;
    background: var(--card-bg); border: 1px solid var(--border); border-radius: 24px;
    padding: 11px 22px; font-size: 13px; font-weight: 600; color: var(--text-muted); cursor: pointer;
    transition: border-color 0.2s ease, color 0.2s ease, background-color 0.2s ease;
  }
  .sports-btn:hover { border-color: var(--accent-gold); color: var(--text-primary); background: rgba(240, 198, 84, 0.06); }
  .sports-btn.active { border-color: var(--accent-gold); color: var(--accent-gold); background: rgba(240, 198, 84, 0.08); }
  .chevron { font-size: 14px; transition: transform 0.2s ease; flex-shrink: 0; }
  .chevron.open { transform: rotate(180deg); }

  /* Grid-row transition avoids max-height dead delay when collapsing */
  .sports-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.28s ease; }
  .sports-panel.open { grid-template-rows: 1fr; }
  .sports-panel-inner { overflow: hidden; }
  .sports-panel.open .sports-panel-inner { padding-top: 20px; }

  .panel-header { margin-bottom: 18px; }
  .panel-title { font-weight: 700; font-size: 14px; color: var(--text-primary); margin-bottom: 4px; }
  .panel-subtitle { font-size: 13px; color: var(--text-muted); line-height: 1.55; margin-bottom: 12px; }

  .panel-mode-toggle { display: flex; gap: 6px; flex-wrap: wrap; }
  .panel-mode-btn {
    font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: 20px;
    border: 1px solid var(--border); background: transparent; color: var(--text-muted); cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
  }
  .panel-mode-btn:hover { border-color: #58a6ff55; color: var(--text-primary); }
  .panel-mode-btn.active.pdt { border-color: rgba(240, 198, 84, 0.5); color: var(--accent-gold); background: rgba(240, 198, 84, 0.08); }
  .panel-mode-btn.active.dst { border-color: rgba(139, 148, 158, 0.45); color: var(--text-primary); background: rgba(139, 148, 158, 0.12); }
  .panel-mode-btn.active.pst { border-color: rgba(88, 166, 255, 0.45); color: var(--accent-blue); background: rgba(88, 166, 255, 0.08); }

  .cards-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
  .card {
    background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px;
    padding: 20px 18px 18px; display: flex; flex-direction: column; gap: 7px;
    transition: border-color 0.2s ease, background-color 0.2s ease;
  }
  .card-active { border-color: rgba(240, 198, 84, 0.4); background: rgba(240, 198, 84, 0.03); }
  .card-header { display: flex; align-items: center; gap: 8px; margin-bottom: 2px; }
  .context-mode-label { font-size: 12px; color: var(--text-muted); font-weight: 600; }

  .mode-pill {
    font-size: 12px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase;
    padding: 2px 7px; border-radius: 10px; flex-shrink: 0; min-width: 52px; text-align: center;
  }
  .pdt-pill { background: rgba(240, 198, 84, 0.15); color: var(--accent-gold); border: 1px solid rgba(240, 198, 84, 0.3); }
  .dst-pill { background: rgba(139, 148, 158, 0.12); color: #8b949e; border: 1px solid rgba(139, 148, 158, 0.25); }
  .pst-pill { background: rgba(88, 166, 255, 0.12); color: var(--accent-blue); border: 1px solid rgba(88, 166, 255, 0.25); }

  .context-big-number { font-family: 'Playfair Display', serif; font-weight: 900; font-size: clamp(36px, 5vw, 52px); line-height: 1; letter-spacing: -0.02em; }
  .gold { color: var(--accent-gold); }
  .orange { color: var(--accent-orange); }
  .blue { color: var(--accent-blue); }
  .dst-grey { color: #8b949e; }

  .context-big-label { font-size: 12px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-top: -2px; }
  .card-detail { font-size: 12px; color: var(--text-muted); line-height: 1.5; }
  .card-detail strong { color: var(--text-primary); font-weight: 600; }
  .card-detail strong.orange { color: var(--accent-orange); }
  .card-detail strong.blue { color: var(--accent-blue); }
  .card-detail strong.dst-grey { color: #8b949e; }
  .card-insight { font-size: 12px; color: var(--text-muted); line-height: 1.55; font-style: italic; margin-top: auto; padding-top: 8px; border-top: 1px solid var(--border-subtle); }

  .sport-icon { font-size: 22px; line-height: 1; }
  .sport-league { font-weight: 700; font-size: 13px; color: var(--text-primary); }
  .sport-context { font-size: 12px; color: var(--text-muted); font-style: italic; }
  .sport-source { font-size: 12px; color: var(--text-muted); padding-bottom: 6px; border-bottom: 1px solid var(--border-subtle); }
  .sport-times { display: flex; flex-direction: column; gap: 5px; }
  .sport-time-row { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px; }
  .sport-time-row.active { background: rgba(255, 255, 255, 0.05); }
  .sport-time-value { font-family: 'Playfair Display', serif; font-weight: 700; font-size: 16px; color: var(--text-primary); }
  .sport-time-row.active .sport-time-value { font-size: 18px; }

  .nyse-table { background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
  .nyse-row { display: grid; grid-template-columns: 160px 1fr 1fr 1fr; padding: 14px 16px; border-bottom: 1px solid var(--border-subtle); align-items: center; }
  .nyse-row:last-child { border-bottom: none; }
  .nyse-head { padding: 12px 16px; background: rgba(255, 255, 255, 0.02); font-size: 12px; font-weight: 600; color: var(--text-muted); }
  .nyse-season { display: flex; flex-direction: column; gap: 2px; }
  .nyse-season-name { font-weight: 700; font-size: 13px; color: var(--text-primary); }
  .nyse-season-sub { font-size: 12px; color: var(--text-muted); }
  .nyse-col { text-align: center; padding: 0 6px; }
  .nyse-time { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px; border-radius: 8px; }
  .nyse-active { background: rgba(255, 255, 255, 0.05); }
  .nyse-time-value { font-family: 'Playfair Display', serif; font-weight: 900; font-size: 20px; color: var(--text-primary); }
  .nyse-active .nyse-time-value { font-size: 22px; }
  .nyse-time-note { font-size: 12px; color: var(--text-muted); line-height: 1.3; }
  .nyse-insight {
    margin-top: 16px; padding: 14px 18px; background: rgba(240, 198, 84, 0.05);
    border: 1px solid rgba(240, 198, 84, 0.15); border-radius: 10px; font-size: 13px; color: var(--text-muted); line-height: 1.65;
  }
  .nyse-insight strong { color: var(--text-primary); font-weight: 600; }

  .sports-footnote { margin-top: 16px; font-size: 13px; color: var(--text-muted); line-height: 1.6; text-align: center; }
  .sports-footnote a { color: var(--accent-blue); text-decoration: underline; text-underline-offset: 3px; }

  @media (max-width: 768px) {
    .cards-grid { grid-template-columns: 1fr; }
    .nyse-row { grid-template-columns: 112px 1fr 1fr 1fr; padding: 12px 10px; }
    .nyse-time-value { font-size: 16px; }
    .nyse-active .nyse-time-value { font-size: 17px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .sports-btn, .chevron, .sports-panel, .panel-mode-btn, .card { transition: none; }
  }
</style>

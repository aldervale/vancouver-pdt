<script lang="ts">
  let { sourcesOpen = $bindable(false) }: { sourcesOpen?: boolean } = $props();

  type SourceItem = { id?: string; href: string; label: string; note: string };

  const FAQS = [
    {
      q: 'Why are mornings later under PCT?',
      a: 'PCT uses UTC−7 throughout the year, one hour ahead of permanent PST (UTC−8). The same sunrise and sunset therefore appear one hour later on the clock; the amount of sunlight does not change. The old system used UTC−8 in winter and UTC−7 in summer.',
    },
    {
      q: 'What data is this?',
      a: "SunCalc estimates sunrise and sunset for Vancouver (49.28°N, 123.12°W) on every date in 2026. These are full-year clock-system comparisons, not Vancouver's actual 2026 clock history. The chart intersects those estimates with your selected waking window; it does not account for weather, terrain, twilight or individual routines. See the Data & methodology link above for the assumptions.",
    },
    {
      q: 'Is this health advice?',
      a: 'No. This is an informational daylight comparison, not medical advice or a prediction of individual health outcomes. The source list provides research context; it does not establish that a clock system will cause a particular outcome for you.',
    },
  ];

  const BC_COVERAGE: SourceItem[] = [
    { href: 'https://news.gov.bc.ca/releases/2026CITZ0009-001073', label: 'Official Pacific Time (PCT) announcement', note: 'Government of B.C., September 17, 2026.' },
    { id: 'ref-bc-dst', href: 'https://www2.gov.bc.ca/gov/content/governments/celebrating-british-columbia/daylight-saving-time', label: 'Official year-round time and regional guidance', note: 'Government of B.C.' },
    { id: 'ref-nist', href: 'https://www.nist.gov/pml/time-and-frequency-division/popular-links/daylight-saving-time-dst', label: 'Current U.S. daylight saving time rules', note: 'National Institute of Standards and Technology. In 2026 the fall-back is November 1 at 2 AM local time.' },
    { href: 'https://www.cbc.ca/news/canada/british-columbia/b-c-adopting-year-round-daylight-time-9.7111657', label: 'Reactions mixed as B.C. ends time changes, adopts year-round daylight time', note: 'CBC News, Mar 2026' },
    { href: 'https://www.cbc.ca/news/canada/british-columbia/bc-permanent-daylight-saving-time-pacific-time-zone-clocks-9.7116954', label: 'March 8 is the last time most British Columbians will change their clocks', note: 'CBC News, Mar 2026' },
    { href: 'https://www.cbc.ca/news/canada/british-columbia/bc-clocks-changing-timeline-9.7112204', label: 'A timeline of how B.C. got to Pacific time year-round', note: 'CBC News, Mar 2026' },
    { href: 'https://dailyhive.com/vancouver/bc-permanent-daylight-saving-time', label: 'You are my sunshine: B.C. inches closer to permanent Daylight Saving Time', note: 'Daily Hive, Mar 2022' },
    { href: 'https://www.cbc.ca/news/canada/british-columbia/time-change-british-columbia-9.7112139', label: 'People in northeast B.C. say rest of province should consider their experience', note: 'CBC News, Mar 2026' },
  ];

  const REGIONAL_SOURCES: SourceItem[] = [
    { id: 'ref-rdek', href: 'https://engage.rdek.bc.ca/timechange', label: 'East Kootenay time change decision', note: 'Regional District of East Kootenay. Permanent mountain daylight time (UTC−6).' },
    { id: 'ref-golden', href: 'https://www.golden.ca/town-hall/news-notices/no-time-change-weekend-golden', label: 'No time change this weekend in Golden', note: 'Town of Golden, October 29, 2026. Golden and Area A stay at UTC−6.' },
    { id: 'ref-us-map', href: 'https://www.bts.gov/explore-topics-and-geography/geography/geospatial-portal/history-time-zones-and-daylight-saving', label: 'U.S. time-zone boundary map', note: 'Bureau of Transportation Statistics, National Transportation Atlas Database.' },
    { id: 'ref-abt', href: 'https://www.alberta.ca/albertas-new-time-system-abt', label: 'Alberta’s new time system (ABT)', note: 'Government of Alberta. Alberta Time is UTC−6, and clocks stay there on November 1, 2026.' },
    { id: 'ref-nwt', href: 'https://www.gov.nt.ca/en/newsroom/northwest-territories-ends-seasonal-time-change', label: 'Northwest Territories ends seasonal time change', note: 'Government of the Northwest Territories, September 23, 2026. Northwest Territories Time is UTC−6.' },
    { id: 'ref-yukon', href: 'https://yukon.ca/en/your-government/about-yukon/learn-about-yukon-standard-time', label: 'Learn about Yukon Standard Time', note: 'Government of Yukon. The Yukon stays at UTC−7.' },
    { id: 'ref-sk', href: 'https://www.saskatchewan.ca/government/municipal-administration/tools-guides-and-resources/saskatchewan-time-system', label: 'Saskatchewan time system', note: 'Government of Saskatchewan. Central Standard Time, UTC−6, year-round.' },
    { id: 'ref-us-zones', href: 'https://www.ecfr.gov/current/title-49/subtitle-A/part-71', label: 'Standard time zone boundaries, 49 CFR Part 71', note: 'U.S. Code of Federal Regulations. Used for northern Idaho, Malheur County and Alaska.' },
    { id: 'ref-creston', href: 'https://www.explorecrestonvalley.com/time-zone', label: 'Time zone in the Creston Valley', note: 'Creston Valley. Creston keeps mountain standard time, UTC−7, year-round.' },
    { id: 'ref-map', href: 'https://www.naturalearthdata.com/', label: 'Natural Earth 1:50m cultural vectors', note: 'public-domain provincial and state outlines.' },
  ];

  const SCIENCE_SOURCES: SourceItem[] = [
    { href: 'https://www.cnrc.canada.ca/en/certifications-evaluations-standards/canadas-official-time/when-do-seasons-start', label: 'When do the seasons start?', note: 'National Research Council Canada. The 2026 December solstice is December 21 at 20:50 UTC (12:50 PM PST / 1:50 PM PCT).' },
    { href: 'https://www.cbc.ca/news/canada/bc-daylight-saving-health-concerns-9.7114947', label: "'Scientifically not a good idea,' says researcher — health concerns over permanent PDT", note: 'CBC News, Mar 2026' },
    { href: 'https://www.cbc.ca/news/canada/daylight-saving-time-canada-9.7113377', label: 'B.C. is moving to permanent daylight time. Could your province be next?', note: 'CBC News, Mar 2026' },
    { href: 'https://www.cbc.ca/news/canada/london/should-ontario-follow-bc-daylight-savings-9.7113343', label: 'B.C. is scrapping time changes. Should Ontario be next?', note: 'CBC News, Mar 2026' },
    { id: 'ref-sleep', href: 'https://pubmed.ncbi.nlm.nih.gov/25979095/', label: "Adverse effects of daylight saving time on adolescents' sleep and vigilance", note: 'Medina et al., Journal of Clinical Sleep Medicine, 2015.' },
    { id: 'ref-crashes', href: 'https://pubmed.ncbi.nlm.nih.gov/32008905/', label: 'A chronobiological evaluation of the acute effects of daylight saving time on traffic accident risk', note: 'Fritz et al., Current Biology, 2020. Observational spring-transition findings, not all transitions.' },
    { id: 'ref-heart', href: 'https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2838653', label: 'Daylight saving time and acute myocardial infarction', note: 'JAMA Network Open, 2025. A large study found no significant association.' },
    { id: 'ref-aasm', href: 'https://pubmed.ncbi.nlm.nih.gov/37904574/', label: 'Permanent standard time is the optimal choice for health and safety', note: 'American Academy of Sleep Medicine position statement, 2024.' },
    { id: 'ref-school-secondary', href: 'https://www.vsb.bc.ca/preparing-for-grade-8-what-to-know-during-the-grade-7-year', label: 'Preparing for Grade 8: what to know during the Grade 7 year', note: 'Vancouver School Board. Secondary guidance lists an 8:40 AM start.' },
    { id: 'ref-school-elementary', href: 'https://www.vsb.bc.ca/david-oppenheimer/school-policies-and-procedures', label: 'School policies and procedures', note: 'David Oppenheimer Elementary. Its schedule lists a 9:00 AM start.' },
  ];
</script>

{#snippet sourceList(title: string, items: SourceItem[])}
  <div class="references-col-label">{title}</div>
  <ul class="references-list">
    {#each items as item}
      <li id={item.id}>
        <a href={item.href} target="_blank" rel="noopener">{item.label}</a> — {item.note}
      </li>
    {/each}
  </ul>
{/snippet}

<footer>
  <div class="about-project">
    <strong>About BC Daylight</strong>
    <p>
      An independent, open-source comparison of Vancouver daylight under three clock systems. Created by Adam Stuckert.
      <a href="https://github.com/aldervale/vancouver-pdt" target="_blank" rel="noopener">Source code &amp; feedback</a> ·
      <a href="https://github.com/aldervale/vancouver-pdt/blob/master/README.md#data--methodology" target="_blank" rel="noopener">Data &amp; methodology</a>.
    </p>
    <p>Model year: 2026 · Site update: <time datetime="2026-10-28">October 28, 2026</time>.</p>
  </div>

  <section class="faq-section" aria-labelledby="faq-heading">
    <h2 id="faq-heading">Frequently asked questions</h2>
    {#each FAQS as faq}
      <details>
        <summary>{faq.q}</summary>
        <p>{faq.a}</p>
      </details>
    {/each}
  </section>

  <details class="references-section" bind:open={sourcesOpen}>
    <summary class="references-title">Sources</summary>
    <div class="references-grid">
      <div>
        {@render sourceList('B.C. Coverage', BC_COVERAGE)}
        {@render sourceList('Regional clocks', REGIONAL_SOURCES)}
      </div>
      <div>
        {@render sourceList('Science & School Sources', SCIENCE_SOURCES)}
      </div>
    </div>
  </details>

  <div class="footer-credit">
    Sunrise/sunset computed with <a href="https://github.com/mourner/suncalc" target="_blank" rel="noopener">SunCalc</a>
    for Vancouver (49.28°N, 123.12°W), daily values for 2026. Waking window is user-configurable above.
    Vancouver's transition to year-round UTC−7 began March 8, 2026.
    The <a href="https://news.gov.bc.ca/releases/2026CITZ0009-001073" target="_blank" rel="noopener">September 17 provincial announcement</a> introduced the PCT abbreviation for Pacific Time, replacing seasonal PST/PDT in applicable regions.
    Vancouver used PST until the March 8 clock change, including January and February. PCT is a public time-standard name, not an IANA time-zone identifier.
    Local mountain-time arrangements differ; see the province's <a href="https://www2.gov.bc.ca/gov/content/governments/celebrating-british-columbia/daylight-saving-time" target="_blank" rel="noopener">regional guidance</a> and the <a href="#regional-clocks">before-and-after clock map</a>.
    Under <a href="https://www.nist.gov/pml/time-and-frequency-division/popular-links/daylight-saving-time-dst" target="_blank" rel="noopener">current U.S. clock rules</a>, Vancouver is one hour ahead of <a href="#regional-clocks">Seattle</a> after the November 1 fall-back and aligned during U.S. daylight time.
    Later evening light means later winter sunrises, not an established health advantage over permanent standard time.
  </div>
</footer>

<style>
  footer {
    margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--border-subtle);
    color: var(--text-muted); font-size: 12px; line-height: 1.7;
  }
  footer a { color: var(--accent-blue); text-decoration: none; }
  footer a:hover { text-decoration: underline; }

  .about-project { margin-bottom: 24px; font-size: 14px; }
  .about-project strong { color: var(--text-primary); }
  .about-project p { margin-top: 8px; }

  .faq-section { margin: 24px 0; }
  .faq-section h2 { font-size: 18px; margin: 0 0 10px; color: var(--text-primary); }
  .faq-section details { border-bottom: 1px solid var(--border); padding: 12px 0; }
  .faq-section summary, .references-title { cursor: pointer; color: var(--text-primary); font-weight: 600; font-size: 14px; }
  .faq-section p { max-width: 75ch; font-size: 13px; margin: 10px 0 0; }

  .references-section { margin-bottom: 24px; padding-bottom: 20px; border-bottom: 1px solid var(--border-subtle); }
  .references-title { font-size: 12px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: var(--text-muted); margin-bottom: 16px; }
  .references-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  @media (max-width: 640px) { .references-grid { grid-template-columns: 1fr; } }

  .references-col-label { font-size: 12px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: var(--text-muted); margin-bottom: 10px; }
  .references-list + .references-col-label { margin-top: 22px; }
  .references-list { list-style: none; display: flex; flex-direction: column; gap: 8px; }
  .references-list li { font-size: 13px; color: var(--text-muted); line-height: 1.55; scroll-margin-top: 24px; }
  .references-list li:target { outline: 2px solid var(--accent-gold); outline-offset: 6px; }

  .footer-credit { font-size: 13px; color: var(--text-muted); line-height: 1.7; }
</style>

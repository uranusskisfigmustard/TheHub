Warden.define('reference', (app) => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    );
  }

  const CATEGORIES = [
    {
      key: 'campaign',
      title: 'Campaign Rules',
      description: 'Rules that follow the PCs wherever the campaign goes.',
      sections: [
        {
          status: 'CURRENT',
          title: 'Survival & Damage',
          items: [
            ['Impenetrable Wounds', ['Damage does not carry over after you receive a Wound.']],
            [
              'Resolve',
              [
                'At the start of each session, each PC gains 1 Resolve.',
                'Spend Resolve to reroll any roll you make.',
                'Unused Resolve is lost at the end of the session. Resolve does not accumulate.',
              ],
            ],
            [
              'Heroic Action on Going Down',
              [
                'When a Death Save is made for your PC and the result is still hidden, you may take one final action before the Death Save is revealed.',
                'The action must delay or stall an immediate threat, or help or support another character.',
                'Resolve the action normally if meaningful uncertainty remains.',
                'The action cannot prevent, alter, reroll, or reveal the Death Save. It does not keep your PC active beyond this one action.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Roleplay Resolution',
          items: [
            [
              'Social Exchanges',
              [
                'Ordinary social exchanges are handled through conversation and established fiction, not a generic social Check.',
                'You may lie without making a Check.',
                'What an NPC accepts, doubts, remembers, or later discovers depends on what was said, what they know, available evidence, circumstances, and later events.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Recovery & Training',
          items: [
            [
              'Injury Recovery',
              [
                'An injury does not disappear when Health is restored.',
                'After competent ordinary treatment, its listed mechanical penalty remains through one full subsequent session.',
                'If recovery stays uncomplicated, the penalty ends after the following downtime and the associated Wound clears at about four in-game weeks from the injury.',
                'During recovery, a Critical Failure on a strenuous action that directly loads the injured body part causes 1d5 Health and delays recovery by one downtime interval.',
                'Ordinary failure does not automatically reinjure you; critical failure does. More severe injuries, complications, and specialist procedures may use different recovery terms.',
              ],
            ],
            [
              'Rapid Skill Learning',
              [
                'Permanent Skill training is measured in completed sessions: Trained 3, Expert 5, Master 10.',
                'You may have one permanent Skill-training project active at a time.',
                'Prerequisite Skills and normal material requirements still apply.',
                'Training does not remove your character from play.',
              ],
            ],
          ],
        },
      ],
    },
    {
      key: 'inworld',
      title: 'In-World Rules',
      description:
        'Systems the PCs encounter through work, money, housing, access, equipment, medicine, and ownership.',
      sections: [
        {
          status: 'CURRENT',
          title: 'Work & Mission Board',
          items: [
            [
              'Requirement Levels',
              [
                '<strong>OPEN</strong> — Ordinary access and assignment conditions are enough. Listed Skills are useful, not prerequisites.',
                '<strong>PREFERRED</strong> — The employer prefers the listed competence, but relevant experience, adjacent Skills, reputation, sponsorship, or equivalent standing may be accepted.',
                '<strong>REQUIRED</strong> — The contracted team must cover the stated professional qualification for the responsible work. If the contract allows it, a qualified partner or subcontractor may cover the requirement.',
                '<strong>REGULATED</strong> — The responsible role requires the stated formal license, certification, credential, or valid temporary authorization. A related Skill alone is not enough.',
              ],
            ],
            [
              'Other Posting Terms',
              [
                '<strong>GOOD FIT</strong> — Skills likely to be useful on the job. This is guidance, not a requirement.',
                '<strong>PREFERRED SKILLS</strong> — Skills the employer would like the crew to have.',
                '<strong>REQUIRED SKILLS</strong> — Skills the posting actually requires.',
                '<strong>+1 Stress</strong> — The listed work carries the stated +1 Stress cost when this appears on the posting.',
              ],
            ],
            [
              'Work Type',
              [
                '<strong>Routine Shift / Filler</strong> — Short, ordinary work with limited scope.',
                '<strong>Short Skilled Contract</strong> — A bounded job that calls for specific useful competence.',
                '<strong>Substantial Local Contract</strong> — A larger local job with multiple meaningful tasks or responsibilities.',
                '<strong>Hazardous / Specialist Local Mission</strong> — Local work involving significant hazard, specialist responsibility, or both.',
                '<strong>Urgent / Exceptional Response</strong> — Time-sensitive or exceptional work where delay or failure carries unusually serious consequences.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Qualifications & Access',
          items: [
            [
              'Professional Qualifications',
              [
                'Professional standing is not a Mothership Skill.',
                'A standing covers only its recognized endorsements or scopes. Holding the broader standing does not grant every endorsement under it.',
                'Standing does not automatically grant a license, weapons authority, detention authority, work-floor access, equipment release, cargo custody, shipboard authority, or another separately controlled privilege.',
              ],
            ],
            [
              'Cross-District Work Eligibility',
              [
                'Cross-District Work Eligibility allows ordinary cross-district movement and named work where the receiving district or worksite permits it.',
                'It is not universal access.',
                'It does not automatically grant docks, operational vessels, controlled freight, armories, detention areas, outbound travel, or unrelated employer work floors.',
                'Identity, work eligibility, professional standing, licenses, assignment authority, and physical access are separate.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Housing & Rest',
          items: [
            [
              'Tier 0 — Unsafe or Disrupted Shelter',
              [
                'Disadvantage on the Rest Save.',
                'On a successful Save, reduce the rolled Stress recovery by 1, minimum 1.',
                'Meaningful rest may be impossible during active danger.',
              ],
            ],
            [
              'Tier 1 — Barracks',
              [
                'Shared open-bay or bunk-room sleeping with limited storage and primarily shared daily facilities.',
                'Disadvantage on the Rest Save.',
                'Normal rolled Stress recovery on a successful Save.',
              ],
            ],
            [
              'Tier 2 — Dorm-Style Secure Basic Quarters',
              [
                'Assigned individual or paired sleeping rooms inside a shared housing block, with shared daily facilities and common space.',
                'Normal Rest Save and normal Stress recovery.',
                'C-17 is currently Tier 2.',
              ],
            ],
            [
              'Tier 3 — Comfortable Private Quarters',
              [
                'Self-contained apartment-scale housing with private food-prep space and a private toilet/washbasin. Some facilities may still be shared.',
                'Advantage on the Rest Save.',
                'Normal rolled Stress recovery, minimum 2.',
              ],
            ],
            [
              'Tier 4 — High-Quality Restorative Quarters',
              ['Advantage on the Rest Save.', 'Normal rolled Stress recovery +1, minimum 2.'],
            ],
            [
              'Rest Quality Limits',
              [
                'Rest Quality changes routine Stress recovery only.',
                'It does not replace Shore Leave, medical treatment, trauma recovery, Health recovery, or Wound treatment.',
                'Current C-17 support costs 300cr per PC per week.',
                'Other housing prices, vacancies, deposits, guarantees, and property terms depend on the actual property.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Money, Debt & Purchases',
          items: [
            [
              'Recovery Debt',
              [
                'Mandatory withholding is 40% while your recovery-debt balance is above 12,000cr.',
                'At 12,000cr or less, withholding falls to 25%. At 6,000cr or less, it falls to 10%.',
                'Recovery-debt interest is 1% per qualifying four-week interval while the qualifying balance remains above 12,000cr. Interest does not compound.',
                'Payments apply to principal first. Accrued interest is paid after principal reaches zero.',
                'You may make an Additional Payment at any time without penalty.',
                'Recovery debt, medical debt, fines, liens, equipment liability, and private loans are separate obligations.',
                'Recovery debt alone does not remove emergency care, public transit, ordinary civic access, job seeking, or the right to dispute an incorrect charge.',
              ],
            ],
            [
              'Cash Advances & Purchases',
              [
                'Classifieds purchases are cash-on-hand unless the listing says otherwise.',
                'Seller financing or an automatic purchase shortfall is not assumed.',
                'A permitted Cash Advance is a separate transaction taken before a purchase.',
                'A Cash Advance increases recovery-debt principal and Personal Balance by the same amount. The purchase then spends that cash normally.',
                'Borrowing, purchase, repair, certification, installation, and legal authorization are separate events.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Downtime & Extra Work',
          items: [
            [
              'Downtime',
              [
                'Campaign time normally advances with real time between sessions unless the fiction changes it.',
                'Downtime can be spent on ordinary work, training, treatment, recovery, investigation, faction service, equipment work, or other projects.',
                'Time spent on a project normally cannot also be ordinary paid work unless that activity is itself paid.',
                'Ordinary Hub employment pays 50% of the normal Skill-derived monthly salary.',
                'Mission pay and ordinary wages are separate. Living costs are charged once per elapsed week, not once per income source.',
              ],
            ],
            [
              'Overtime & Weekend Work',
              [
                '<strong>Weekday OT:</strong> up to 4 hours after a normal workday. A full 4-hour block pays one ordinary daily wage and adds +1 Extra-Work Load.',
                '<strong>Weekend shift:</strong> 8 hours at 2× the ordinary daily wage and adds +2 Extra-Work Load.',
                '<strong>Exceptional weekend extension:</strong> up to 4 additional hours at 4× the ordinary hourly wage and adds +1 Extra-Work Load. A full extension pays two ordinary daily wages; a full 12-hour weekend day pays four ordinary daily wages total.',
              ],
            ],
            [
              'Extra-Work Load',
              [
                '<strong>0–1:</strong> No consequence.',
                '<strong>2–3:</strong> +1 Stress.',
                '<strong>4–5:</strong> +1 Stress and Disadvantage on the next Rest Save.',
                '<strong>6+:</strong> +2 Stress and Disadvantage on the next Rest Save.',
                'One full nonworking recovery day before the next mission removes the Rest Save Disadvantage, but not Stress already gained.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Reputation & Equipment',
          items: [
            [
              'Reputation Evidence',
              [
                'Reputation evidence is institution-specific.',
                'The tracked dimensions are Reliability, Safety, Worker Fairness, Discretion, and Legal / Commercial.',
                'Evidence states are Concern, Unproven, Demonstrated, Trusted, and Exceptional.',
                'These are evidence states, not universal roll bonuses.',
                'Good evidence can support eligibility, introductions, trust, or better terms. It does not automatically grant credentials, money, equipment, housing, or access.',
              ],
            ],
            [
              'Equipment Access',
              [
                'Stock, permission to purchase, and permission to carry or use are separate.',
                'A Skill does not automatically grant a certification, license, work order, controlled-route access, district access, dock access, shipboard role, weapons permit, or equipment ownership.',
                'Routine living essentials are covered by living costs unless scarcity makes them consequential.',
                'Consumables are tracked when they are meaningfully used, lost, damaged, contaminated, or depleted.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Restorative Prosthetics — Grades 0–3',
          items: [
            [
              'Current Player-Facing Boundary',
              [
                'Grades 0–3 are restorative or adaptive systems.',
                'They use 0 cyberware slots and normally do not use the cybermod malfunction table when installed and maintained through legitimate care.',
                'Restorative prosthetics restore or approximate ordinary human capability rather than granting a broad bonus.',
                'Exact capabilities, surgery, rehabilitation, cost, and limitations are item-specific.',
                'Grade 4+ augmentation rules are not part of the current player reference.',
              ],
            ],
          ],
        },
        {
          status: 'CURRENT',
          title: 'Productive Assets — Basic Rule',
          items: [
            [
              'Ownership & Productivity',
              [
                'Recovering, inspecting, or repairing something does not by itself make it yours.',
                'A Productive Asset normally needs lawful title or acquisition, rehabilitation or certification where required, and productive placement or an operator before it provides a durable benefit.',
                'An asset you own can still be incomplete, nonfunctional, uncertified, or nonproductive.',
              ],
            ],
          ],
        },
        {
          status: 'NEXT',
          title: 'Productive Asset Operation & Disposition',
          items: [
            [
              'Publish when acquisition becomes an active choice or occurs',
              [
                'Rehabilitation or activation.',
                'Required inspection or certification.',
                'Operator or placement arrangements.',
                'Operating costs and responsibilities.',
                'Distributions, offsets, or other benefits once the asset is actually productive.',
                'Lawful sale, transfer, cannibalization, or liquidation.',
                'Asset-specific terms are disclosed when known. Hidden valuation formulas and internal economic bands remain Warden-only.',
              ],
            ],
          ],
        },
        {
          status: 'NEXT',
          title: 'Grade 3 Prosthetic Treatment, Financing & Recovery',
          items: [
            [
              'Publish when Prudence begins seriously evaluating, financing, or scheduling the known Grade 3 restorative option',
              [
                'The exact prosthesis and what function it restores.',
                'Price and any disclosed financing or service-credit options.',
                'Provider and procedure requirements.',
                'Surgery and rehabilitation time.',
                'Temporary recovery restrictions.',
                'Interaction with existing treatment where applicable.',
                'Do not publish Grade 4+ augmentation rules merely because a Grade 3 restorative option is available.',
              ],
            ],
          ],
        },
      ],
    },
  ];

  function renderSection(section) {
    const items = section.items
      .map(
        ([title, paras]) =>
          `<div class="wc-ref-item"><h4>${esc(title)}</h4>${paras.map((p) => `<p>${p}</p>`).join('')}</div>`,
      )
      .join('');
    return `<section class="wc-ref-section" data-ref-status="${section.status}">
    <button type="button" class="wc-ref-toggle" aria-expanded="false">
      <span class="wc-ref-toggle-main"><span class="wc-ref-arrow">▸</span><span class="wc-ref-section-title">${esc(section.title)}</span></span>
      <span class="wc-ref-status ${section.status === 'NEXT' ? 'next' : ''}">${section.status === 'NEXT' ? 'Next' : 'Current'}</span>
    </button>
    <div class="wc-ref-body">${items}</div>
  </section>`;
  }

  function renderCategory(category) {
    const current = category.sections
      .filter((s) => s.status === 'CURRENT')
      .map(renderSection)
      .join('');
    const next = category.sections.filter((s) => s.status === 'NEXT');
    const nextBlock = next.length
      ? `<div class="wc-ref-next-divider">Next — Hold Until the Choice Becomes Active</div>
       <div class="wc-ref-next-note">These entries are queued for later player publication and are not part of the initial release.</div>
       ${next.map(renderSection).join('')}`
      : '';
    return `<div class="wc-ref-category ${category.key === 'campaign' ? '' : 'hidden'}" data-ref-category="${category.key}">
    <div class="wc-ref-category-note">${esc(category.description)}</div>
    ${current}${nextBlock}
  </div>`;
  }

  function bindSectionToggles(panel) {
    panel.querySelectorAll('.wc-ref-toggle').forEach((btn) =>
      btn.addEventListener('click', () => {
        const section = btn.closest('.wc-ref-section');
        const open = !section.classList.contains('open');
        section.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        const arrow = btn.querySelector('.wc-ref-arrow');
        if (arrow) arrow.textContent = open ? '▾' : '▸';
      }),
    );
  }

  function selectCategory(panel, key) {
    panel
      .querySelectorAll('[data-ref-category]')
      .forEach((el) => el.classList.toggle('hidden', el.dataset.refCategory !== key));
    panel.querySelectorAll('[data-ref-tab]').forEach((btn) => {
      const active = btn.dataset.refTab === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function installPanel() {
    if ($('playerReferencePreview')) return;
    const consoleEl = $('console');
    if (!consoleEl) return;
    const panel = document.createElement('section');
    panel.id = 'playerReferencePreview';
    panel.className = 'panel wc-workspace-hidden';
    panel.dataset.workspaces = 'reference';
    panel.innerHTML = `
    <div class="wc-ref-head">
      <div>
        <div class="wc-ref-kicker">Warden-Only Approval Preview</div>
        <h2>Player Reference Preview</h2>
        <div class="wc-ref-note">Proposed player-facing wording. Nothing on this screen is exposed through the player console. Campaign Rules apply wherever the PCs are. In-World Rules cover systems the characters encounter through play.</div>
      </div>
    </div>
    <div class="wc-ref-tabs" role="tablist" aria-label="Player reference categories">
      ${CATEGORIES.map((c) => `<button type="button" class="wc-ref-tab ${c.key === 'campaign' ? 'active' : ''}" data-ref-tab="${c.key}" role="tab" aria-selected="${c.key === 'campaign' ? 'true' : 'false'}">${esc(c.title)}</button>`).join('')}
    </div>
    ${CATEGORIES.map(renderCategory).join('')}`;
    consoleEl.appendChild(panel);
    panel
      .querySelectorAll('[data-ref-tab]')
      .forEach((btn) => btn.addEventListener('click', () => selectCategory(panel, btn.dataset.refTab)));
    bindSectionToggles(panel);
  }

  installPanel();
});

Warden.define('seed', (app) => {
  'use strict';

  const LOCAL_KEY = 'mothership_hub_player_reference_working_v1';
  const SEED_VERSION = '20260918a';
  const GROUPS = [
    'Survival & Core Play',
    'Recovery & Advancement',
    'Jobs & Downtime',
    'Housing & Money',
    'Prosthetics & Cybernetics',
  ];

  const p = (text) => ({ type: 'paragraph', text });
  const t = (headers, rows) => ({ type: 'table', headers, rows });

  const data = [
    {
      key: 'player-reference',
      title: 'Player Reference',
      description: '',
      sections: [
        {
          status: 'CURRENT',
          title: 'Survival & Core Play',
          items: [
            {
              title: 'Resolve',
              blocks: [
                p(
                  'Each session: <strong>1 Resolve</strong>. Spend it to reroll one of your rolls; unused Resolve expires at session end.',
                ),
              ],
            },
            {
              title: 'Social Exchanges',
              blocks: [
                p(
                  'No social Checks. Lies need no Check. NPCs react to what is said, what they know, evidence, and later discoveries.',
                ),
              ],
            },
            { title: 'Impenetrable Wounds', blocks: [p('Damage does not carry over past a Wound.')] },
            {
              title: 'Heroic Action on Going Down',
              blocks: [
                p(
                  'Before your hidden Death Save is revealed, take one final action to delay a threat or help another character. If possible, it succeeds without a roll. Then your PC is no longer active.',
                ),
              ],
            },
          ],
        },
        {
          status: 'CURRENT',
          title: 'Recovery & Advancement',
          items: [
            {
              title: 'Injury Recovery',
              blocks: [
                p(
                  'Health recovery does not remove injuries. With treatment and downtime: <strong>Broken → Healing → Recovered.</strong>',
                ),
                p('- <strong>Broken:</strong> Penalty through the first full session.'),
                p(
                  '- <strong>Healing:</strong> No penalty. Critical Failure while strenuously loading the injury → Broken.',
                ),
                p(
                  '- <strong>Recovered:</strong> After one full Healing session without regression, the Wound and penalty end.',
                ),
                p('Severe injuries, complications, or specialist procedures may differ.'),
              ],
            },
            {
              title: 'Rapid Skill Learning',
              blocks: [
                t(
                  ['Skill Level', 'Training Time', 'Material Cost'],
                  [
                    ['Trained', '3 sessions', '10,000cr'],
                    ['Expert', '5 sessions', '50,000cr'],
                    ['Master', '10 sessions', '200,000cr'],
                  ],
                ),
                p('- One Skill at a time.'),
                p('- Prerequisites apply.'),
                p('- Training continues during play.'),
              ],
            },
            {
              title: 'One-Time Advancement',
              blocks: [
                p(
                  "After PC's <strong>first session:</strong> <strong>+10 to one Stat or Save.</strong> Once per character.",
                ),
              ],
            },
          ],
        },
        {
          status: 'CURRENT',
          title: 'Jobs & Downtime',
          items: [
            {
              title: 'Requirement Levels',
              blocks: [
                p(
                  '- <strong>PREFERRED</strong> — Related experience/Skills, reputation, sponsorship, or equivalent standing may qualify.',
                ),
                p(
                  '- <strong>REQUIRED</strong> — Team must cover the listed professional qualification; qualified partner/subcontractor may satisfy it if allowed.',
                ),
                p(
                  '- <strong>REGULATED</strong> — Responsible role requires the listed license, certification, credential, or temporary authorization; Skill alone is insufficient.',
                ),
                p('- <strong>+1 Stress</strong> — Adds +1 Stress.'),
              ],
            },
            {
              title: 'Qualifications & Access',
              blocks: [
                p('- <strong>Skills</strong> — What you know.'),
                p(
                  '- <strong>Professional qualifications</strong> — Recognized work standing; grants no Skills.',
                ),
                p(
                  '- <strong>Licenses & credentials</strong> — Formal regulated-work/authority permission; separate from Skills/qualifications.',
                ),
                p(
                  '- <strong>Assignment authorization</strong> — Temporary permission for a specific site/system/vessel/custody role/action.',
                ),
              ],
            },
            {
              title: 'Downtime',
              blocks: [
                p(
                  'Downtime: work, train, recover, investigate, serve factions, maintain equipment, or pursue projects. Projects unpaid unless stated. <strong>Hub employment:</strong> 50% of normal Skill-derived monthly salary. Mission pay separate; living costs weekly.',
                ),
              ],
            },
            {
              title: 'Overtime & Weekend Work',
              blocks: [
                t(
                  ['Work', 'Time', 'Pay', 'Load'],
                  [
                    ['Weekday OT', '≤4h', '4h = 1 daily wage', '+1'],
                    ['Weekend shift', '8h', '2 daily wages', '+2'],
                    ['Extension', '≤4h', '4× hourly wage', '+1'],
                  ],
                ),
                p('<strong>12-hour weekend day: 4 daily wages total.</strong>'),
              ],
            },
            {
              title: 'Extra-Work Load',
              blocks: [
                t(
                  ['Load', 'Consequence'],
                  [
                    ['0–1', 'None'],
                    ['2–3', '+1 Stress'],
                    ['4–5', '+1 Stress and Rest Save <strong>[-]</strong>'],
                    ['6+', '+2 Stress and Rest Save <strong>[-]</strong>'],
                  ],
                ),
                p(
                  'One full <strong>nonworking day</strong> before the next mission removes Rest Save <strong>[-]</strong>; Stress remains.',
                ),
              ],
            },
          ],
        },
        {
          status: 'CURRENT',
          title: 'Housing & Money',
          items: [
            {
              title: 'Housing & Rest',
              blocks: [
                t(
                  ['Tier', 'Housing', 'Rent', 'Rest', 'Move-In'],
                  [
                    ['0', 'Unsafe / Disrupted', '150cr/PC', '<strong>[-]</strong>; recovery −1, min 1', ''],
                    ['1', 'Barracks', '225cr/PC', '<strong>[-]</strong>; normal recovery', ''],
                    ['2', 'Dormitories', '300cr/PC', 'Normal', ''],
                    ['3', 'Apartment', '400cr/PC', '<strong>[+]</strong>; recovery min 2', '3,500cr'],
                    ['4', 'Penthouse', '500cr/PC', '<strong>[+]</strong>; recovery +1, min 2', '5,000cr'],
                  ],
                ),
              ],
            },
            {
              title: 'Rest Limits',
              blocks: [
                p(
                  'Downtime rest requires a Rest Save. Rest quality affects Stress recovery only; it does not replace Shore Leave, treatment, Health recovery, or Wound treatment.',
                ),
              ],
            },
            {
              title: 'Recovery Debt',
              blocks: [
                t(
                  ['Recovery-debt balance', 'Mandatory withholding', 'Interest'],
                  [
                    ['Above 12,000cr', '40%', '1% every four weeks'],
                    ['6,001–12,000cr', '25%', 'None'],
                    ['6,000cr or less', '10%', 'None'],
                  ],
                ),
                p(
                  '<strong>Payments:</strong> principal first, then accrued interest. <strong>Additional Payments:</strong> no penalty.',
                ),
              ],
            },
            {
              title: 'Cash Advances & Purchases',
              blocks: [
                p(
                  'Purchases use Personal Balance. <strong>Cash Advance:</strong> add the same amount to recovery debt and Personal Balance. <strong>Classifieds:</strong> cash-on-hand unless stated.',
                ),
              ],
            },
          ],
        },
        {
          status: 'CURRENT',
          title: 'Prosthetics & Cybernetics',
          items: [
            {
              title: 'Grade Overview',
              blocks: [
                t(
                  ['Grade', 'Category', 'Cyberware Slots', 'Function'],
                  [
                    ['0', 'Rehabilitation & Adaptation', '0', 'Non-implant support.'],
                    ['1', 'Conventional Prosthetic', '0', 'Restores routine function.'],
                    ['2', 'Advanced Functional Prosthetic', '0', 'Improved function within human limits.'],
                    [
                      '3',
                      'Integrated Neuroprosthetic',
                      '0',
                      'Near-natural control, implantation, or sensory feedback.',
                    ],
                    ['4', 'Low-Grade Cybernetic', '1', 'Narrow or limited enhanced capability.'],
                    ['5+', 'Restricted / Specialist Cybernetic', 'Unknown', 'Restricted.'],
                  ],
                ),
              ],
            },
            {
              title: 'Slots, Prices & Installation',
              blocks: [
                p('<strong>Slots:</strong> Grades 0–3 = 0; Grade 4 as listed.'),
                p('Prices exclude care, surgery, rehab, licensing, components, and provider fees.'),
                p(
                  'Grade 0–3 restorative limb surgery/fitting: <strong>20% of hardware</strong> unless quoted otherwise.',
                ),
              ],
            },
            {
              title: 'Grade 0 — Rehabilitation & Adaptation',
              blocks: [
                t(
                  ['Item', 'Price', 'Function'],
                  [
                    ['Mobility Aid', '50–250cr', 'Cane, crutch, walker, frame, or similar aid.'],
                    ['Powered Mobility Chair', '750cr', 'Powered mobility with limited cargo.'],
                    ['Adaptive Tool Harness', '150cr', 'Operates one ordinary tool without using a hand.'],
                    ['Workplace Adaptation Kit', '300cr', 'Adapts a work area for an impairment.'],
                  ],
                ),
              ],
            },
            {
              title: 'Grade 1 — Conventional Prosthetics',
              blocks: [
                t(
                  ['Item', 'Price', 'Function'],
                  [
                    [
                      'Conventional Prosthetic Limb',
                      '2,000cr',
                      'Routine limb function; recorded limitation.',
                    ],
                    [
                      'Passive Prosthetic Hand',
                      '1,000cr',
                      'Appearance, bracing, carrying, stabilization; no independent manipulation.',
                    ],
                    ['Mechanical Work Arm', '2,000cr', 'Body-powered work grip; no fine touch.'],
                    ['Prosthetic Organ', '20,000cr', 'Replaces organ function; no enhancement.'],
                  ],
                ),
              ],
            },
            {
              title: 'Grade 2 — Advanced Functional Prosthetics',
              blocks: [
                t(
                  ['Item', 'Price', 'Function'],
                  [
                    ['Myoelectric Multi-Grip Arm', '8,000cr', 'Near-normal powered grip/tool use.'],
                    ['Microprocessor Leg', '10,000cr', 'Improved gait/stability/movement.'],
                    ['Smart Socket Upgrade', '2,500cr', 'Improves fit for extended use.'],
                    [
                      'Specialized Attachment',
                      '500–1,500cr',
                      'Task-specific: climbing hand, magnetic foot, running blade, or precision gripper.',
                    ],
                    ['Powered Sensory Prosthesis', '12,000cr', 'Ordinary sight/hearing; no enhanced modes.'],
                  ],
                ),
              ],
            },
            {
              title: 'Grade 3 — Integrated Neuroprosthetics',
              blocks: [
                t(
                  ['Item', 'Price', 'Function'],
                  [
                    [
                      'Bone-Anchored Limb Interface',
                      '20,000cr',
                      'Implanted mount; no socket limits; compatible quick-change limbs.',
                    ],
                    [
                      'Neural Control Interface',
                      '35,000cr',
                      'Near-natural control; no Strength/Speed increase.',
                    ],
                    ['Limited Sensory Feedback', '25,000cr', 'Pressure/position awareness.'],
                    [
                      'Integrated Sensory Replacement',
                      '50,000cr',
                      'Near-natural sight/hearing; no external battery.',
                    ],
                    ['Credential Implant', '250cr', 'Cryptographic identity/permission key.'],
                    [
                      'Emergency Vascular Port',
                      '2,500cr',
                      'Sterile vascular access for treatment, medication, sampling, or monitoring.',
                    ],
                    [
                      'Occupational Joint Reinforcement',
                      '4,000cr per joint',
                      'Restores work motion impaired by joint damage.',
                    ],
                    [
                      'Occupational Exposure Monitor',
                      '1,000cr',
                      'Radiation/toxin/oxygen/pressure/temperature monitor.',
                    ],
                    [
                      'Fine-Motor Stabilizer',
                      '8,000cr',
                      'Restores fine control impaired by tremor, nerve damage, medication, or vibration.',
                    ],
                  ],
                ),
              ],
            },
            {
              title: 'Grade 4 — Low-Grade Cybernetics',
              blocks: [
                t(
                  ['Item', 'Price', 'Slots', 'Function'],
                  [
                    ['Loudmouth', '500cr', '1', 'Amplified voice through industrial noise/large spaces.'],
                    [
                      'Terminal Jack',
                      '750cr',
                      '1',
                      'Physical link to compatible computers/machinery; no credential/security bypass.',
                    ],
                    [
                      'Fangs',
                      '2,000cr',
                      '1',
                      'Concealed retractable close-combat weapon; may draw scrutiny.',
                    ],
                    ['Huntershot', '4,500cr', '1', 'Delivers one compatible drug dose hands-free.'],
                    [
                      'Integrated Tool Mount',
                      '8,000cr',
                      '1',
                      'One compact tool; deploy/retract with its Action.',
                    ],
                    [
                      'Enhanced Optical Module',
                      '15,000cr',
                      '1',
                      'Choose: low-light, magnification, recording, or thermal.',
                    ],
                    [
                      'Selective Auditory Gate',
                      '15,000cr',
                      '1',
                      'Protects from routine industrial noise; prioritizes one configured signal.',
                    ],
                    [
                      'Powered Grip Module',
                      '18,000cr',
                      '1',
                      'Advantage to hold/crush/resist disarmament; no Strength/melee-damage bonus.',
                    ],
                    [
                      'Vestibular Stabilizer',
                      '20,000cr',
                      '1',
                      'Prevents routine motion sickness and gravity/movement disorientation.',
                    ],
                    ['OGRE', '24,000cr', '1', 'Integrated HUD and data overlay.'],
                    [
                      'Emergency Disconnect',
                      '35,000cr',
                      'N/A Add-on',
                      'Once/mission, sever an active neural connection. Task fails; connection-only consequences are avoided.',
                    ],
                    [
                      'Isolation Buffer',
                      '40,000cr',
                      'N/A Add-on',
                      'Requires Pilot Jack. Once/mission, abrupt disconnection causes no Stress/interface Save.',
                    ],
                    [
                      'Pilot Jack Core',
                      '50,000cr',
                      '1',
                      'Includes one control package. Advantage for directly assisted precision operation; no credential/security/Skill/compatibility bypass.',
                    ],
                    [
                      'Tri-Mode Optics',
                      '75,000cr',
                      '1',
                      'Choose three: low-light, thermal, magnification, or recording. Advantage does not stack.',
                    ],
                  ],
                ),
                p('<strong>Pilot Jack Control Packages</strong>'),
                t(
                  ['Package', 'Additional Price'],
                  [
                    ['Surface Vehicle', '5,000cr'],
                    ['Atmospheric Flight', '10,000cr'],
                    ['Industrial Control', '10,000cr'],
                    ['Spacecraft Helm', '20,000cr'],
                    ['Ship Sensors / Navigation', '25,000cr'],
                    ['Ship Engineering', '30,000cr'],
                    ['Ship Gunnery', '35,000cr'],
                  ],
                ),
              ],
            },
            {
              title: 'Grade 5+',
              blocks: [p('<strong>Grade 5+:</strong> restricted; specific systems may be revealed in play.')],
            },
          ],
        },
      ],
    },
  ];

  function approvedShape(value) {
    const d = Array.isArray(value?.data) ? value.data : null;
    if (!d || d.length !== 1) return false;
    if (String(d[0]?.title || '') !== 'Player Reference') return false;
    const titles = Array.isArray(d[0]?.sections) ? d[0].sections.map((s) => String(s?.title || '')) : [];
    return GROUPS.length === titles.length && GROUPS.every((g, i) => titles[i] === g);
  }

  function seed() {
    let existing = null;
    try {
      existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    } catch (_) {
      existing = null;
    }
    if (approvedShape(existing)) return;
    try {
      localStorage.setItem(
        LOCAL_KEY,
        JSON.stringify({ version: 2, seedVersion: SEED_VERSION, savedAt: new Date().toISOString(), data }),
      );
    } catch (_) {}
  }

  function protectEditor() {
    document.querySelectorAll('.wc-ref-editor-tabs').forEach((tabs) => {
      tabs.hidden = tabs.children.length <= 1;
    });
    const reset = document.getElementById('wcRefResetLocal');
    if (reset && reset.dataset.groupingSeedWrapped !== '1') {
      reset.dataset.groupingSeedWrapped = '1';
      reset.onclick = () => {
        if (
          !confirm(
            'Discard browser changes and restore the approved grouped working draft? This does not alter Drive.',
          )
        )
          return;
        try {
          localStorage.setItem(
            LOCAL_KEY,
            JSON.stringify({
              version: 2,
              seedVersion: SEED_VERSION,
              savedAt: new Date().toISOString(),
              data,
            }),
          );
        } catch (_) {}
        location.reload();
      };
    }
  }

  seed();
  return { protectEditor };
});

Warden.define('editor', (app) => {
  'use strict';
  const KEY = 'mothership_hub_player_reference_working_v1',
    MAX = 12,
    $ = (id) => document.getElementById(id);
  let S = { data: [], mode: 'preview', active: '', dirty: false, source: 'browser draft' };
  const run = (text = '', bold = false) => ({ text: String(text ?? ''), bold: !!bold });
  function runs(v) {
    if (v && typeof v === 'object' && Array.isArray(v.runs)) return merge(v.runs);
    let s = String(v ?? ''),
      o = [],
      i = 0,
      re = /(<strong>([\s\S]*?)<\/strong>|\*\*([\s\S]*?)\*\*)/gi,
      m;
    while ((m = re.exec(s))) {
      if (m.index > i) o.push(run(s.slice(i, m.index)));
      o.push(run(m[2] ?? m[3] ?? '', true));
      i = re.lastIndex;
    }
    if (i < s.length) o.push(run(s.slice(i)));
    return merge(o.length ? o : [run(s)]);
  }
  function merge(a) {
    let o = [];
    (Array.isArray(a) ? a : []).forEach((v) => {
      let x = typeof v === 'string' ? run(v) : run(v?.text, v?.bold);
      if (!x.text) return;
      let p = o[o.length - 1];
      p && p.bold === x.bold ? (p.text += x.text) : o.push(x);
    });
    return o.length ? o : [run('')];
  }
  const rich = (v) => ({ runs: runs(v) }),
    para = (v) => ({ type: 'paragraph', runs: runs(v) }),
    cell = (v) => rich(v);
  function block(b) {
    if (!b || typeof b !== 'object') return para(b);
    if (String(b.type || '').toLowerCase() !== 'table') return para(b.runs ? b : (b.text ?? b.value ?? ''));
    let h = (b.headers || []).map(cell),
      rs = (b.rows || []).map((r) => (r || []).map(cell)),
      w = Math.min(MAX, Math.max(1, h.length, ...rs.map((r) => r.length)));
    h = Array.from({ length: w }, (_, i) => h[i] || rich(`Column ${i + 1}`));
    rs = rs.map((r) => Array.from({ length: w }, (_, i) => r[i] || rich('')));
    return { type: 'table', headers: h, rows: rs };
  }
  function clean(d) {
    return (Array.isArray(d) ? d : []).map((c, ci) => ({
      key: String(c.key || `category-${ci + 1}`)
        .replace(/[^a-z0-9_-]/gi, '-')
        .toLowerCase(),
      title: String(c.title || 'Untitled Category'),
      description: String(c.description || ''),
      sections: (c.sections || []).map((s) => ({
        status: String(s.status || 'CURRENT').toUpperCase() === 'NEXT' ? 'NEXT' : 'CURRENT',
        title: String(s.title || 'Untitled Section'),
        items: (s.items || []).map((i) => ({
          title: String(i.title || 'Untitled Item'),
          blocks: (i.blocks || i.lines || []).map(block),
        })),
      })),
    }));
  }
  function load() {
    try {
      let x = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(x?.data)) {
        S.data = clean(x.data);
        persist();
        return true;
      }
    } catch (_) {}
    return false;
  }
  function persist() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ version: 3, savedAt: new Date().toISOString(), data: S.data }),
      );
    } catch (_) {}
  }
  function status(msg = '', kind = '') {
    let e = $('wcRefEditorStatus');
    if (!e) return;
    e.textContent =
      msg ||
      `${S.dirty ? 'UNSAVED TO DRIVE' : 'NO UNSAVED DRIVE CHANGES'} // SOURCE: ${S.source.toUpperCase()}`;
    e.className = 'wc-ref-editor-status' + (kind ? ' ' + kind : '');
  }
  function dirty() {
    S.dirty = true;
    persist();
    status();
  }
  function btn(t, f, c = '') {
    let b = document.createElement('button');
    b.type = 'button';
    b.className = 'wc-ref-editor-btn ' + c;
    b.textContent = t;
    b.onclick = f;
    return b;
  }
  function field(v, f, area = false) {
    let e = document.createElement(area ? 'textarea' : 'input');
    e.className = area ? 'wc-ref-editor-textarea' : 'wc-ref-editor-field';
    e.value = String(v ?? '');
    e.oninput = () => {
      f(e.value);
      dirty();
    };
    return e;
  }
  function label(t) {
    let e = document.createElement('div');
    e.className = 'wc-ref-editor-label';
    e.textContent = t;
    return e;
  }
  function move(a, i, j) {
    if (j < 0 || j >= a.length) return;
    let [x] = a.splice(i, 1);
    a.splice(j, 0, x);
    dirty();
    render();
  }
  function del(a, i, n) {
    if (confirm(`Delete ${n}?`)) {
      a.splice(i, 1);
      dirty();
      render();
    }
  }
  function appendRich(el, v) {
    runs(v).forEach((r) => {
      let s = document.createElement('span');
      s.textContent = r.text;
      if (r.bold) s.className = 'wc-ref-text-bold';
      el.append(s);
    });
    return el;
  }
  function previewBlock(b) {
    if (b.type === 'table') {
      let w = document.createElement('div');
      w.className = 'wc-ref-table-wrap';
      let t = document.createElement('table');
      t.className = 'wc-ref-table';
      let hd = document.createElement('thead'),
        tr = document.createElement('tr');
      b.headers.forEach((v) => {
        let th = document.createElement('th');
        appendRich(th, v);
        tr.append(th);
      });
      hd.append(tr);
      t.append(hd);
      let tb = document.createElement('tbody');
      b.rows.forEach((r) => {
        let tr = document.createElement('tr');
        b.headers.forEach((_, i) => {
          let td = document.createElement('td');
          appendRich(td, r[i] || rich(''));
          tr.append(td);
        });
        tb.append(tr);
      });
      t.append(tb);
      w.append(t);
      return w;
    }
    let p = document.createElement('p');
    return appendRich(p, b);
  }
  function preview(h) {
    h.innerHTML = '';
    let tabs = document.createElement('div');
    tabs.className = 'wc-ref-editor-tabs';
    S.data.forEach((c) => {
      let b = btn(c.title, () => {
        S.active = c.key;
        render();
      });
      b.classList.toggle('active', S.active === c.key);
      tabs.append(b);
    });
    h.append(tabs);
    S.data.forEach((c) => {
      let w = document.createElement('div');
      w.hidden = S.active !== c.key;
      let n = document.createElement('div');
      n.className = 'wc-ref-editor-note';
      n.textContent = c.description;
      w.append(n);
      c.sections.forEach((s) => {
        let box = document.createElement('section');
        box.className = 'wc-ref-editor-section';
        box.append(btn(`${s.status}  ${s.title}`, () => box.classList.toggle('open'), 'sectionhead'));
        let body = document.createElement('div');
        body.className = 'wc-ref-editor-body';
        s.items.forEach((i) => {
          let d = document.createElement('div');
          d.className = 'wc-ref-editor-item';
          let h4 = document.createElement('h4');
          h4.textContent = i.title;
          d.append(h4);
          i.blocks.forEach((b) => d.append(previewBlock(b)));
          body.append(d);
        });
        box.append(body);
        w.append(box);
      });
      h.append(w);
    });
  }
  function richEdit(v, set, compact = false) {
    let m = v && Array.isArray(v.runs) ? v : rich(v),
      box = document.createElement('div');
    box.className = 'wc-ref-rich-editor' + (compact ? ' compact' : '');
    function draw() {
      box.innerHTML = '';
      m.runs = merge(m.runs);
      m.runs.forEach((r, i) => {
        let row = document.createElement('div');
        row.className = 'wc-ref-run-row';
        row.append(
          field(
            r.text,
            (x) => {
              r.text = x;
              set(m);
            },
            !compact,
          ),
        );
        let b = btn(
          'B',
          () => {
            r.bold = !r.bold;
            set(m);
            draw();
          },
          'tiny wc-ref-bold-toggle' + (r.bold ? ' active' : ''),
        );
        b.title = 'Bold span';
        row.append(
          b,
          btn(
            '+ Span',
            () => {
              m.runs.splice(i + 1, 0, run(''));
              set(m);
              draw();
            },
            'tiny',
          ),
        );
        if (m.runs.length > 1)
          row.append(
            btn(
              '×',
              () => {
                m.runs.splice(i, 1);
                set(m);
                draw();
              },
              'danger tiny',
            ),
          );
        box.append(row);
      });
    }
    draw();
    return box;
  }
  function editBlock(item, b, bi) {
    let box = document.createElement('div');
    box.className = 'wc-ref-editor-block';
    if (b.type === 'table') {
      box.append(label('Table'));
      let tools = document.createElement('div');
      tools.className = 'wc-ref-editor-tools';
      tools.append(
        btn('+ Column', () => {
          if (b.headers.length >= MAX) return;
          b.headers.push(rich(`Column ${b.headers.length + 1}`));
          b.rows.forEach((r) => r.push(rich('')));
          dirty();
          render();
        }),
        btn('+ Row', () => {
          b.rows.push(Array.from({ length: b.headers.length }, () => rich('')));
          dirty();
          render();
        }),
        btn('Delete Table', () => del(item.blocks, bi, 'table'), 'danger'),
      );
      box.append(tools);
      let sw = document.createElement('div');
      sw.className = 'wc-ref-table-edit-wrap';
      let t = document.createElement('table');
      t.className = 'wc-ref-table wc-ref-table-edit';
      let hd = document.createElement('thead'),
        hr = document.createElement('tr');
      b.headers.forEach((v, ci) => {
        let th = document.createElement('th');
        th.append(
          richEdit(
            v,
            (x) => {
              b.headers[ci] = x;
              dirty();
            },
            true,
          ),
        );
        hr.append(th);
      });
      hd.append(hr);
      t.append(hd);
      let tb = document.createElement('tbody');
      b.rows.forEach((r, ri) => {
        let tr = document.createElement('tr');
        b.headers.forEach((_, ci) => {
          let td = document.createElement('td');
          td.append(
            richEdit(
              r[ci] || rich(''),
              (x) => {
                r[ci] = x;
                dirty();
              },
              true,
            ),
          );
          tr.append(td);
        });
        let td = document.createElement('td');
        td.append(btn('×', () => del(b.rows, ri, 'row'), 'danger tiny'));
        tr.append(td);
        tb.append(tr);
      });
      t.append(tb);
      sw.append(t);
      box.append(sw);
    } else {
      box.append(
        label('Paragraph'),
        richEdit(b, (x) => {
          b.runs = x.runs;
          dirty();
        }),
      );
      let tools = document.createElement('div');
      tools.className = 'wc-ref-editor-tools';
      tools.append(
        btn('↑', () => move(item.blocks, bi, bi - 1)),
        btn('↓', () => move(item.blocks, bi, bi + 1)),
        btn('Delete Paragraph', () => del(item.blocks, bi, 'paragraph'), 'danger'),
      );
      box.append(tools);
    }
    return box;
  }
  function editor(h) {
    h.innerHTML = '';
    S.data.forEach((c, ci) => {
      let card = document.createElement('section');
      card.className = 'wc-ref-editor-card';
      card.append(
        label('Category'),
        field(c.title, (x) => (c.title = x)),
        label('Description'),
        field(c.description, (x) => (c.description = x), true),
      );
      c.sections.forEach((s, si) => {
        let sc = document.createElement('div');
        sc.className = 'wc-ref-editor-subcard';
        sc.append(
          label('Section'),
          field(s.title, (x) => (s.title = x)),
        );
        let sel = document.createElement('select');
        sel.className = 'wc-ref-editor-field';
        ['CURRENT', 'NEXT'].forEach((v) => {
          let o = document.createElement('option');
          o.value = o.textContent = v;
          o.selected = s.status === v;
          sel.append(o);
        });
        sel.onchange = () => {
          s.status = sel.value;
          dirty();
        };
        sc.append(sel);
        s.items.forEach((i, ii) => {
          let it = document.createElement('div');
          it.className = 'wc-ref-editor-itemedit';
          it.append(
            label('Item'),
            field(i.title, (x) => (i.title = x)),
          );
          i.blocks.forEach((b, bi) => it.append(editBlock(i, b, bi)));
          let tools = document.createElement('div');
          tools.className = 'wc-ref-editor-tools';
          tools.append(
            btn('+ Paragraph', () => {
              i.blocks.push(para(''));
              dirty();
              render();
            }),
            btn('+ Table', () => {
              i.blocks.push(block({ type: 'table', headers: ['Column 1', 'Column 2'], rows: [['', '']] }));
              dirty();
              render();
            }),
            btn('Item ↑', () => move(s.items, ii, ii - 1)),
            btn('Item ↓', () => move(s.items, ii, ii + 1)),
            btn('Delete Item', () => del(s.items, ii, 'item'), 'danger'),
          );
          it.append(tools);
          sc.append(it);
        });
        sc.append(
          btn('+ Item', () => {
            s.items.push({ title: 'New Item', blocks: [para('')] });
            dirty();
            render();
          }),
        );
        card.append(sc);
      });
      h.append(card);
    });
  }
  function enc(s) {
    let b = new TextEncoder().encode(s),
      x = '';
    b.forEach((v) => (x += String.fromCharCode(v)));
    return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function dec(s) {
    let x = String(s || '')
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    while (x.length % 4) x += '=';
    return new TextDecoder().decode(Uint8Array.from(atob(x), (c) => c.charCodeAt(0)));
  }
  async function save() {
    let session = app.session();
    if (!session) return status('WARDEN AUTHENTICATION REQUIRED.', 'bad');
    try {
      let v = await readDraft(session);
      if (!v?.ok || Number(v.referenceSchemaVersion || 0) < 2)
        throw Error('REFERENCE DRAFT SCHEMA 2+ REQUIRED.');
      let p = enc(JSON.stringify(clean(S.data))),
        parts = [];
      for (let i = 0; i < p.length; i += 1200) parts.push(p.slice(i, i + 1200));
      let id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        r = await app.request('wardenreferencestart', { session, saveId: id, total: parts.length });
      if (!r?.ok) throw Error(r?.error || 'Could not start save.');
      for (let i = 0; i < parts.length; i++) {
        r = await app.request('wardenreferencechunk', { session, saveId: id, index: i, data: parts[i] });
        if (!r?.ok) throw Error(r?.error || `Chunk ${i + 1} failed.`);
      }
      r = await app.request('wardenreferencecommit', { session, saveId: id });
      if (!r?.ok) throw Error(r?.error || 'Commit failed.');
      S.dirty = false;
      S.source = 'Drive draft';
      persist();
      status('DRAFT SAVED TO DRIVE // STRUCTURED TEXT // WARDEN-ONLY // NOT PUBLISHED', 'ok');
    } catch (e) {
      status(String(e.message || e), 'bad');
    }
  }
  async function reload() {
    let session = app.session();
    if (!session) return status('WARDEN AUTHENTICATION REQUIRED.', 'bad');
    try {
      let r = await readDraft(session);
      if (!r?.ok) throw Error(r?.error || 'Could not load Drive draft.');
      let d = typeof r.data === 'string' ? JSON.parse(dec(r.data)) : r.data;
      S.data = clean(d);
      S.active = S.data[0]?.key || '';
      S.dirty = false;
      S.source = 'Drive draft';
      persist();
      render();
      status('DRIVE DRAFT LOADED // STRUCTURED TEXT', 'ok');
    } catch (e) {
      status(String(e.message || e), 'bad');
    }
  }
  function render() {
    let h = $('wcRefEditorContent');
    if (!h) return;
    S.data = clean(S.data);
    if (!S.data.some((c) => c.key === S.active)) S.active = S.data[0]?.key || '';
    S.mode === 'edit' ? editor(h) : preview(h);
    $('wcRefModePreview')?.classList.toggle('active', S.mode === 'preview');
    $('wcRefModeEdit')?.classList.toggle('active', S.mode === 'edit');
    status();
    app.seed.protectEditor();
  }
  function install() {
    let p = $('playerReferencePreview');
    if (!p || $('wcRefEditorShell')) return false;
    if (!load()) return false;

    S.active = S.data[0]?.key || '';
    [...p.children].forEach((x) => (x.style.display = 'none'));
    let sh = document.createElement('div');
    sh.id = 'wcRefEditorShell';
    sh.className = 'wc-ref-editor-shell';
    sh.innerHTML =
      '<div class="wc-ref-editor-banner"><strong>WORKING DRAFT — WARDEN-ONLY</strong><br>Structured text renderer. Saving does not publish to players.</div><div class="wc-ref-editor-tools"><button id="wcRefModePreview" class="wc-ref-editor-btn">Preview</button><button id="wcRefModeEdit" class="wc-ref-editor-btn">Edit</button><button id="wcRefSaveDrive" class="wc-ref-editor-btn">Save Draft to Drive</button><button id="wcRefReloadDrive" class="wc-ref-editor-btn">Reload from Drive</button><button id="wcRefResetLocal" class="wc-ref-editor-btn danger">Reset Browser Draft</button></div><div id="wcRefEditorStatus" class="wc-ref-editor-status"></div><div id="wcRefEditorContent"></div>';
    p.append(sh);
    $('wcRefModePreview').onclick = () => {
      S.mode = 'preview';
      render();
    };
    $('wcRefModeEdit').onclick = () => {
      S.mode = 'edit';
      render();
    };
    $('wcRefSaveDrive').onclick = save;
    $('wcRefReloadDrive').onclick = reload;
    $('wcRefResetLocal').onclick = () => {
      if (confirm('Discard browser changes and restore the approved grouped draft?')) {
        localStorage.removeItem(KEY);
        location.reload();
      }
    };
    render();
    return true;
  }
  async function readDraft(session) {
    try {
      return await app.request('wardenreferenceget', { session });
    } catch (error) {
      if (error.code !== 'TRANSPORT_ERROR') throw error;
      return app.request('wardenreferenceget', { session });
    }
  }
  install();
});

Warden.define('tables', (app) => {
  'use strict';

  const GRADE_TITLES = {
    'Mobility Aid': 'Grade 0 — Rehabilitation & Adaptation',
    'Conventional Prosthetic Limb': 'Grade 1 — Conventional Prosthetics',
    'Myoelectric Multi-Grip Arm': 'Grade 2 — Advanced Functional Prosthetics',
    'Bone-Anchored Limb Interface': 'Grade 3 — Integrated Neuroprosthetics',
    Loudmouth: 'Grade 4 — Low-Grade Cybernetics',
  };

  function autoRows(textarea) {
    const lines = String(textarea.value || '').split(/\r?\n/).length;
    textarea.rows = Math.max(2, Math.min(8, lines + 1));
  }

  function cleanGradeTitle(text) {
    const t = String(text || '')
      .trim()
      .replace(/^#{1,6}\s*/, '');
    return /^Grade\s+[0-4]\b/i.test(t) ? t : '';
  }

  function gradeTitleForTable(table) {
    const first = String(table?.querySelector('tbody tr td')?.textContent || '').trim();
    return GRADE_TITLES[first] || '';
  }

  function makeDetails(title) {
    const details = document.createElement('details');
    details.className = 'wc-ref-grade-details';
    const summary = document.createElement('summary');
    summary.className = 'wc-ref-grade-summary';
    summary.textContent = cleanGradeTitle(title) || title;
    details.appendChild(summary);
    return details;
  }

  function wrapWholeGradeItem(item, heading, title) {
    if (item.dataset.wcGradeProcessed === '1') return true;
    const details = makeDetails(title);
    item.insertBefore(details, heading ? heading.nextSibling : item.firstChild);
    [...item.children].forEach((child) => {
      if (child !== heading && child !== details) details.appendChild(child);
    });
    if (heading) heading.hidden = true;
    item.dataset.wcGradeProcessed = '1';
    return true;
  }

  function splitLegacyCombinedItem(item, heading) {
    const children = [...item.children].filter((x) => x !== heading);
    const markers = children.filter((x) => x.tagName === 'P' && cleanGradeTitle(x.textContent));
    if (!markers.length) return false;

    markers.forEach((marker) => {
      if (!marker.isConnected) return;
      const title = cleanGradeTitle(marker.textContent);
      const details = makeDetails(title);
      item.insertBefore(details, marker);
      let next = marker.nextSibling;
      marker.remove();
      while (next) {
        const current = next;
        next = current.nextSibling;
        if (current.nodeType === 1 && current.tagName === 'P' && cleanGradeTitle(current.textContent)) break;
        details.appendChild(current);
      }
    });

    if (
      heading &&
      (/Grades\s+0[–-]4/i.test(heading.textContent) || heading.textContent.trim() === 'Untitled Item')
    )
      heading.hidden = true;
    item.dataset.wcGradeProcessed = '1';
    return true;
  }

  function wrapGradeTablesFallback(item, heading) {
    let found = false;
    item.querySelectorAll(':scope > .wc-ref-table-wrap').forEach((wrap) => {
      const table = wrap.querySelector(':scope > table.wc-ref-table');
      const title = gradeTitleForTable(table);
      if (!title) return;
      found = true;
      const details = makeDetails(title);
      item.insertBefore(details, wrap);
      details.appendChild(wrap);
    });
    if (found) {
      if (
        heading &&
        (heading.textContent.trim() === 'Untitled Item' || /Grades\s+0[–-]4/i.test(heading.textContent))
      )
        heading.hidden = true;
      item.dataset.wcGradeProcessed = '1';
    }
    return found;
  }

  function upgradeTableEditors() {
    document.querySelectorAll('.wc-ref-table-edit tbody td .wc-ref-editor-field').forEach((input) => {
      if (String(input.tagName || '').toUpperCase() !== 'INPUT') return;
      if (input.dataset.wcRefMultilineSource === '1') return;
      input.dataset.wcRefMultilineSource = '1';
      const textarea = document.createElement('textarea');
      textarea.className = 'wc-ref-editor-textarea wc-ref-table-cell-multiline';
      textarea.value = input.value;
      textarea.setAttribute('aria-label', 'Table cell');
      textarea.title = 'Enter inserts a new line. Blank lines are preserved.';
      autoRows(textarea);
      textarea.addEventListener('input', () => {
        input.value = textarea.value;
        if (typeof input.oninput === 'function') input.oninput();
        autoRows(textarea);
      });
      input.replaceWith(textarea);
    });

    document.querySelectorAll('.wc-ref-editor-item').forEach((item) => {
      if (item.dataset.wcGradeProcessed === '1') return;
      const heading = item.querySelector(':scope > h4');
      const headingGrade = cleanGradeTitle(heading?.textContent);

      if (headingGrade) {
        wrapWholeGradeItem(item, heading, headingGrade);
        return;
      }

      if (splitLegacyCombinedItem(item, heading)) return;
      if (wrapGradeTablesFallback(item, heading)) return;

      if (
        heading &&
        heading.textContent.trim() === 'Untitled Item' &&
        item.querySelector(':scope > .wc-ref-table-wrap')
      ) {
        heading.hidden = true;
      }
    });
  }

  function boot() {
    upgradeTableEditors();
    const root = document.getElementById('playerReferencePreview') || document.body;
    new MutationObserver(upgradeTableEditors).observe(root, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
});

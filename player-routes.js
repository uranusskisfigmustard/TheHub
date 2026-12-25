(() => {
  'use strict';

  const BUILD = '20261225-projects1';
  const groups = [
    {
      id: 'home', label: 'HOME', defaultPage: 'home', pages: [
        { id: 'home', label: 'HOME', href: './', summary: 'Your personal overview on the Hub.' }
      ]
    },
    {
      id: 'board', label: 'BOARD', defaultPage: 'contracts', pages: [
        { id: 'contracts', label: 'CONTRACTS', href: 'board.html', summary: 'Formal Mission Board work and contract opportunities.' },
        { id: 'contract-logs', label: 'CONTRACT LOGS', href: 'contracts.html', summary: 'Crew contract history and active/completed work records.' },
        { id: 'news', label: 'NEWS & DISCUSSIONS', href: 'news.html', summary: 'Public local reporting, ship-carried outside news, and read-only discussions.' }
      ]
    },
    {
      id: 'market', label: 'MARKET', defaultPage: 'purchases', pages: [
        { id: 'purchases', label: 'PURCHASE BOARD', href: 'purchases.html', summary: 'Player marketplace, qualification-gated purchases, and financing presentation.' },
        { id: 'classifieds', label: 'CLASSIFIEDS', href: 'classifieds.html', summary: 'Informal opportunities, jobs, rumors, requests, notices, and other non-Mission-Board leads.' }
      ]
    },
    {
      id: 'crew', label: 'CREW', defaultPage: 'equipment', pages: [
        { id: 'equipment', label: 'SHARED EQUIPMENT', href: 'equipment.html', summary: 'Crew shared gear, quantities, market values, and resale estimates.' },
        { id: 'between-sessions', label: 'BETWEEN SESSIONS', href: 'between-sessions.html', summary: 'Crew activity and choices made between missions.' },
        { id: 'statements', label: 'STATEMENTS', href: 'statements.html', summary: 'Financial statements, balances, charges, payments, and transaction history.' }
      ]
    },
    {
      id: 'projects', label: 'PROJECTS', defaultPage: 'ship-repairs', pages: [
        { id: 'ship-repairs', label: 'SHIP REPAIRS', href: 'ship-repairs.html', summary: 'Crew vessel restoration estimates, progress, and operating limitations.' },
        { id: 'research', label: 'RESEARCH & DEVELOPMENT', href: 'research.html', summary: 'Technology paths, laboratory access and research progress.' }
      ]
    },
    {
      id: 'reference', label: 'REFERENCE', defaultPage: 'reference', pages: [
        { id: 'reference', label: 'PLAYER REFERENCE', href: 'player-reference.html', summary: 'Player-known rules and immediately relevant campaign reference material.' },
        { id: 'contacts', label: 'NPCS & FACTIONS', href: 'contacts.html', summary: 'People and groups encountered by the crew, with attributed knowledge and unresolved questions.' }
      ]
    }
  ];

  window.HubPlayerRoutes = Object.freeze({ build: BUILD, groups: Object.freeze(groups) });
})();



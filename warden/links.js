(() => {
  const links = ['shipRepairEditor'].map((id) => document.getElementById(id)).filter(Boolean),
    consolePanel = document.getElementById('console');
  if (!links.length || !consolePanel) return;
  function sync() {
    links.forEach((link) => link.classList.toggle('hidden', consolePanel.classList.contains('hidden')));
  }
  new MutationObserver(sync).observe(consolePanel, { attributes: true, attributeFilter: ['class'] });
  sync();
})();

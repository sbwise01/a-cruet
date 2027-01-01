/**
 * Optional 5-year dashed overlay on the net-worth report (PRODUCT.md §15).
 */
window.AcruetNetWorthProject = (() => {
  const PROJECT_KEY = 'acruet.reports.netWorthProject';
  let cachedItems = null;

  function elements() {
    return {
      toggle: document.getElementById('netWorthProjectToggle'),
      control: document.getElementById('netWorthProjectControl'),
      hint: document.getElementById('netWorthProjectHint'),
    };
  }

  async function show() {
    const els = elements();
    if (!els.toggle || !window.AcruetProjection) {
      return;
    }
    cachedItems = await loadItems();
    els.toggle.disabled = false;
    if (els.control) {
      els.control.removeAttribute('title');
    }
    const sketch = classify(cachedItems);
    if (els.hint) {
      els.hint.textContent = AcruetProjection.sketchHint(sketch.projectedNames, sketch.frozenNames);
    }
    if (!els.toggle.dataset.wired) {
      els.toggle.dataset.wired = '1';
      els.toggle.addEventListener('change', () => {
        window.localStorage.setItem(PROJECT_KEY, els.toggle.checked ? '1' : '0');
        if (window.AcruetReports && window.AcruetReports.showReportsEntry) {
          window.AcruetReports.showReportsEntry();
        }
      });
    }
    els.toggle.checked = window.localStorage.getItem(PROJECT_KEY) === '1';
  }

  async function overlayPoints() {
    const els = elements();
    if (!els.toggle || !els.toggle.checked || !window.AcruetProjection || !window.AcruetNetWorth) {
      return [];
    }
    const items = cachedItems || await loadItems();
    const live = await AcruetNetWorth.computeLiveNet();
    const sketch = classify(items);
    const envelopes = live.envelopeCents;
    const nonInv = items
      .filter((item) => item.kind === 'ASSET' && !item.investment)
      .reduce((sum, item) => sum + latestCents(item), 0);
    const invStates = sketch.invStates;
    const liabStates = sketch.liabStates;
    const dates = AcruetProjection.futureQuarterEnds(AcruetProjection.localIsoDate());
    return dates.map((asOfDate) => {
      invStates.forEach((item) => {
        const gain = Math.round(item.value * item.r);
        item.value = Math.max(0, item.value + item.c + gain);
      });
      liabStates.forEach((item) => {
        item.value = Math.max(0, item.value + item.delta);
      });
      const inv = invStates.reduce((sum, item) => sum + item.value, 0);
      const liab = liabStates.reduce((sum, item) => sum + item.value, 0);
      return {
        asOfDate,
        netCents: envelopes + nonInv + inv - liab,
      };
    });
  }

  function classify(items) {
    const quarters = AcruetProjection.elapsedTrailingQuarters();
    const projectedNames = [];
    const frozenNames = [];
    const invStates = items.filter((item) => item.investment).map((item) => {
      const run = AcruetProjection.investmentRunRate(item.snapshots, quarters);
      const ready = AcruetProjection.allQuartersPresent(run.rows);
      if (ready) {
        projectedNames.push(item.name);
      } else {
        frozenNames.push(item.name);
      }
      return {
        value: latestCents(item),
        c: ready ? run.c : 0,
        r: ready ? run.r : 0,
      };
    });
    const liabStates = items.filter((item) => item.kind === 'LIABILITY').map((item) => {
      const run = AcruetProjection.liabilityRunRate(item.snapshots, quarters);
      const history = AcruetProjection.allQuartersPresent(run.rows);
      const ready = history && run.payingDown;
      if (!history) {
        frozenNames.push(item.name);
      } else if (ready) {
        projectedNames.push(item.name);
      }
      return {
        value: latestCents(item),
        delta: ready ? run.delta : 0,
      };
    });
    return { invStates, liabStates, projectedNames, frozenNames };
  }

  function latestCents(item) {
    const snapshots = item.snapshots || [];
    if (!snapshots.length) {
      return 0;
    }
    return snapshots[snapshots.length - 1].cents || 0;
  }

  async function loadItems() {
    const response = await fetch('/positions');
    if (!response.ok) {
      throw new Error('Failed to load snapshot items.');
    }
    const dek = AcruetCrypto.session.getDek();
    const body = await response.json();
    const items = [];
    for (const position of body.positions || []) {
      const namePayload = await AcruetCrypto.decryptJson(dek, position.encryptedName);
      const snapshotsResponse = await fetch(`/positions/${position.id}/snapshots`);
      if (!snapshotsResponse.ok) {
        throw new Error('Failed to load snapshot history.');
      }
      const snapshotsBody = await snapshotsResponse.json();
      const snapshots = [];
      for (const raw of snapshotsBody.snapshots || []) {
        const payload = await AcruetCrypto.decryptJson(dek, raw.encryptedPayload);
        snapshots.push({
          asOfDate: raw.asOfDate,
          createdAt: raw.createdAt || '',
          cents: Number(payload.cents ?? payload.totalCents ?? 0),
          flowCents: Number(payload.flowCents || 0),
        });
      }
      snapshots.sort((left, right) => String(left.asOfDate).localeCompare(String(right.asOfDate)));
      items.push({
        id: position.id,
        name: namePayload.name || 'Untitled',
        kind: position.kind,
        investment: Boolean(position.investment),
        snapshots,
      });
    }
    return items;
  }

  function onKeyLocked() {
    cachedItems = null;
  }

  return { show, overlayPoints, onKeyLocked };
})();

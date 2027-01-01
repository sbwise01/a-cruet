/**
 * Month-end grace for snapshot reports (PRODUCT.md §13–§15, docs/PERIOD_END.md).
 */
window.AcruetPeriod = (() => {
  const GRACE_DAYS = 7;

  function localIsoDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function parseIso(isoDate) {
    const [year, month, day] = String(isoDate).split('-').map(Number);
    return { year, month, day };
  }

  function monthEndIso(year, month) {
    return localIsoDate(new Date(year, month, 0));
  }

  function assignedMonthEnd(asOfDate) {
    const { year, month, day } = parseIso(asOfDate);
    const thisEnd = monthEndIso(year, month);
    const prevEnd = month === 1 ? monthEndIso(year - 1, 12) : monthEndIso(year, month - 1);
    const asOf = Date.UTC(year, month - 1, day);
    const thisMs = Date.parse(`${thisEnd}T00:00:00Z`);
    const prevMs = Date.parse(`${prevEnd}T00:00:00Z`);
    const distThis = Math.round((thisMs - asOf) / 86400000);
    const distPrev = Math.round((asOf - prevMs) / 86400000);
    if (distPrev <= GRACE_DAYS && distPrev < distThis) {
      return prevEnd;
    }
    return thisEnd;
  }

  function onOrBefore(asOfDate, monthEnd) {
    return assignedMonthEnd(asOfDate) <= monthEnd;
  }

  function inMonth(asOfDate, monthEnd) {
    return assignedMonthEnd(asOfDate) === monthEnd;
  }

  function latestOnOrBefore(snapshots, monthEnd) {
    let latest = null;
    snapshots.forEach((snapshot) => {
      if (onOrBefore(snapshot.asOfDate, monthEnd)) {
        latest = snapshot;
      }
    });
    return latest;
  }

  function latestCentsOnOrBefore(snapshots, monthEnd) {
    const latest = latestOnOrBefore(snapshots, monthEnd);
    return latest == null ? null : latest.cents;
  }

  function flowInMonth(snapshots, monthEnd) {
    return snapshots.reduce((sum, snapshot) => {
      if (inMonth(snapshot.asOfDate, monthEnd)) {
        return sum + Number(snapshot.flowCents || 0);
      }
      return sum;
    }, 0);
  }

  function hasSnapshotInMonth(snapshots, monthEnd) {
    return snapshots.some((snapshot) => inMonth(snapshot.asOfDate, monthEnd));
  }

  function elapsedMonthEnd(todayIso = localIsoDate()) {
    const { year, month } = parseIso(todayIso);
    const thisEnd = monthEndIso(year, month);
    if (thisEnd <= todayIso) {
      return thisEnd;
    }
    return month === 1 ? monthEndIso(year - 1, 12) : monthEndIso(year, month - 1);
  }

  function seriesEnd(snapshotLists, todayIso = localIsoDate()) {
    const elapsed = elapsedMonthEnd(todayIso);
    const assignedToday = assignedMonthEnd(todayIso);
    if (assignedToday <= elapsed) {
      return elapsed;
    }
    const lists = snapshotLists || [];
    const any = lists.some((list) => hasSnapshotInMonth(list, assignedToday));
    return any ? assignedToday : elapsed;
  }

  function monthEnds(earliest, snapshotLists, todayIso = localIsoDate()) {
    const endIso = seriesEnd(snapshotLists, todayIso);
    const start = parseIso(assignedMonthEnd(earliest));
    const end = parseIso(endIso);
    const months = [];
    let year = start.year;
    let month = start.month;
    while (year < end.year || (year === end.year && month <= end.month)) {
      months.push(monthEndIso(year, month));
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return months;
  }

  function latestPerAssignedMonth(snapshots) {
    const byPeriod = new Map();
    snapshots.forEach((snapshot) => {
      const periodEnd = assignedMonthEnd(snapshot.asOfDate);
      const existing = byPeriod.get(periodEnd);
      if (!existing
          || String(snapshot.createdAt || '') >= String(existing.createdAt || '')) {
        byPeriod.set(periodEnd, { ...snapshot, periodEnd });
      }
    });
    return Array.from(byPeriod.values()).sort((left, right) =>
      String(left.periodEnd).localeCompare(String(right.periodEnd)));
  }

  return {
    GRACE_DAYS,
    localIsoDate,
    assignedMonthEnd,
    onOrBefore,
    inMonth,
    latestOnOrBefore,
    latestCentsOnOrBefore,
    flowInMonth,
    hasSnapshotInMonth,
    elapsedMonthEnd,
    seriesEnd,
    monthEnds,
    latestPerAssignedMonth,
  };
})();

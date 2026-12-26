package com.bradandmarsha.acruet.snapshot;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SnapshotPeriodTest {

    @Test
    void lateCloseMapsToPreviousMonthEnd() {
        assertEquals(LocalDate.of(2026, 11, 30), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2026, 12, 2)));
        assertEquals(LocalDate.of(2026, 12, 31), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2027, 1, 3)));
    }

    @Test
    void earlyCloseMapsToThisMonthEnd() {
        assertEquals(LocalDate.of(2026, 11, 30), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2026, 11, 26)));
        assertEquals(LocalDate.of(2026, 12, 31), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2026, 12, 26)));
    }

    @Test
    void intraMonthAndExactEndStayThisMonth() {
        assertEquals(LocalDate.of(2026, 11, 30), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2026, 11, 15)));
        assertEquals(LocalDate.of(2026, 11, 30), SnapshotPeriod.assignedMonthEnd(LocalDate.of(2026, 11, 30)));
    }
}

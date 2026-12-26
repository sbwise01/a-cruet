package com.bradandmarsha.acruet.snapshot;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

/**
 * Client reports share this month-end grace (PRODUCT.md §13–§16, {@code PERIOD_END.md}).
 */
public final class SnapshotPeriod {

    public static final int GRACE_DAYS = 7;

    private SnapshotPeriod() {
    }

    /**
     * Period close this as-of belongs to. Does not rewrite stored dates.
     */
    public static LocalDate assignedMonthEnd(LocalDate asOf) {
        Objects.requireNonNull(asOf, "asOf");
        LocalDate thisEnd = asOf.withDayOfMonth(asOf.lengthOfMonth());
        LocalDate prevEnd = asOf.withDayOfMonth(1).minusDays(1);
        long distThis = ChronoUnit.DAYS.between(asOf, thisEnd);
        long distPrev = ChronoUnit.DAYS.between(prevEnd, asOf);
        if (distPrev <= GRACE_DAYS && distPrev < distThis) {
            return prevEnd;
        }
        return thisEnd;
    }
}

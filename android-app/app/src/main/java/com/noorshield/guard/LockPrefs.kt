package com.noorshield.guard

import android.content.Context
import android.os.SystemClock
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Tamper-resistant local time-lock store.
 * Combines wall-clock UTC time with monotonic elapsedRealtime() so changing the
 * phone's date/time in Settings while the device has not rebooted cannot end the lock early.
 */
object LockPrefs {
    private const val PREF_NAME = "noor_shield_strict_lock_v1"
    private const val KEY_ACTIVE = "lock_active"
    private const val KEY_STARTED_AT = "started_at_utc"
    private const val KEY_EXPIRES_AT = "expires_at_utc"
    private const val KEY_DURATION_MS = "duration_ms"
    private const val KEY_ELAPSED_START = "elapsed_start_ms"
    private const val KEY_LOCK_FULL_SETTINGS = "lock_full_settings"
    private const val KEY_LOCK_PRIVATE_DNS = "lock_private_dns"
    private const val KEY_KEYWORD_BLOCK = "keyword_block"
    private const val KEY_BLOCKED_COUNT = "blocked_count"

    const val RECOMMENDED_DNS = "family.adguard-dns.com"

    private fun prefs(ctx: Context) =
        ctx.applicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun activateLock(
        ctx: Context,
        durationMillis: Long,
        lockFullSettings: Boolean,
        lockPrivateDns: Boolean,
        keywordBlock: Boolean
    ) {
        val nowWall = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        prefs(ctx).edit()
            .putBoolean(KEY_ACTIVE, true)
            .putLong(KEY_STARTED_AT, nowWall)
            .putLong(KEY_EXPIRES_AT, nowWall + durationMillis)
            .putLong(KEY_DURATION_MS, durationMillis)
            .putLong(KEY_ELAPSED_START, nowElapsed)
            .putBoolean(KEY_LOCK_FULL_SETTINGS, lockFullSettings)
            .putBoolean(KEY_LOCK_PRIVATE_DNS, lockPrivateDns)
            .putBoolean(KEY_KEYWORD_BLOCK, keywordBlock)
            .apply()
    }

    /**
     * Returns remaining lock milliseconds, always choosing the STRICTER (larger)
     * remaining estimate between wall clock and monotonic uptime clock.
     */
    fun getRemainingMillis(ctx: Context): Long {
        val p = prefs(ctx)
        if (!p.getBoolean(KEY_ACTIVE, false)) return 0L

        val expiresAt = p.getLong(KEY_EXPIRES_AT, 0L)
        val durationMs = p.getLong(KEY_DURATION_MS, 0L)
        val elapsedStart = p.getLong(KEY_ELAPSED_START, 0L)

        val wallRemaining = (expiresAt - System.currentTimeMillis()).coerceAtLeast(0L)
        val nowElapsed = SystemClock.elapsedRealtime()
        val monotonicRemaining = if (nowElapsed >= elapsedStart && durationMs > 0L) {
            (durationMs - (nowElapsed - elapsedStart)).coerceAtLeast(0L)
        } else {
            0L
        }

        val remaining = maxOf(wallRemaining, monotonicRemaining)
        if (remaining <= 0L) {
            p.edit().putBoolean(KEY_ACTIVE, false).apply()
        }
        return remaining
    }

    fun isLocked(ctx: Context): Boolean = getRemainingMillis(ctx) > 0L

    fun getExpiresAt(ctx: Context): Long = prefs(ctx).getLong(KEY_EXPIRES_AT, 0L)

    fun isFullSettingsLocked(ctx: Context): Boolean =
        prefs(ctx).getBoolean(KEY_LOCK_FULL_SETTINGS, false)

    fun isPrivateDnsLocked(ctx: Context): Boolean =
        prefs(ctx).getBoolean(KEY_LOCK_PRIVATE_DNS, true)

    fun isKeywordBlockEnabled(ctx: Context): Boolean =
        prefs(ctx).getBoolean(KEY_KEYWORD_BLOCK, true)

    fun incrementBlockedCount(ctx: Context) {
        val p = prefs(ctx)
        p.edit().putInt(KEY_BLOCKED_COUNT, p.getInt(KEY_BLOCKED_COUNT, 0) + 1).apply()
    }

    fun getBlockedCount(ctx: Context): Int = prefs(ctx).getInt(KEY_BLOCKED_COUNT, 0)

    fun toBnDigits(value: Any): String {
        val bn = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')
        val s = value.toString()
        val out = StringBuilder(s.length)
        for (c in s) {
            if (c in '0'..'9') out.append(bn[c - '0']) else out.append(c)
        }
        return out.toString()
    }

    fun formatRemainingBn(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val days = totalSec / 86400L
        val hours = (totalSec % 86400L) / 3600L
        val mins = (totalSec % 3600L) / 60L
        val secs = totalSec % 60L
        return toBnDigits(String.format(Locale.US, "%02d দিন  %02d:%02d:%02d", days, hours, mins, secs))
    }

    fun formatDateBn(ts: Long): String {
        return try {
            val fmt = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.US)
            toBnDigits(fmt.format(Date(ts)))
        } catch (_: Exception) {
            ""
        }
    }
}

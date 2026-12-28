package com.noorshield.guard

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Device Admin receiver preventing accidental or impulsive uninstallation
 * of Noor Shield while enabled.
 */
class NoorDeviceAdminReceiver : DeviceAdminReceiver() {

    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        return if (LockPrefs.isLocked(context)) {
            LockPrefs.incrementBlockedCount(context)
            context.getString(R.string.device_admin_disable_warning)
        } else {
            "নূর শিল্ড আনইনস্টল সুরক্ষা বন্ধ করা হচ্ছে।"
        }
    }
}

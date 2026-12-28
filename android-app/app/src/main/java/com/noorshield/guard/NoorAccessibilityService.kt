package com.noorshield.guard

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Monitors foreground windows while a strict time-lock is active.
 * - Blocks the entire Settings app if Full Settings Lock is enabled.
 * - Always blocks Private DNS, Device Admin, Accessibility, and Noor Shield App Info
 *   screens inside Settings so the lock and DNS cannot be bypassed during the lock window.
 * - Blocks browser screens containing obscene search terms.
 * - Prevents uninstall confirmation dialogs targeting Noor Shield.
 */
class NoorAccessibilityService : AccessibilityService() {

    private var lastTriggerMs = 0L

    private val settingsPackages = setOf(
        "com.android.settings",
        "com.samsung.android.settings.intelligence",
        "com.coloros.safecenter",
        "com.miui.securitycenter"
    )

    private val installerPackages = setOf(
        "com.google.android.packageinstaller",
        "com.android.packageinstaller",
        "com.samsung.android.packageinstaller"
    )

    private val browserPackages = setOf(
        "com.android.chrome",
        "com.sec.android.app.sbrowser",
        "org.mozilla.firefox",
        "com.brave.browser",
        "com.opera.browser",
        "com.opera.mini.native",
        "com.microsoft.emmx",
        "com.google.android.googlequicksearchbox",
        "com.duckduckgo.mobile.android"
    )

    private val dnsAndAdminTerms = listOf(
        "private dns",
        "dns provider",
        "প্রাইভেট ডিএনএস",
        "device admin",
        "device administrators",
        "ডিভাইস অ্যাডমিন",
        "accessibility",
        "অ্যাক্সেসিবিলিটি",
        "noor shield",
        "নূর শিল্ড",
        "force stop",
        "ফোর্স স্টপ",
        "clear data",
        "clear storage",
        "uninstall",
        "আনইনস্টল",
        "date and time",
        "date & time",
        "তারিখ ও সময়"
    )

    private val blockedKeywords = listOf(
        "porn",
        "xxx",
        "xnxx",
        "xvideos",
        "pornhub",
        "xhamster",
        "redtube",
        "hentai",
        "onlyfans",
        "sex video",
        "nude",
        "nsfw",
        "chudai",
        "পর্ন",
        "অশ্লীল",
        "চটি",
        "এক্সএক্সএক্স"
    )

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (!LockPrefs.isLocked(this)) return

        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return

        // 1. Full Settings App Lock
        if (pkg in settingsPackages && LockPrefs.isFullSettingsLocked(this)) {
            triggerBlock("Settings অ্যাপ নির্ধারিত সময় পর্যন্ত সম্পূর্ণ লক করা আছে।")
            return
        }

        val root = rootInActiveWindow ?: return

        // 2. Private DNS / Admin / Uninstall / Date & Time protection inside Settings
        if (pkg in settingsPackages && LockPrefs.isPrivateDnsLocked(this)) {
            if (containsAnyText(root, dnsAndAdminTerms, maxNodes = 80)) {
                triggerBlock("Private DNS, Device Admin এবং সময়-সেটিংস সুরক্ষার আওতায় লক রয়েছে।")
                return
            }
        }

        // 3. Uninstall dialog protection
        if (pkg in installerPackages) {
            if (containsAnyText(root, listOf("noor shield", "নূর শিল্ড"), maxNodes = 40)) {
                triggerBlock("সময়-লক সক্রিয় থাকা অবস্থায় নূর শিল্ড আনইনস্টল করা যাবে না।")
                return
            }
        }

        // 4. Obscene search keyword detection inside browsers
        if (pkg in browserPackages && LockPrefs.isKeywordBlockEnabled(this)) {
            val eventText = event.text.joinToString(" ").lowercase()
            if (blockedKeywords.any { eventText.contains(it) }) {
                triggerBlock("ক্ষতিকর বা অশ্লীল অনুসন্ধান প্রতিরোধ করা হয়েছে।")
                return
            }
            if (containsAnyText(root, blockedKeywords, maxNodes = 55)) {
                triggerBlock("ক্ষতিকর বা অশ্লীল কনটেন্ট প্রতিরোধ করা হয়েছে।")
            }
        }
    }

    override fun onInterrupt() {
        // No-op
    }

    private fun containsAnyText(
        root: AccessibilityNodeInfo,
        terms: List<String>,
        maxNodes: Int
    ): Boolean {
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0

        while (queue.isNotEmpty() && visited < maxNodes) {
            val node = queue.removeFirst()
            visited++

            val text = node.text?.toString()?.lowercase()
            if (text != null && text.length <= 250) {
                if (terms.any { text.contains(it) }) return true
            }

            val desc = node.contentDescription?.toString()?.lowercase()
            if (desc != null && desc.length <= 250) {
                if (terms.any { desc.contains(it) }) return true
            }

            val count = node.childCount
            for (i in 0 until count) {
                val child = node.getChild(i) ?: continue
                queue.add(child)
            }
        }
        return false
    }

    private fun triggerBlock(reasonBn: String) {
        val now = System.currentTimeMillis()
        if (now - lastTriggerMs < 900L) return
        lastTriggerMs = now

        LockPrefs.incrementBlockedCount(this)
        performGlobalAction(GLOBAL_ACTION_HOME)

        val intent = Intent(this, BlockedActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra(BlockedActivity.EXTRA_REASON, reasonBn)
        }
        startActivity(intent)
    }
}

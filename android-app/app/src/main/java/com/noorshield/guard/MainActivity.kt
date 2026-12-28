package com.noorshield.guard

import android.app.admin.DevicePolicyManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.TextUtils
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private var selectedDays = 7
    private val handler = Handler(Looper.getMainLooper())

    private lateinit var tvStatusLabel: TextView
    private lateinit var tvCountdownMain: TextView
    private lateinit var tvExpiresAt: TextView
    private lateinit var tvBlockedCount: TextView
    private lateinit var tvAccessibilityStatus: TextView
    private lateinit var tvAdminStatus: TextView
    private lateinit var cardSetupLock: View
    private lateinit var btnEnableAccessibility: Button
    private lateinit var btnEnableAdmin: Button
    private lateinit var btnDay1: Button
    private lateinit var btnDay7: Button
    private lateinit var btnDay30: Button
    private lateinit var etCustomDays: EditText
    private lateinit var cbLockFullSettings: CheckBox
    private lateinit var cbLockPrivateDns: CheckBox
    private lateinit var cbKeywordBlock: CheckBox
    private lateinit var cbConfirm: CheckBox
    private lateinit var btnStartLock: Button

    private val uiTicker = object : Runnable {
        override fun run() {
            renderState()
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvStatusLabel = findViewById(R.id.tvStatusLabel)
        tvCountdownMain = findViewById(R.id.tvCountdownMain)
        tvExpiresAt = findViewById(R.id.tvExpiresAt)
        tvBlockedCount = findViewById(R.id.tvBlockedCount)
        tvAccessibilityStatus = findViewById(R.id.tvAccessibilityStatus)
        tvAdminStatus = findViewById(R.id.tvAdminStatus)
        cardSetupLock = findViewById(R.id.cardSetupLock)
        btnEnableAccessibility = findViewById(R.id.btnEnableAccessibility)
        btnEnableAdmin = findViewById(R.id.btnEnableAdmin)
        btnDay1 = findViewById(R.id.btnDay1)
        btnDay7 = findViewById(R.id.btnDay7)
        btnDay30 = findViewById(R.id.btnDay30)
        etCustomDays = findViewById(R.id.etCustomDays)
        cbLockFullSettings = findViewById(R.id.cbLockFullSettings)
        cbLockPrivateDns = findViewById(R.id.cbLockPrivateDns)
        cbKeywordBlock = findViewById(R.id.cbKeywordBlock)
        cbConfirm = findViewById(R.id.cbConfirm)
        btnStartLock = findViewById(R.id.btnStartLock)

        btnEnableAccessibility.setOnClickListener {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }

        btnEnableAdmin.setOnClickListener {
            val component = ComponentName(this, NoorDeviceAdminReceiver::class.java)
            val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, component)
                putExtra(
                    DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                    "নির্ধারিত সময়ের আগে নূর শিল্ড আনইনস্টল করা ঠেকাতে এই অনুমতি প্রয়োজন।"
                )
            }
            startActivity(intent)
        }

        findViewById<Button>(R.id.btnCopyDns).setOnClickListener {
            val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("Private DNS", LockPrefs.RECOMMENDED_DNS))
            Toast.makeText(this, "family.adguard-dns.com কপি হয়েছে!", Toast.LENGTH_SHORT).show()
        }

        btnDay1.setOnClickListener { selectPreset(1) }
        btnDay7.setOnClickListener { selectPreset(7) }
        btnDay30.setOnClickListener { selectPreset(30) }

        btnStartLock.setOnClickListener { handleStartLock() }
        updatePresetStyles()
    }

    override fun onResume() {
        super.onResume()
        renderState()
        handler.post(uiTicker)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(uiTicker)
    }

    private fun selectPreset(days: Int) {
        selectedDays = days
        etCustomDays.setText("")
        updatePresetStyles()
    }

    private fun updatePresetStyles() {
        val emerald = ContextCompat.getColor(this, R.color.ns_emerald)
        val white = ContextCompat.getColor(this, R.color.ns_white)
        val bg = ContextCompat.getColor(this, R.color.ns_bg)
        val obsidian = ContextCompat.getColor(this, R.color.ns_obsidian)

        listOf(btnDay1 to 1, btnDay7 to 7, btnDay30 to 30).forEach { (btn, days) ->
            val active = selectedDays == days && etCustomDays.text.toString().isBlank()
            btn.backgroundTintList = ColorStateList.valueOf(if (active) emerald else bg)
            btn.setTextColor(if (active) white else obsidian)
        }
    }

    private fun handleStartLock() {
        if (LockPrefs.isLocked(this)) {
            Toast.makeText(this, "লক ইতিমধ্যে সক্রিয় রয়েছে।", Toast.LENGTH_SHORT).show()
            return
        }

        if (!isAccessibilityEnabled()) {
            Toast.makeText(this, "প্রথমে Accessibility সার্ভিস চালু করুন।", Toast.LENGTH_LONG).show()
            return
        }

        if (!isDeviceAdminEnabled()) {
            Toast.makeText(this, "প্রথমে আনইনস্টল সুরক্ষা (Device Admin) চালু করুন।", Toast.LENGTH_LONG).show()
            return
        }

        if (!cbConfirm.isChecked) {
            Toast.makeText(this, "প্রতিশ্রুতির শর্তে টিক চিহ্ন দিন।", Toast.LENGTH_SHORT).show()
            return
        }

        val customText = etCustomDays.text.toString().trim()
        val days = if (customText.isNotEmpty()) {
            (customText.toIntOrNull() ?: selectedDays).coerceIn(1, 365)
        } else {
            selectedDays
        }

        val durationMs = days * 24L * 60L * 60L * 1000L
        LockPrefs.activateLock(
            ctx = this,
            durationMillis = durationMs,
            lockFullSettings = cbLockFullSettings.isChecked,
            lockPrivateDns = cbLockPrivateDns.isChecked,
            keywordBlock = cbKeywordBlock.isChecked
        )

        cbConfirm.isChecked = false
        renderState()
        Toast.makeText(this, "${LockPrefs.toBnDigits(days)} দিনের কঠোর লক সক্রিয় হয়েছে!", Toast.LENGTH_LONG).show()
    }

    private fun renderState() {
        val accOk = isAccessibilityEnabled()
        val adminOk = isDeviceAdminEnabled()
        val emerald = ContextCompat.getColor(this, R.color.ns_emerald)
        val danger = ContextCompat.getColor(this, R.color.ns_danger)

        tvAccessibilityStatus.text = if (accOk) "Accessibility Service: চালু আছে" else "Accessibility Service: বন্ধ"
        tvAccessibilityStatus.setTextColor(if (accOk) emerald else danger)

        tvAdminStatus.text = if (adminOk) "Device Admin (আনইনস্টল লক): চালু আছে" else "Device Admin (আনইনস্টল লক): বন্ধ"
        tvAdminStatus.setTextColor(if (adminOk) emerald else danger)

        val remaining = LockPrefs.getRemainingMillis(this)
        val locked = remaining > 0L

        tvBlockedCount.text = "প্রতিরোধকৃত চেষ্টা: ${LockPrefs.toBnDigits(LockPrefs.getBlockedCount(this))} বার"

        if (locked) {
            tvStatusLabel.text = "কঠোর সময়-লক সক্রিয় (Settings ও DNS সুরক্ষিত)"
            tvCountdownMain.text = LockPrefs.formatRemainingBn(remaining)
            tvExpiresAt.text = "মেয়াদ শেষ: ${LockPrefs.formatDateBn(LockPrefs.getExpiresAt(this))}"
            cardSetupLock.visibility = View.GONE
            btnEnableAccessibility.isEnabled = false
            btnEnableAdmin.isEnabled = false
        } else {
            tvStatusLabel.text = "অবস্থা: লক এখনো চালু হয়নি"
            tvCountdownMain.text = "০০ দিন  ০০:০০:০০"
            tvExpiresAt.text = "নিচে অনুমতিগুলো চালু করে সময় নির্ধারণ করুন।"
            cardSetupLock.visibility = View.VISIBLE
            btnEnableAccessibility.isEnabled = true
            btnEnableAdmin.isEnabled = true
        }
    }

    private fun isAccessibilityEnabled(): Boolean {
        val enabled = Settings.Secure.getString(
            contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        val expected = "${packageName}/${NoorAccessibilityService::class.java.name}"
        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabled)
        while (splitter.hasNext()) {
            val svc = splitter.next()
            if (svc.equals(expected, ignoreCase = true) || svc.contains("NoorAccessibilityService")) {
                return true
            }
        }
        return false
    }

    private fun isDeviceAdminEnabled(): Boolean {
        val dpm = getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val component = ComponentName(this, NoorDeviceAdminReceiver::class.java)
        return dpm.isAdminActive(component)
    }
}

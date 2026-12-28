package com.noorshield.guard

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class BlockedActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_REASON = "extra_reason"
    }

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var tvCountdown: TextView

    private val ticker = object : Runnable {
        override fun run() {
            val remaining = LockPrefs.getRemainingMillis(this@BlockedActivity)
            tvCountdown.text = LockPrefs.formatRemainingBn(remaining)
            if (remaining > 0L) {
                handler.postDelayed(this, 1000L)
            } else {
                finish()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_blocked)

        tvCountdown = findViewById(R.id.tvBlockCountdown)
        val tvReason = findViewById<TextView>(R.id.tvBlockReason)
        val reason = intent.getStringExtra(EXTRA_REASON)
        if (!reason.isNullOrBlank()) {
            tvReason.text = reason
        }

        findViewById<Button>(R.id.btnReturnHome).setOnClickListener {
            val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_HOME)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            startActivity(homeIntent)
            finish()
        }
    }

    override fun onResume() {
        super.onResume()
        handler.post(ticker)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(ticker)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(homeIntent)
        finish()
    }
}

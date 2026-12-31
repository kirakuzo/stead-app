package app.stead.living;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Lightweight native fallback screen displayed in an isolated process (:crash)
 * whenever an uncaught launch/runtime error occurs, allowing one-tap copy of the stack trace.
 */
public final class CrashActivity extends Activity {

    public static final String EXTRA_REPORT = "crash_report";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        String report = getIntent() != null ? getIntent().getStringExtra(EXTRA_REPORT) : null;
        if (report == null || report.trim().isEmpty()) {
            report = getSharedPreferences("stead_crash_prefs", MODE_PRIVATE)
                    .getString("last_crash", "No crash details recorded.");
        }
        final String finalReport = report;
        final float dp = getResources().getDisplayMetrics().density;
        final int pad = Math.round(20f * dp);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#F6F4EF"));
        root.setPadding(pad, Math.round(48f * dp), pad, pad);

        TextView title = new TextView(this);
        title.setText("Stead paused after an error");
        title.setTextColor(Color.parseColor("#1C2422"));
        title.setTextSize(20f);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Copy the details below and share them so we can fix this right away.");
        sub.setTextColor(Color.parseColor("#586360"));
        sub.setTextSize(14f);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = Math.round(8f * dp);
        subLp.bottomMargin = Math.round(14f * dp);
        root.addView(sub, subLp);

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        actions.setGravity(Gravity.START);

        Button copyBtn = new Button(this);
        copyBtn.setText("Copy Error");
        copyBtn.setBackgroundColor(Color.parseColor("#1F6F63"));
        copyBtn.setTextColor(Color.WHITE);
        copyBtn.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("Stead Crash Report", finalReport));
                Toast.makeText(this, "Error details copied", Toast.LENGTH_SHORT).show();
            }
        });
        actions.addView(copyBtn);

        Button retryBtn = new Button(this);
        retryBtn.setText("Retry");
        LinearLayout.LayoutParams retryLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        retryLp.leftMargin = Math.round(12f * dp);
        retryBtn.setOnClickListener(v -> {
            Intent restart = new Intent(this, MainActivity.class);
            restart.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            startActivity(restart);
            finish();
        });
        actions.addView(retryBtn, retryLp);

        LinearLayout.LayoutParams actLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        actLp.bottomMargin = Math.round(16f * dp);
        root.addView(actions, actLp);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#FFFFFF"));
        TextView trace = new TextView(this);
        trace.setText(finalReport);
        trace.setTextColor(Color.parseColor("#1C2422"));
        trace.setTextSize(11f);
        trace.setTypeface(Typeface.MONOSPACE);
        trace.setTextIsSelectable(true);
        int innerPad = Math.round(14f * dp);
        trace.setPadding(innerPad, innerPad, innerPad, innerPad);
        scroll.addView(trace);

        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        root.addView(scroll, scrollLp);

        setContentView(root);
    }
}

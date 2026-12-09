package com.mavcodeai.voizy;
import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
public class SetupActivity extends Activity {
    @Override public void onCreate(Bundle b){super.onCreate(b);LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(24,24,24,24);TextView t=new TextView(this);t.setText("Voizy Keyboard\nEnable the keyboard, grant microphone permission, and select it. On-device speech models must already be available. No cloud fallback.");l.addView(t);Button mic=new Button(this);mic.setText("Grant microphone permission");mic.setOnClickListener(v->requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},1));l.addView(mic);Button settings=new Button(this);settings.setText("Enable keyboard");settings.setOnClickListener(v->startActivity(new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS)));l.addView(settings);Button select=new Button(this);select.setText("Select keyboard");select.setOnClickListener(v->getSystemService(InputMethodManager.class).showInputMethodPicker());l.addView(select);setContentView(l);}
}

package io.github.sphw7703.elmotion;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveFilePlugin.class);   // 다운로드 폴더 저장 (tools/android/SaveFilePlugin.java)
        super.onCreate(savedInstanceState);
    }
}

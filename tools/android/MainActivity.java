package io.github.sphw7703.elmotion;

import android.os.Bundle;
import android.webkit.WebSettings;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveFilePlugin.class);   // 다운로드 폴더 저장 (tools/android/SaveFilePlugin.java)
        super.onCreate(savedInstanceState);
        // 휴대폰 글자 크기를 아주 크게 해도 글자가 겹치지 않게 130%까지만 따른다 (2026-12-27)
        WebSettings s = getBridge().getWebView().getSettings();
        s.setTextZoom(Math.min(s.getTextZoom(), 130));
    }
}

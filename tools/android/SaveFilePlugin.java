package io.github.sphw7703.elmotion;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * elMotion: 앱 캐시에 써 둔 파일을 기기의 공용 '다운로드/<folder>' 폴더로 복사한다 (2026-12-07).
 * 안드로이드 10 이상은 MediaStore.Downloads를 쓰므로 저장소 권한이 필요 없다. 파일 복사는 이 쪽(네이티브)에서 해서
 * 큰 영상도 웹뷰 브리지를 지나지 않는다.
 */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    /** 최소 모드(세로 9:16 화면 하나)일 때 화면을 세로로 고정한다 (2026-12-24). on=false면 기기 설정대로 */
    @PluginMethod
    public void portrait(final PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                getActivity().setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                call.resolve();
            }
        });
    }

    @PluginMethod
    public void saveToDownloads(final PluginCall call) {
        final String src = call.getString("path");
        final String name = call.getString("name");
        final String mime = call.getString("mime", "application/octet-stream");
        final String folder = call.getString("folder", "elMotion");
        if (src == null || name == null) {
            call.reject("path와 name이 필요해요");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("안드로이드 9 이하는 공유 창으로 저장해 주세요");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String p = Uri.parse(src).getPath();
                    File in = new File(p != null ? p : src);
                    if (!in.exists()) throw new IOException("저장할 파일이 없어요");
                    ContentResolver cr = getContext().getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + folder);
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new IOException("다운로드 폴더에 파일을 만들지 못했어요");
                    try {
                        InputStream is = new FileInputStream(in);
                        try {
                            OutputStream os = cr.openOutputStream(uri);
                            if (os == null) throw new IOException("파일을 열지 못했어요");
                            try {
                                byte[] buf = new byte[256 * 1024];
                                int n;
                                while ((n = is.read(buf)) > 0) os.write(buf, 0, n);
                                os.flush();
                            } finally {
                                os.close();
                            }
                        } finally {
                            is.close();
                        }
                        ContentValues done = new ContentValues();
                        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                        cr.update(uri, done, null, null);
                    } catch (IOException e) {
                        cr.delete(uri, null, null);   // 반쯤 쓴 파일을 남기지 않는다
                        throw e;
                    }
                    JSObject ret = new JSObject();
                    ret.put("uri", uri.toString());
                    ret.put("where", "다운로드/" + folder);
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject(e.getMessage() != null ? e.getMessage() : "저장하지 못했어요");
                }
            }
        }).start();
    }
}

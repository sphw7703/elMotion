# elMotion 안드로이드 APK 만들기·설치

## 한 번만 하는 준비 (Firebase)
1. Firebase 콘솔에서 프로젝트 만들기 → Authentication → 로그인 방법에서 Google, Apple 켜기.
2. Authentication → 설정 → 승인된 도메인에 `sphw7703.github.io` 추가.
3. Firestore Database 만들기(프로덕션 모드) → 규칙에 아래를 붙여 넣고 게시.
   ```
   rules_version = '2';
   service cloud.firestore { match /databases/{db}/documents {
     match /users/{uid}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }
   } }
   ```
4. 프로젝트 설정 → 내 앱: 웹 앱(</>) 추가 → firebaseConfig 값을 `firebase-config.js`에 붙여 넣기.
5. 같은 곳에서 안드로이드 앱 추가: 패키지 이름 `io.github.sphw7703.elmotion`, SHA-1은 아래 '고정 키스토어'의 값. `google-services.json` 다운로드.
6. Apple: Apple Developer에서 Services ID·키(.p8)를 만들고 Firebase의 Apple 로그인 설정에 입력 (Firebase 안내 화면의 순서대로).

## 고정 키스토어 (한 번만, PC에서)
```
keytool -genkeypair -v -keystore elmotion.keystore -alias elmotion -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 elmotion.keystore        # 이 출력 전체가 ANDROID_KEYSTORE_BASE64
keytool -list -v -keystore elmotion.keystore -alias elmotion | grep SHA1   # 이 값을 Firebase에 등록
```
키스토어 파일은 저장소에 올리지 말고 안전한 곳에 보관하세요. 잃어버리면 앱을 덮어 설치할 수 없어요.

## GitHub 비밀값 (저장소 Settings → Secrets and variables → Actions)
| 이름 | 값 |
|---|---|
| GOOGLE_SERVICES_JSON | google-services.json 파일 내용 전체 |
| ANDROID_KEYSTORE_BASE64 | 위 base64 출력 |
| ANDROID_KEYSTORE_PASSWORD | 키스토어 비밀번호 |
| ANDROID_KEY_ALIAS | elmotion |
| ANDROID_KEY_PASSWORD | 키 비밀번호(같으면 생략 가능) |

## APK 만들기
Actions 탭 → Android APK → Run workflow. 끝나면 실행 화면 맨 아래 Artifacts의 `elMotion-apk`를 받아 압축을 풉니다.
(`apk-0.16.1` 같은 태그를 올리면 Releases에도 붙어요.)

## 휴대폰에 설치
1. `elMotion.apk`를 휴대폰으로 옮기기(드라이브·USB·메신저).
2. 파일을 열면 '출처를 알 수 없는 앱' 허용 창이 떠요 → 이 앱(파일/크롬)에 한해 허용.
3. 설치 → 열기. 업데이트는 같은 키스토어로 만든 APK를 덮어 설치하면 돼요.

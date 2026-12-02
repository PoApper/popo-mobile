# 온보딩·인수인계 가이드

popo-mobile을 처음 맡는 사람이 **빌드 → PR → 테스트 트랙 제출**까지 혼자 해 볼 수 있게 순서대로 정리한 문서입니다. 명령어와 버전의 기준은 이 저장소(`README.md`, `android/README.md`, `ios/README.md`, `CLAUDE.md`)입니다. 예전 [Google Docs 온보딩 가이드](https://docs.google.com/document/d/1C1s7IaPpp15jBgNyjjILGEaj8Z3KVOKeSJ1uovLf53A/edit?tab=t.0)는 스토어 콘솔·Xcode 화면 스크린샷을 볼 때만 참고하고, 거기 적힌 버전 숫자는 믿지 않습니다.

이 저장소는 public입니다. 계정, 비밀번호, 인증 파일, 담당자 연락처는 커밋·PR·이슈에 남기지 않습니다.

## 1. 먼저 받아야 하는 것

문서로는 해결되지 않습니다. 인계자에게 직접 받고, 하나라도 없으면 아래 실습이 중간에 멈춥니다. Play 테스터 수락과 Closed testing 심사는 하루쯤 걸리므로 **권한 초대부터 첫날에** 요청합니다.

| 항목               | 무엇을                                                                              | 없으면 막히는 곳            |
| ------------------ | ----------------------------------------------------------------------------------- | --------------------------- |
| GitHub             | `PoApper/popo-mobile` 쓰기 권한                                                     | PR                          |
| Firebase 설정 파일 | `android/app/google-services.json`, `ios/GoogleService-Info.plist` (+ 콘솔 권한)    | 첫 빌드                     |
| `.env` 값          | `POPO_KEYSTORE_PASSWORD`                                                            | Android 릴리즈 빌드         |
| Android 서명 키    | `popo-release-key.keystore` → `android/app/`에 복사                                 | Android 릴리즈 빌드         |
| iOS 서명           | Apple Distribution 인증서(개인 키 포함) + `Release` 프로비저닝 프로파일 — 아래 참고 | iOS archive                 |
| App Store Connect  | 팀 초대(앱 업로드 가능한 역할), TestFlight 내부 테스터 등록                         | iOS 업로드, TestFlight      |
| Play Console       | 릴리즈 권한, Closed testing 테스터 등록(Gmail만 가능, 본인이 초대를 수락해야 함)    | Android 업로드, 테스트 설치 |
| e2e 테스트 계정    | dev 서버 테스트 계정(iOS용·Android용 따로) → `e2e/.env.local`                       | 회귀 테스트                 |
| 사람               | Apple 계정 소유자, POPO 서버 담당자, Paxi 서버 담당자의 연락처                      | 인증서 갱신, 서버 문제      |

### iOS 서명은 둘 중 하나로 받습니다

배포 인증서의 개인 키는 **CSR을 만든 Mac의 키체인에만** 있습니다. `.cer` 파일만 받아서는 서명할 수 없습니다.

- **A. 인계자 Mac에서 내보내기(빠름):** 키체인 접근 → "내 인증서" → Apple Distribution 인증서 우클릭 → 내보내기 → `.p12`. `.p12`와 비밀번호, `Release.mobileprovision`을 받아 더블클릭으로 설치합니다.
- **B. 내 Mac에서 새로 발급(계정 소유자 필요):** `ios/README.md` "배포 인증서 갱신" 절차를 그대로 따릅니다. 내 Mac에서 CSR을 만들어 계정 소유자에게 보내고 `.cer`와 다시 받은 `Release` 프로파일을 설치합니다.

어느 쪽이든 `security find-identity -v -p codesigning`에 Apple Distribution이 valid로 1개 보이면 됩니다. Apple Developer 계정은 개인 멤버십이라 **인증서 재발급과 약관 수락은 계정 소유자만** 할 수 있습니다. 현재 인증서는 2027-10-24에 만료됩니다.

## 2. 개발 환경 설치

의존 관계가 있어 순서대로 설치합니다.

```bash
# 1. Homebrew
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 2. Node.js(>= 18), Watchman, CocoaPods, pre-commit, Maestro
brew install node watchman cocoapods pre-commit
brew install mobile-dev-inc/tap/maestro

# 3. JDK 17 — sudo 비밀번호를 묻습니다. 에디터 내장 터미널이 아닌 일반 터미널에서 실행합니다.
brew install --cask zulu@17
```

**Xcode**는 App Store에서 설치합니다(CLI Tools만으로는 부족). 설치 후:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
xcodebuild -downloadPlatform iOS      # 시뮬레이터 런타임은 따로 받아야 합니다
xcrun simctl list devices available   # 확인
```

**Android Studio**를 설치하고 SDK Manager에서 아래를 확인합니다. 숫자의 기준은 `android/build.gradle`입니다.

- SDK Platforms: Android 16 (API 36)
- SDK Tools: Build-Tools 36.1.0, NDK (Side by side) 27.1.12297006, CMake 3.22.1, Android Emulator, Platform-Tools
- AVD는 **Google Play가 들어간 이미지**(Pixel 9 Pro 계열)로 만듭니다. Play가 없으면 FCM 토큰을 받지 못합니다.

`~/.zshrc`에 추가하고 새 터미널을 엽니다.

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools
```

## 3. 실습 순서

각 단계가 끝나야 다음 단계가 의미가 있습니다.

### 3-1. dev 빌드를 양 플랫폼에서 띄우기

```bash
git clone https://github.com/PoApper/popo-mobile.git && cd popo-mobile
npm install
cp .env.example .env            # POPO_KEYSTORE_PASSWORD 채우기
# Firebase 설정 파일 2개를 1번 표의 경로에 복사
cd ios && pod install && cd ..

npm run ios                     # dev 서버에 붙습니다
npm run android                 # 에뮬레이터를 먼저 켜 둡니다
```

로그인해서 홈, 예약, Paxi 방 목록까지 눌러 봅니다.

### 3-2. 회귀 테스트 한 번 돌리기

앱 코드를 바꾼 PR은 올리기 전에 이 과정을 거칩니다. 절차는 `.claude/skills/mobile-regression/SKILL.md`에 있습니다.

```bash
cp e2e/.env.example e2e/.env.local   # 받은 테스트 계정 입력 (커밋 금지)
npm run start                        # Metro
e2e/run.sh                           # smoke: 하단 탭 4개 × iOS/Android × 한국어/영어
```

### 3-3. 작은 PR 하나를 끝까지

가벼운 이슈 하나를 골라 브랜치 → `npm run pc`(포맷·린트·타입체크) → e2e 스크린샷 첨부(`e2e/publish.sh`) → PR → squash merge까지 해 봅니다. 규칙은 `CLAUDE.md`의 "Git Workflow", "모바일 회귀 테스트", "CI"에 있습니다.

### 3-4. 테스트 트랙에 제출하기

Claude Code에서 `/popo-release`를 실행하면 버전 범프·빌드·IPA 내보내기까지 진행됩니다. 수동 절차는 `README.md` "배포"에 있습니다. 실습에서는 **업로드 위치만 테스트 트랙으로** 바꿉니다.

- **Android — Closed testing:** Play Console → 테스트 및 출시 → 테스트 → 비공개 테스트 → 트랙 관리 → 새 버전 만들기 → AAB 업로드 → 노트 작성 → 검토 요청. 심사에 하루쯤 걸리고, 통과 후 테스터로 등록된 계정이 `https://play.google.com/apps/testing/com.popomobile`에서 설치합니다.
- **iOS — TestFlight:** Transporter로 IPA를 올리면 App Store 심사에 제출하지 않아도 TestFlight 내부 테스터에게 바로 풀립니다(처리에 10~20분). App Store Connect에서 "심사에 추가"만 누르지 않으면 사용자에게 나가지 않습니다.

테스트 제출도 번호를 소모합니다.

- Android `ANDROID_VERSION_CODE`는 한 번 올린 값을 다시 쓸 수 없습니다. 실습에 쓴 다음 값부터 실제 릴리즈에 씁니다.
- iOS는 이미 출시된 `MARKETING_VERSION`으로는 새 빌드를 올릴 수 없습니다(해당 버전 트레인이 닫힘). 실습에서도 다음 버전 번호를 쓰고, 같은 버전을 다시 올릴 때는 `CURRENT_PROJECT_VERSION`을 올립니다.
- 실습용 버전 범프는 커밋하지 않습니다. 버전 범프 커밋은 실제 릴리즈의 `/release-pr`에서만 만듭니다.

dev 서버를 보는 빌드를 올리고 싶으면 Android는 `npm run android:aab:dev`, iOS는 archive의 `-configuration`을 `ReleaseDev`로 바꿉니다.

### 3-5. 실기기에서 확인하기

테스트 트랙에서 받은 앱으로 에뮬레이터가 검증하지 못하는 것을 확인합니다: 로그인, 푸시 알림 수신과 탭했을 때 이동, Paxi 채팅 송수신, 공유 링크로 앱 열기.

## 4. 에뮬레이터 팁

- **iOS 시뮬레이터 키보드:** 입력창을 누르고 `Cmd + K`로 화면 키보드를 띄웁니다. I/O → Keyboard → Connect Hardware Keyboard를 켜면 Mac 키보드로 입력됩니다. 키보드가 화면을 가리는지 볼 때는 화면 키보드를 띄운 채로 확인합니다.
- **Android 에뮬레이터 키보드:** Settings → System → Keyboard → Physical keyboard → "Show on-screen keyboard"를 켭니다. Gboard 설정의 "Use stylus to write in text fields"는 끕니다. 에뮬레이터 창 `...` → Settings → "Send keyboard shortcuts to"는 Virtual device로 둡니다.
- **Android에서 번들을 못 찾을 때:** `Cmd + M` → Settings → "Debug server host & port for device"가 `localhost:8081`인지 확인하고 Reload합니다.
- **Android 로그:** `npm run android:log`

## 5. 환경 설정 트러블슈팅

빌드 캐시 문제는 `android/README.md` "Troubleshooting", `ios/README.md` "캐시 제거"를 봅니다. 여기는 처음 세팅할 때 만나는 것만 모았습니다.

| 증상                                                                 | 원인과 해결                                                                                                                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pod install`에서 `SDK "iphoneos" cannot be located`                 | active developer directory가 CLI Tools입니다. `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`                                                  |
| `pod install`이 Firebase spec을 찾지 못함                            | `pod install --repo-update`                                                                                                                                      |
| `npm run ios`에서 `iOS devices or simulators not detected`           | 시뮬레이터 런타임이 없습니다. `xcodebuild -downloadPlatform iOS`                                                                                                 |
| `npm run android`에서 `No connected devices!`                        | 에뮬레이터가 꺼져 있습니다. `emulator -list-avds` → `emulator -avd <이름>` → `adb shell getprop sys.boot_completed`가 `1`이 될 때까지 대기                       |
| 에뮬레이터 `FATAL: Cannot find AVD system path`                      | AVD가 참조하는 시스템 이미지가 설치되어 있지 않습니다. SDK Manager에서 해당 이미지를 설치합니다                                                                  |
| Android 빌드가 JDK를 찾지 못함                                       | `JAVA_HOME` 미설정. 2번의 `~/.zshrc` 설정 후 새 터미널                                                                                                           |
| `npm run pc`에서 `prettier: command not found`                       | `npm install`을 먼저 실행합니다                                                                                                                                  |
| Android 릴리즈 빌드가 `validateSigningProdRelease`에서 실패          | keystore 파일이 `android/app/`에 없거나 `.env`의 `POPO_KEYSTORE_PASSWORD`가 틀렸습니다                                                                           |
| iOS archive가 `doesn't include signing certificate`로 실패           | 만료된 옛 `Release` 프로파일이 남아 있거나 프로파일 내부 이름이 `Release`가 아닙니다. `ios/README.md` "배포 인증서 갱신"의 확인 명령을 따릅니다                  |
| iOS archive가 Metro 모듈 해석 오류로 실패                            | `npm ci && watchman watch-del-all` 후 다시 archive                                                                                                               |
| Transporter 업로드가 `required contracts ... (403)`으로 막힘         | 계정 소유자가 Apple 약관을 수락해야 합니다. 재빌드는 필요 없습니다(`ios/README.md`)                                                                              |
| 스토어·에뮬레이터 Android 앱이 FCM 토큰을 받지 못함(`ACCESS_DENIED`) | GCP 콘솔의 Android API 키 "앱 제한"에 `com.popomobile` + 해당 서명 키 SHA-1이 없습니다. 디버그 키, 업로드 키, **Play 앱 서명 키** 세 개가 모두 등록되어야 합니다 |

## 6. 문서에 없던 함정

- **`pod install`은 `project.pbxproj` 서식을 바꿉니다**(`OTHER_LDFLAGS` 배열화 등). 버전 범프 커밋에는 버전 줄만 남기고 나머지 변경은 되돌립니다.
- **Paxi 채팅은 서버 버전에 의존합니다.** `paxi-popo-nest-api`가 v1.2.1 이전으로 롤백되면 채팅 입력창이 영구 비활성화됩니다(`CLAUDE.md` "Real-Time Chat").
- **두 서버 모두 쿠키 인증만 지원합니다.** `api.ts`와 `paxi_api.ts`의 interceptor는 독립이라 한쪽을 고치면 다른 쪽도 고쳐야 합니다.
- **캡처에 개인정보가 찍히는 화면**(장비 신청서 공지의 담당자 연락처, 내 정보의 계정 이메일)은 PR에 올리지 않습니다.
- **e2e가 무더기로 실패하면 로그보다 실패 스크린샷을 먼저 봅니다**(`e2e/output/.raw/<조합>/…/screenshots/`). 자주 나온 원인:
  - Android 알림창이 열린 채 남아 뒤 흐름이 연쇄 실패 → `adb shell cmd statusbar collapse` 후 실패한 흐름만 `--keep`으로 재실행
  - 에뮬레이터 Gboard가 한국어로 바뀌어 이메일이 한글로 입력됨 → 키보드의 지구본 키로 영어로 되돌림
  - 시스템 앱의 "응답하지 않음" 대화상자가 화면을 덮음 → `adb shell settings put global hide_error_dialogs 1`(끝나면 `settings delete`로 원복)
  - 에뮬레이터를 스냅샷에서 깨운 직후 푸시가 오지 않음 → `adb shell cmd connectivity airplane-mode enable` 후 `disable`
  - iOS 로그에 `No space left on device` → 호스트 스왑이 디스크를 채운 것. `--platforms`로 한 기기씩 실행

## 7. 현재 상태 (2026-12-02 기준)

최신 릴리즈는 v1.14.1(Android versionCode 82, iOS build 1)입니다. 아래는 이 시점의 스냅샷이므로 각 이슈·PR에서 최신 상태를 확인합니다.

### 기한이 있는 일

| 기한                        | 내용                                              | 상태                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2027-04                     | App Store가 iOS 27 SDK(Xcode 27 이상) 빌드를 요구 | React Native 0.88.1 업그레이드 PR #359가 열려 있습니다. Xcode 27 빌드, 실기기, prod·릴리즈 빌드, iOS 딥링크가 미확인입니다(PR 본문 "확인하지 못한 것"). **가장 먼저 이어받을 일** |
| 2027-10-24                  | iOS 배포 인증서·`Release` 프로파일 만료           | 한 달 전에 `ios/README.md` 절차로 갱신                                                                                                                                            |
| Play Console 이슈 상세 참고 | Play의 코드 축소·난독화 경고                      | #357로 R8을 켰습니다. 그 뒤 스토어 빌드가 아직 없어 실기기 동작과 Play 점수는 다음 릴리즈에서 확인합니다                                                                          |
| 2026-08-31 (지남)           | Play target API 36                                | 대응 완료(`compileSdk`/`targetSdk` 36)                                                                                                                                            |

### 열려 있는 주요 이슈

- #342 — iOS에서 앱을 켜 둔 상태로 받은 푸시가 보이지 않습니다. 서버 푸시 설정이 원인이라 서버 수정이 필요합니다.
- #346 — 한 기기의 푸시 키가 여러 계정에 등록되어 다른 계정의 알림을 받습니다. 두 서버 모두 수정이 필요한 설계 이슈입니다.
- #87 — 영어 지원. 앱 화면은 끝났고, 푸시 문구 언어는 서버가 미구현입니다(앱은 키 등록 시 `locale`을 이미 보냅니다).
- #304 — React Native 업그레이드(PR #359).
- #231~#237 — 리팩토링 후보. 급하지 않습니다.

### 알고 있어야 하는 결정

- **언어:** 앱 내 스위처 저장값이 기기 언어보다 우선합니다. OS의 앱별 언어 메뉴는 입구가 둘이 되지 않도록 **일부러 선언하지 않았습니다.** 서버 데이터는 영문 필드가 있으면 쓰고 없으면 한글로 폴백하며, 앱에서 임의로 영어를 만들지 않습니다.
- **iOS 서명 자동화는 하지 않습니다.** App Store Connect API 키 방식은 Admin 키가 필요해 계정 소유자가 보류했습니다. 연 1회 수동 갱신을 유지합니다.
- **포그라운드 푸시는 인앱 배너로 보여 줍니다**(v1.14.0). 시스템 알림을 직접 띄우던 방식은 제거했습니다.
- **서버 저장소는 담당자가 따로 있습니다.** 서버 쪽 원인을 찾으면 직접 고치지 말고 이 저장소 이슈로 정리해 담당자에게 넘깁니다.

### 일하는 방식

- 릴리즈: `/popo-release`(빌드·업로드) → `/release-pr`(버전 범프 커밋·PR·GitHub Release). 버전 규칙과 릴리즈 노트 규칙은 `CLAUDE.md` "Release & Versioning".
- PR: squash merge만 사용, 앱 코드를 바꾸면 e2e 스크린샷 첨부.
- 에이전트용 규칙은 `CLAUDE.md`와 `AGENTS.md`, 커맨드는 `.claude/commands/`, 스킬은 `.claude/skills/`에 있습니다.

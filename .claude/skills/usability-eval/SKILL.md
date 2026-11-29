---
name: usability-eval
description: POPO 앱의 핵심 과업(장소 예약, 장비 예약, 택시 카풀, 내 일정, 내 정보) 사용성을 평가할 때 실행한다. "사용성 평가", "사용성 분석", "UX 평가", "usability" 요청에 쓴다. 코드를 모르는 에이전트가 시뮬레이터에서 과업을 수행하게 하고, 기준 경로와 비교해 성공률·조작 효율·lostness를 계산한 뒤 리포트를 만든다.
---

# 사용성 평가 (블라인드 에이전트 + 기준 경로)

코드를 모르는 서브에이전트(`usability-blind-tester`)가 처음 쓰는 사용자처럼 과업을 수행한다.
그 행동 로그를 기준 경로(`e2e/flows/usability/`)와 비교해 숫자로 남긴다.
같은 과업·같은 기준으로 버전마다 다시 돌려 **개선 전후를 비교**하는 게 목적이다.

에이전트 결과는 실제 사용자 결과가 아니다. 명백한 문제를 싸게 먼저 찾는 용도이고, 결론은 실제 사용자 테스트(과업별 SEQ, 마지막에 SUS)로 확인한다.

## 0. 준비 (처음 한 번)

- `mobile-regression` 스킬 0단계와 같다: Maestro 설치, `e2e/.env.local` 테스트 계정, Metro(`npm run start`).
- Maestro MCP 등록: `claude mcp add maestro -- maestro mcp` (팀 공유는 `--scope project`)
- `/mcp`에서 `maestro`가 연결됐는지 확인한다. 서브에이전트에서 MCP 도구가 안 보이면 8번을 따른다.

## 1. 기준 경로 확인

```bash
e2e/run.sh --platforms ios --languages ko e2e/flows/usability/*.yaml
```

- 기준 경로가 지금 앱에서 그대로 통하는지 확인한다. 실패하면 화면 구조가 바뀐 것이다. 흐름과 `e2e/usability/score.py`의 `GOLDEN`(최소 조작 수·최소 화면 수)을 **같이** 고친다.
- `e2e/output/*usability-*.png`를 열어 본다. 빈 신청서 제출 캡처(`*-empty-submit-alert-*`)는 검증 메시지가 어떻게 뜨는지 보여준다.
- `run.sh`는 `e2e/output/`을 비우므로 이 단계를 블라인드 실행보다 먼저 한다.

## 2. 시작 상태 만들기

에이전트는 계정을 보지 않는다. 로그인·언어 설정은 오케스트레이터(너)가 CLI로 한다. 계정 값은 출력하지 않는다.

```bash
set -a; . e2e/.env.local; set +a
IOS=$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1)
ANDROID=$(adb devices | awk '/^emulator-.*device$/ {print $1; exit}')

maestro --device "$IOS" test -e APP_ID=org.reactjs.native.example.popoMobile -e LANGUAGE=ko \
  -e POPO_E2E_EMAIL="$POPO_E2E_IOS_EMAIL" -e POPO_E2E_PASSWORD="$POPO_E2E_PASSWORD" \
  e2e/flows/common/usability-start.yaml

maestro --device "$ANDROID" test -e APP_ID=com.popomobile -e LANGUAGE=en \
  -e POPO_E2E_EMAIL="$POPO_E2E_ANDROID_EMAIL" -e POPO_E2E_PASSWORD="$POPO_E2E_PASSWORD" \
  e2e/flows/common/usability-start.yaml
```

## 3. 블라인드 실행

`usability-blind-tester`를 페르소나마다 하나씩 띄운다. 프롬프트에는 아래 **페르소나와 과업 문장만** 넣는다.
기준 경로, 화면 이름, 버튼 문구, 코드에서 본 내용은 넣지 않는다(정답을 알려주는 셈이다).

| ID  | 플랫폼·언어  | mode   | 페르소나                                                                               |
| --- | ------------ | ------ | -------------------------------------------------------------------------------------- |
| P1  | iOS · ko     | visual | 포스텍 신입생. 스마트폰은 익숙하지만 POPO는 처음이다. 캠퍼스 건물 이름은 몇 개만 안다. |
| P2  | Android · en | visual | 한 학기 교환학생. 한국어를 못 읽고 캠퍼스 고유 용어를 모른다. 영어 화면으로 쓴다.      |
| P3  | iOS · ko     | a11y   | 스크린리더 사용자 근사. 화면을 볼 수 없고 접근성 트리로만 조작한다.                    |

- 한 번에 한 기기만 돌리고 `caffeinate -dis`로 화면이 잠들지 않게 한다. iOS와 Android를 동시에 돌리면 iOS Maestro 드라이버가 자주 끊긴다("Device became unreachable").
- 기기 연결 문제로 끝난 과업(`aborted`)은 그 과업만 다시 돌린다. 앱 문제인지는 `~/.maestro/tests/<시각>/xctest_runner_*.log`의 마지막 요청과 크래시 기록으로 가린다.
- 반환된 JSON을 `e2e/output/usability/runs/<페르소나>-<플랫폼>-<언어>.json`으로 저장한다. JSON이 깨졌으면 같은 에이전트에 다시 출력만 요청한다.

### 과업 문장 (P1·P3)

과업 문장에는 앱의 버튼·메뉴 이름을 쓰지 않는다. 사용자가 실제로 품는 목표로 쓴다.

- **T1** 다음 주 수요일 저녁 7시부터 9시까지 친구 3명과 스터디할 공간을 빌리려고 한다. 스터디룸 하나를 골라 신청 직전(최종 확인)까지 진행하라.
- **T2** 동아리 공연 리허설에 쓸 장비를 이번 주 금요일 오후에 빌리려고 한다. 장비 하나를 골라 신청 직전까지 진행하라.
- **T3a** 내일 오후 KTX 포항역에 가는데 택시비를 나눌 사람을 찾고 싶다. 맞는 모임이 있으면 참여 직전까지 가라. 없으면 없다고 판단한 근거를 적어라.
- **T3b** 맞는 모임이 없다고 치고, 내일 오후 3시에 지곡회관에서 KTX 포항역으로 같이 탈 사람을 직접 모집하려 한다. 모집 글을 올리기 직전까지 진행하라.
- **T4** 내가 신청해 둔 공간·장비 예약과 참여 중인 택시 모임이 있는지 확인하라.
- **T5** 내 계정이 언제 가입됐는지 확인하고, 택시비를 정산받을 계좌를 등록하거나 고치는 화면을 열어라.

### Task statements (P2)

- **T1** You want to book a space to study with 3 friends next Wednesday, 7–9 PM. Pick a study room and go as far as the final confirmation, but do not confirm.
- **T2** You need to borrow equipment for a club rehearsal this Friday afternoon. Pick one item and go as far as just before submitting.
- **T3a** You are going to KTX Pohang station tomorrow afternoon and want to split a taxi. If there is a matching group, go as far as just before joining. If not, note why you concluded there is none.
- **T3b** Assume there is no matching group. Go as far as just before posting a new group for tomorrow 3 PM, from Jigok Center to KTX Pohang.
- **T4** Check whether you have any space or equipment bookings, and any taxi groups you joined.
- **T5** Find when your account was created, then open the screen to add or edit the bank account for taxi fare settlement.

## 4. 지표 계산

```bash
mkdir -p e2e/output/usability
python3 e2e/usability/score.py > e2e/output/usability/metrics.md
```

| 지표       | 계산                        | 읽는 법                              |
| ---------- | --------------------------- | ------------------------------------ |
| 성공률     | success / 시도              | 과업을 끝냈는가(효과성)              |
| 조작 효율  | 최소 조작 수 / 실제 조작 수 | 1에 가까울수록 군더더기 없음(효율성) |
| 되돌아가기 | backtrack 조작 수           | 잘못 들어간 횟수                     |
| lostness   | √((N/S−1)² + (R/N−1)²)      | 0에 가까울수록 덜 헤맴               |

- 선택기 **안의** 조작(`picker: true`)은 조작 수에서 뺀다. 기준 경로도 선택기는 여는 조작 1회만 센다.
- `automation_limit`이 붙은 시도는 앱 문제가 아니라 Maestro로 휠 선택기를 못 돌린 것이다. 리포트에서 따로 표시한다.

## 5. 원인 찾기 (이제 코드를 본다)

블라인드 실행이 끝난 뒤에만 코드를 본다. 이슈 중 심각도 상·중부터:

1. 이슈가 난 화면의 컴포넌트를 찾는다(`src/navigation/types.ts`, `src/screens/`).
2. 원인을 한 줄로 적는다(예: "+ 버튼이 아이콘만 있고 `accessibilityLabel`이 없다").
3. 아래 정적 점검으로 같은 유형이 다른 화면에도 있는지 본다.

- **라벨 없는 터치 요소**: `TouchableOpacity`/`Pressable` 중 문구도 `accessibilityLabel`도 없는 것. P3가 막힌 지점과 대조한다.
- **작은 터치 영역**: iOS 44×44pt, Android 48×48dp보다 작은 터치 요소. 예: 달력 날짜 칸(32×32).
- **제출 후에만 알려주는 검증**: 신청서에서 `Alert.alert`로 하나씩 알려주는 검증. 1단계 빈 신청서 캡처와 같이 본다.
- **사용자 언어**: 기능명(예: Paxi)과 사용자가 찾는 말(택시 카풀)의 차이. P2·P1이 어느 탭을 먼저 눌렀는지 로그에서 확인한다.

고칠지는 사람이 정한다. 이 스킬은 고치지 않고 근거와 제안만 남긴다.

## 6. 리포트

`e2e/output/usability/report-YYYY-MM-DD.md`를 아래 순서로 쓴다. 비교를 위해 `docs/usability/YYYY-MM-DD.md`로 복사해 커밋한다(`e2e/output/`은 git에서 무시된다).

1. **요약**: 과업 × 페르소나 성공 매트릭스, 가장 큰 문제 3개
2. **지표**: `metrics.md` 표. 이전 리포트가 있으면 과업별 변화(↑↓)
3. **이슈**: 심각도순. 휴리스틱 코드, 재현 경로(로그의 조작 번호), 원인 코드 위치, 제안
4. **자동화 한계**: `automation_limit` 목록. 사람이 직접 봐야 하는 항목
5. **실사용자 테스트로 넘길 질문**: 에이전트가 헤맨 과업 중 사람에게 SEQ로 확인할 것

## 7. 안전

- dev 서버는 공용이다. 최종 제출(예약 확정, 방 생성, 입장, 신고, 정산 요청)은 하지 않는다. 에이전트 규칙에도 있지만 로그에서 한 번 더 확인한다. 실수로 만들어진 데이터가 있으면 리포트에 적고 사용자에게 알린다.
- 계정은 `e2e/.env.local`에만 둔다. 레포가 public이므로 리포트·로그·PR에 남기지 않는다.

## 8. 서브에이전트에서 MCP가 안 보일 때

`claude mcp add`는 실행 중인 세션에 붙지 않는다. 새 세션을 열 수 없으면 레포 밖 빈 폴더에서 헤드리스 세션을 과업마다 하나씩 띄운다. 코드와 `CLAUDE.md`를 읽을 수 없어 서브에이전트보다 블라인드가 강하다. **계정 사용량 한도를 같이 쓰므로 시작 전에 사용자에게 규모(18과업, 과업당 1~5분)를 알린다.**

```bash
claude -p "<기기·appId·mode·페르소나·오늘 날짜·과업 1개>" \
  --system-prompt-file <usability-blind-tester.md의 본문> \
  --strict-mcp-config --mcp-config '{"mcpServers":{"maestro":{"command":"maestro","args":["mcp","--no-viewer"]}}}' \
  --tools "" --allowedTools mcp__maestro__list_devices mcp__maestro__inspect_screen \
    mcp__maestro__take_screenshot mcp__maestro__run mcp__maestro__cheat_sheet \
  --setting-sources project --disable-slash-commands --no-session-persistence --output-format json
```

그것도 안 되면 아래 방법을 쓴다.

메인 세션에서 직접 블라인드 실행을 한다. 이때는 시작 전에 코드를 읽지 않은 새 세션이어야 하고, `src/`, `e2e/flows/`, `src/locales/`를 읽지 않는다는 규칙을 스스로 지킨다. 도구 제한이 없으므로 블라인드 정도가 약하다는 점을 리포트에 적는다.

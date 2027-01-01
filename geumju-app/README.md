# 오늘도 맑음

안 마신 시간만큼 풍경이 맑아지는 안드로이드 금주 앱. 빈 술병에서 나무가 자란다.

## 기능

| 화면 | 내용 |
|---|---|
| 풍경 | 금주 시계(초 단위). 풍경 10장이 시작, 1일, 3일, 7일, 14일, 30일, 60일, 100일, 180일, 365일에 열리고 그 사이도 조금씩 변한다. 몸에 알코올이 남아 있는 동안 병에 술이 차 있고 도시가 겹쳐 보인다. |
| 시작할 때 | 술이 몸에 하는 일을 한 가지씩 보여주고, 이어서 공부할 수 있다. |
| 병 고르기 | 병 모양 8가지(소주, 맥주, 와인, 샴페인, 막걸리, 양주, 호리병, 캔)와 유리 색 7가지. |
| 공부 | 몸 그림에서 고르는 7가지와 생활 이야기 6가지. 카드 3장과 문제 하나씩이고, 마칠 때마다 풍경에 새가 온다. |
| 마신 술 | 빈 병을 찍으면 몇 병인지, 소주/맥주/와인/막걸리/양주 중 무엇인지 센다. 틀리면 사진 속 병을 눌러 바꾼다. 여럿이 마셨으면 사람 수로 나눈다. |
| 달력 | 안 마신 날은 덩굴이 이어지고 새 풍경이 열린 날에는 꽃이 핀다. 마신 날에는 병이 보이고, 몸에 알코올이 있던 시간만큼 칸에 술이 찬다. |
| 내 몸 | 혈중알코올농도 추정 그래프, 아낀 술값, 회복 순서. |

사진과 기록은 폰 안에만 저장된다. 앱에 인터넷 권한이 없다. (안드로이드 자동 백업을 켰다면 기록은 본인 구글 계정에 백업된다. 찍은 사진은 세고 나서 지운다.)

## 빌드

1. [Android Studio](https://developer.android.com/studio)를 설치한다.
2. **Open**으로 이 폴더(`geumju-app`)를 연다.
3. 폰을 USB로 연결하고 실행(▶)을 누른다. 안드로이드 9 이상.

명령줄: `./gradlew :app:assembleDebug` → `app/build/outputs/apk/debug/app-debug.apk`

시험: `./gradlew :app:testDebugUnitTest` (화면 그림은 `app/build/shots`에 남는다)

## Play 스토어 출시

1. 윈도우 PC에서 `출시파일-만들기.bat`을 실행한다. 서명 키는 `내 폴더\malgeum-upload.jks`에 한 번만 만들고, 비밀번호는 어디에도 저장하지 않는다.
2. 만들어진 `oneuldo-malgeum.aab`을 Play Console에 올린다.
3. 문구는 `play-store-assets/store-listing.md`, 선언 답변은 `play-store-assets/console-draft/console-answers.md`를 따른다.

새 버전을 낼 때마다 `app/build.gradle.kts`의 `versionCode`를 1씩 올린다.

스토어 이미지 다시 만들기: `./gradlew :app:testDebugUnitTest` 다음 `python tools/store_images.py`, 처리방침 페이지는 `python tools/privacy_page.py` (Pillow 필요).

## 알코올 계산

위드마크 공식으로 추정한다. 체내 수분 비율은 남성 0.68, 여성 0.55, 분해 속도는 평균 0.015%/h와 느린 경우 0.010%/h 두 가지로 계산해 범위로 보여준다. **추정치이므로 운전 판단에 쓰면 안 된다.**

## 인식 정확도

EfficientDet-Lite2(병 찾기) → ML Kit 한글 글자 인식(라벨) → EfficientNet-Lite2와 색(모양) 순서로 판단한다.

Open Images 시험용 사진 110장(규칙을 만들 때 쓰지 않은 사진)에서:

- 병 개수: 정확히 맞음 71%, 1병 이내 94%
- 맥주/와인 구분: 74% (라벨 글자를 읽지 않고 색과 모양만으로)

**실제 소주병 사진으로는 아직 재지 못했다.** 병이 겹치거나 캔이면 놓칠 수 있다.
직접 재려면 `app/src/androidTest/assets/photos`에 `회식_소주2_맥주1.jpg`처럼 정답을 적은 사진을 넣고 `./gradlew :app:connectedDebugAndroidTest`를 돌린다.

## 고치기 쉬운 곳

- 풍경 색과 요소: `ui/Scene.kt`, 풍경이 열리는 날: `core/Stages.kt`
- 공부 내용: `core/Lessons.kt`, 회복 순서: `core/Recovery.kt`
- 병 모양: `ui/Bottle.kt`, 공부 그림: `ui/LessonArt.kt`
- 술 용량과 도수: `core/Model.kt`, 라벨 이름: `vision/BottleRules.kt`

## 글꼴과 모델

도현체, 프리텐다드(SIL OFL 1.1, `licenses/`), MediaPipe 모델(Apache 2.0).
`app/debug.keystore`는 시험용 공개 키다. Play 스토어에는 별도의 비공개 키로 서명해야 한다.

# 타이타닉 3D 승선

RMS 타이타닉호의 아홉 개 층을 1인칭으로 걸어 다니는 3D 체험입니다. 배 하나를 데이터로 만들고, 같은 데이터를 두 곳에서 씁니다.

| 폴더 | 내용 |
|---|---|
| `titanic/` | 웹 버전(Three.js). 설치 없이 브라우저와 폰에서 실행 |
| `titanic-unity/` | Unity 6000.3.4f1 프로젝트. 웹(WebGL)과 윈도우용으로 빌드 |

## 웹 버전 실행

파일을 직접 열면 데이터가 읽히지 않으므로 간단한 서버로 엽니다.

    cd titanic
    python3 -m http.server 8000

브라우저에서 `http://localhost:8000` 을 엽니다. 정적 파일뿐이라 GitHub Pages 같은 곳에 그대로 올려도 됩니다.

## Unity 버전 실행

1. Unity Hub에서 `titanic-unity` 폴더를 6000.3.4f1로 엽니다.
2. 메뉴 `타이타닉 > 1. 프로젝트 준비`를 한 번 실행합니다.
3. Play를 누르거나 `타이타닉 > 2. 웹(WebGL) 빌드`, `3. 윈도우 빌드`를 실행합니다. 결과는 `titanic-unity/Build/`에 생깁니다.

화면 자동 점검: `Unity -batchmode -projectPath titanic-unity -executeMethod Titanic.TitanicBuild.Shots -titanicShots <저장 폴더>`

## 조작

| | PC | 폰 |
|---|---|---|
| 걷기 / 달리기 | WASD / Shift | 왼쪽 원 / 끝까지 밀기 |
| 둘러보기 | 마우스 | 화면 끌기 |
| 사용 / 앉기 | E / R | 화면의 버튼 |
| 갑판도, 시간대, 드론 | M, T, F | 위쪽 버튼 |
| 점프, 뱃고동 | Space, H | 뱃고동은 함교에서 |

할 수 있는 일: 객실 문 여닫기, 술·차 마시기, 조타실 타륜과 전령기로 배 운전(배 밖 시점 포함, 밤에는 빙산), 구명정 타고 수면까지 내려가기, 화물창 르노 자동차 운전, 화구에 석탄 넣기, 의자·침대·체육관 기구, 피아노·무선·종·뱃고동.

## 배를 고치고 싶을 때

    cd titanic/tools
    node bake.mjs       # 배 데이터와 조명을 다시 만들고 Unity 폴더에도 복사(약 10초)
    node walktest.mjs   # 모든 객실과 장소에 걸어서 갈 수 있는지 검사

- `ship.mjs` 층별 배치, `props.mjs` 가구와 기계, `hands.mjs` 손, `kit.mjs` 도구 함수

## 실제와 다른 점

층 구성, 주요 방의 위치와 양식, 크기는 공개 자료를 따랐습니다. 객실 안 가구 배치, 일부 통로와 창고, 장식 무늬는 단순화했습니다.

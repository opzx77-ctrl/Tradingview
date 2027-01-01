"""앱 화면(app/build/store)에 제목을 얹어 스토어 이미지를 만든다. 먼저 ./gradlew :app:testDebugUnitTest 를 돌린다."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "app/build/store", ROOT / "play-store-assets"
FONT = ROOT / "app/src/main/res/font/dohyeon.ttf"
W, H = 1080, 1920
# 파일, 제목 두 줄, 배경 위아래 색, 글자색
SHOTS = [
    ("1-home", "안 마신 시간만큼\n나무가 자라요", "#BFE3C6", "#6FB583", "#10241F"),
    ("2-log", "빈 병을 찍으면\n몇 병인지 세어요", "#F7D9E0", "#EDA9BD", "#3A1522"),
    ("3-bottle", "좋아하는 병을 골라\n나무를 키워요", "#CFE6F5", "#84BBDD", "#0F2A3D"),
    ("4-body", "술이 언제 빠지는지\n시간으로 알려줘요", "#4A3167", "#1D1636", "#FFFFFF"),
    ("5-days", "안 마신 날이\n덩굴로 이어져요", "#CDE9C4", "#7DBB6E", "#14290F"),
    ("6-learn", "술이 몸에 하는 일을\n그림으로 배워요", "#FBE6BC", "#F0BE6B", "#3A2606"),
    ("7-lesson", "짧은 카드 세 장과\n문제 하나씩", "#F3CFC6", "#D78F80", "#3B1610"),
    ("8-aurora", "일 년을 채우면\n오로라가 떠요", "#1B5560", "#0A1733", "#FFFFFF"),
]

def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def rounded(size, r):
    m = Image.new("L", (size[0] * 2, size[1] * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] * 2 - 1, size[1] * 2 - 1), r * 2, 255)
    return m.resize(size, Image.LANCZOS)

OUT.mkdir(exist_ok=True)
for name, title, top, low, ink in SHOTS:
    a, b = rgb(top), rgb(low)
    page = Image.new("RGB", (1, H)); page.putdata([tuple(round(p + (q - p) * y / H) for p, q in zip(a, b)) for y in range(H)]); page = page.resize((W, H))
    d = ImageDraw.Draw(page); font = ImageFont.truetype(str(FONT), 96)
    for i, line in enumerate(title.split("\n")): d.text((W / 2, 128 + i * 116), line, rgb(ink), font, anchor="mm")
    shot = Image.open(SRC / f"{name}.png").convert("RGB")
    h = H - 330 - 60; w = round(shot.width * h / shot.height); shot = shot.resize((w, h), Image.LANCZOS)
    edge = 14; frame = Image.new("RGB", (w + edge * 2, h + edge * 2), (18, 22, 26))
    x = (W - frame.width) // 2; page.paste(frame, (x, 330 - edge), rounded(frame.size, 74)); page.paste(shot, (x + edge, 330), rounded(shot.size, 60))
    page.save(OUT / f"phone-{name}.png", optimize=True)
for src, dst in (("icon", "icon-512"), ("feature", "feature-1024x500")): Image.open(SRC / f"{src}.png").convert("RGB").save(OUT / f"{dst}.png", optimize=True)

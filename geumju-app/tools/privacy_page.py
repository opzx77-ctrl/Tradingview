"""앱 안의 처리방침(assets/privacy.txt)과 똑같은 글로 웹 페이지를 만든다."""
import html
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "play-store-assets/privacy"; OUT.mkdir(parents=True, exist_ok=True)
body = "\n".join(f"<h2>{html.escape(p[2:])}</h2>" if p.startswith("# ") else f"<p>{html.escape(p)}</p>"
                 for p in (ROOT / "app/src/main/assets/privacy.txt").read_text().strip().split("\n\n"))
Image.open(ROOT / "app/build/store/feature.png").convert("RGB").crop((0, 310, 1024, 500)).save(OUT / "field.jpg", quality=90)
(OUT / "index.html").write_text(f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>오늘도 맑음 개인정보 처리방침</title>
<meta name="claude:search" content="안드로이드 금주 앱 ‘오늘도 맑음’의 개인정보 처리방침. 기록을 폰 안에만 저장하고 인터넷으로 보내지 않는다는 내용과 사진, 백업, 삭제 방법을 설명하는 글 한 장이다.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Noto+Sans+KR:wght@400;600&display=swap">
<style>
:root{{color-scheme:light dark;--bg:light-dark(#fff,#0f1d18);--ink:light-dark(#10241f,#e6f0ea)}}
:root[data-theme=light]{{color-scheme:light}}:root[data-theme=dark]{{color-scheme:dark}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.75 "Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere}}
header{{background:#cfe6f1;color:#10241f;padding:56px 20px 0;text-align:center}}
h1{{font:400 clamp(34px,7vw,52px)/1.15 "Do Hyeon",sans-serif;margin:0 0 28px}}
img{{display:block;width:100%;height:clamp(90px,19vw,210px);object-fit:cover;object-position:60% 100%;margin:0 -20px;width:calc(100% + 40px)}}
main{{max-width:680px;margin:0 auto;padding:36px 20px 72px}}
h2{{font:400 25px/1.3 "Do Hyeon",sans-serif;margin:36px 0 6px}}p{{margin:0 0 12px}}
</style></head><body>
<header><h1>오늘도 맑음<br>개인정보 처리방침</h1><img src="field.jpg" alt=""></header>
<main>{body}</main>
</body></html>
''')

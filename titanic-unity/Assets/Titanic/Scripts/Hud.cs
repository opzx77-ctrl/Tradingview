// 화면 글자·버튼·갑판도 (IMGUI)
using UnityEngine;

namespace Titanic
{
    public partial class App
    {
        enum Ui { None, Map, Lift, Set } Ui ui = Ui.None; bool UiOpen => ui != Ui.None;
        static readonly Color Ink = Hex("#f4ecdb"), Dark = Hex("#16120c"), Red = Hex("#b3261e"), Gold = Hex("#d8b063"), Paper = Hex("#ece3cf"), Card = Hex("#fffaf0"), Hull = Hex("#111417");
        static Color Hex(string s) { ColorUtility.TryParseHtmlString(s, out var c); return c; }
        Font font; GUIStyle st; float k = 1; Vector2 W; int mapDeck; Texture2D[] maps; Vector2 mapScroll, spotScroll; const float MapPx = 6;
        float StickR => 62 * k; Vector2 StickPos => new Vector2(100 * k, 110 * k);

        void Scale() { bool p = Screen.height > Screen.width; k = p ? Screen.width / 420f : Mathf.Max(.8f, Screen.height / 720f); W = new Vector2(Screen.width / k, Screen.height / k); }
        bool OverUi(Vector2 p) { Scale(); return Screen.height - p.y < 66 * k && p.x > Screen.width - (W.x < 640 ? W.x : 340) * k || near != null && ActRect(0).Contains(new Vector2(p.x / k, (Screen.height - p.y) / k)) || near2 != null && ActRect(1).Contains(new Vector2(p.x / k, (Screen.height - p.y) / k)); }
        Rect ActRect(int i)
        {
            bool p = W.x < 640; float w = Mathf.Min(230, (W.x - 28) / 2), cx = touch && !p ? W.x / 2 + 80 : W.x / 2, y = p ? W.y * .7f : W.y - 104; bool two = near != null && near2 != null;
            return new Rect(two ? cx - w - 4 + i * (w + 8) : cx - w / 2, y, w, 48);
        }

        // WebGL(리니어)에서는 IMGUI 색이 화면에 나갈 때 감마 변환을 한 번 더 받으므로 미리 되돌려 둔다
#if UNITY_WEBGL && !UNITY_EDITOR
        static Color Gc(Color c) => c.linear;
#else
        static Color Gc(Color c) => c;
#endif
        static void Fill(Rect r, Color c) { var o = GUI.color; GUI.color = Gc(c); GUI.DrawTexture(r, Texture2D.whiteTexture); GUI.color = o; }
        void Text(Rect r, string t, int size, Color c, TextAnchor a = TextAnchor.UpperLeft, bool bold = false, bool shadow = false, bool wrap = false)
        {
            st.fontSize = size; st.alignment = a; st.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal; st.wordWrap = wrap;
            if (shadow) { st.normal.textColor = new Color(0, 0, 0, .75f * c.a); GUI.Label(new Rect(r.x + 1, r.y + 1.5f, r.width, r.height), t, st); }
            st.normal.textColor = Gc(c); GUI.Label(r, t, st);
        }
        bool Btn(Rect r, string t, Color bg, Color fg, int size = 16, bool bold = false, TextAnchor a = TextAnchor.MiddleCenter)
        {
            bool h = !touch && r.Contains(Event.current.mousePosition); Fill(r, h ? Color.Lerp(bg, Color.white, .16f) : bg); Text(a == TextAnchor.MiddleLeft ? new Rect(r.x + 14, r.y, r.width - 20, r.height) : r, t, size, fg, a, bold);
            return GUI.Button(r, GUIContent.none, GUIStyle.none);
        }

        void OnGUI()
        {
            if (font == null) { font = Resources.Load<Font>("Titanic/NanumGothic"); st = new GUIStyle { font = font, richText = false }; }
            Scale(); GUI.matrix = Matrix4x4.Scale(new Vector3(k, k, 1));
            if (mode != Mode.Walk) { TitleUi(); return; }
            HudUi(); if (ui == Ui.Map) MapUi(); else if (ui == Ui.Lift) LiftUi(); else if (ui == Ui.Set) SetUi();
        }
        void Close() { ui = Ui.None; Lock(true); }
        void OpenMap() { mapDeck = phys.DeckAt(S.y); ui = Ui.Map; Lock(false); }
        void OpenLift() { ui = Ui.Lift; Lock(false); }

        void TitleUi()
        {
            bool p = W.x < 640; float x = p ? 20 : Mathf.Max(28, W.x / 2 - 600), y = W.y - (p ? 330 : 350), w = Mathf.Min(560, W.x - 40);
            for (int i = 0; i < 24; i++) Fill(new Rect(0, W.y - 420 + i * 17.5f, W.x, 17.6f), new Color(.03f, .04f, .05f, i / 24f * .82f));
            Text(new Rect(x, y, w, 24), "화이트 스타 라인 · 사우샘프턴 → 뉴욕 · 1912", 15, Gold, TextAnchor.UpperLeft, false, true); Text(new Rect(x, y + 22, w + 300, 110), "타이타닉", p ? 66 : 92, Ink, TextAnchor.UpperLeft, true, true);
            Text(new Rect(x, y + (p ? 108 : 134), w, 50), "아홉 개 층, 객실 750여 개. 뱃머리에서 보일러실까지 직접 걸어 다니며 문을 열고, 한잔하고, 배도 운전해 보세요.", 16, Ink, TextAnchor.UpperLeft, false, true, true); float by = y + (p ? 162 : 184);
            if (mode == Mode.Title) for (int i = 0; i < 3; i++) if (Btn(new Rect(x + i * 82, by, 82, 42), i == 2 ? "밤" : TimeSet.All[i].name, i == world.time ? Ink : new Color(0, 0, 0, .5f), i == world.time ? Dark : Ink)) world.Set(i);
            var g = new Rect(x, by + 52, Mathf.Min(320, w), 56); Fill(g, Hex("#3a2422")); Fill(new Rect(g.x, g.y, g.width * progress, g.height), Red);
            if (mode == Mode.Title) { if (Btn(g, "승선하기", Red, Color.white, 20, true)) Board(); } else Text(g, "배를 준비하는 중 " + Mathf.RoundToInt(progress * 100) + "%", 18, Ink, TextAnchor.MiddleCenter, true);
            Text(new Rect(x, by + 116, W.x - x * 2, 40), Help, 13, Hex("#cfc4ae"), TextAnchor.UpperLeft, false, true, true);
        }
        string Help => touch ? "왼쪽 원으로 걷고, 화면을 끌어 둘러봅니다." : "WASD 걷기 · Shift 달리기 · E 사용 · R 앉기 · Space 점프 · M 갑판도 · T 시간대 · F 드론 · H 뱃고동 · Esc 마우스 풀기";

        void HudUi()
        {
            bool p = W.x < 640; float ty = p ? 66 : 16; Text(new Rect(18, ty, W.x, 20), data.decks[phys.DeckAt(S.y)].n, 14, Gold, TextAnchor.UpperLeft, false, true); Text(new Rect(18, ty + 18, W.x, 40), room == null ? "" : room.name, p ? 21 : 26, Ink, TextAnchor.UpperLeft, true, true);
            float bw = p ? (W.x - 34) / 4 : 74, bx = W.x - 10 - bw * 4 - 18; string[] n = { "갑판도", "시간", "드론", "설정" };
            for (int i = 0; i < 4; i++) if (Btn(new Rect(bx + i * (bw + 6), 12, bw, 44), n[i], i == 2 && drone ? Ink : new Color(.05f, .06f, .07f, .72f), i == 2 && drone ? Dark : Ink, 15)) { if (i == 0) OpenMap(); else if (i == 1) CycleTime(); else if (i == 2) ToggleDrone(); else { ui = Ui.Set; Lock(false); } }
            bool pn = act.Panel(out var pa, out var pb); if (pn && !drone) { float w = Mathf.Min(430, W.x - 32); var r = new Rect((W.x - w) / 2, p ? ty + 64 : 70, w, 66); Fill(r, new Color(.05f, .06f, .07f, .8f)); Text(new Rect(r.x, r.y + 9, w, 26), pa, 18, Ink, TextAnchor.MiddleCenter, true); Text(new Rect(r.x, r.y + 36, w, 22), pb, 13, Hex("#cfc4ae"), TextAnchor.MiddleCenter); }
            if (infoT > 0 && info.Length > 0 && (!pn || infoLong)) { float w = Mathf.Min(430, W.x - 36), h; st.fontSize = 15; st.wordWrap = true; h = st.CalcHeight(new GUIContent(info), w - 28) + 24; var r = new Rect(18, pn ? (p ? ty + 138 : 146) : ty + 64, w, h); Fill(r, new Color(.05f, .06f, .07f, .8f)); Text(new Rect(r.x + 14, r.y + 12, w - 28, h), info, 15, Ink, TextAnchor.UpperLeft, false, false, true); }
            if (!touch) { Fill(new Rect(W.x / 2 - 2, W.y / 2 - 2, 4, 4), new Color(1, 1, 1, .6f)); if (clock < 40) Text(new Rect(0, W.y - 34, W.x - 18, 20), Help, 13, Ink, TextAnchor.UpperRight, false, true); }
            else { float R = 62; var c = new Vector2(100, W.y - 110); Fill(new Rect(c.x - R, c.y - R, R * 2, R * 2), new Color(.05f, .06f, .07f, .35f)); Fill(new Rect(c.x - 24 + joy.x * 40, c.y - 24 - joy.y * 40, 48, 48), new Color(.95f, .92f, .86f, .65f)); }
            if (!drone && ui == Ui.None) { int fs = p ? 14 : 16; Rect r0 = ActRect(0), r1 = ActRect(1); string l0 = near?.label, l1 = near2?.label; if (l0 != null && Btn(r0, l0 + (touch ? "" : "  [E]"), Ink, Dark, fs, true)) Use(); if (l1 != null && Btn(r1, l1 + (touch ? "" : "  [R]"), new Color(.05f, .06f, .07f, .8f), Ink, fs, true)) Use2(); }
        }

        Rect Panel(float w, float h, string title)
        {
            Fill(new Rect(0, 0, W.x, W.y), new Color(.02f, .03f, .04f, .62f)); w = Mathf.Min(w, W.x - 20); h = Mathf.Min(h, W.y - 20); var r = new Rect((W.x - w) / 2, (W.y - h) / 2, w, h); Fill(r, Paper); Fill(new Rect(r.x, r.y, r.width, 54), Hull);
            if (title != null) Text(new Rect(r.x + 18, r.y, 260, 54), title, 21, Ink, TextAnchor.MiddleLeft, true); if (Btn(new Rect(r.xMax - 76, r.y + 6, 70, 42), "닫기", Hull, Ink, 15)) Close(); return r;
        }
        void LiftUi()
        {
            var r = Panel(420, 340, "1등 승강기"); int cur = phys.DeckAt(S.y);
            for (int d = 1; d < 6; d++) if (Btn(new Rect(r.x + 16, r.y + 66 + (d - 1) * 52, r.width - 32, 46), data.decks[d].n + (d == cur ? " · 현재 층" : ""), d == cur ? Hex("#cdbf9f") : Card, Dark, 16, false, TextAnchor.MiddleLeft)) { Close(); if (d != cur) { snd.Play("bell"); Jump(d, 37.6f, 0, 0); } }
        }
        void SetUi()
        {
            var r = Panel(430, 330, "설정"); float x = r.x + 18, w = r.width - 36, y = r.y + 70; Color d = Hex("#1d1812");
            Text(new Rect(x, y, 160, 30), "감도", 16, d, TextAnchor.MiddleLeft); sens = GUI.HorizontalSlider(new Rect(x + 150, y + 8, w - 150, 24), sens, .3f, 2.5f); y += 46; Text(new Rect(x, y, 160, 30), "시야각", 16, d, TextAnchor.MiddleLeft); fov = Mathf.Round(GUI.HorizontalSlider(new Rect(x + 150, y + 8, w - 150, 24), fov, 55, 95)); y += 50;
            Text(new Rect(x, y, 100, 42), "화질", 16, d, TextAnchor.MiddleLeft); string[] q = { "낮음", "보통", "높음" }; for (int i = 0; i < 3; i++) if (Btn(new Rect(x + 150 + i * 78, y, 76, 42), q[i], i == quality ? Hull : Hex("#cdbf9f"), i == quality ? Ink : d, 15)) { quality = i; PlayerPrefs.SetInt("q", i); ApplyQuality(); } y += 54;
            Text(new Rect(x, y, 100, 42), "소리", 16, d, TextAnchor.MiddleLeft); for (int i = 0; i < 2; i++) if (Btn(new Rect(x + 150 + i * 78, y, 76, 42), i == 0 ? "켬" : "끔", snd.on == (i == 0) ? Hull : Hex("#cdbf9f"), snd.on == (i == 0) ? Ink : d, 15)) snd.on = i == 0;
            PlayerPrefs.SetFloat("sens", sens); PlayerPrefs.SetFloat("fov", fov);
        }
        void MapUi()
        {
            var r = Panel(1180, W.x < 640 ? W.y - 40 : 470, null); float bw = 92, x = r.x + 8; int nd = data.decks.Length; float avail = r.width - 90; bool two = nd * bw > avail; if (two) { Fill(new Rect(r.x, r.y + 54, r.width, 100), Hull); bw = (r.width - 16) / 5; }
            for (int d = 0; d < nd; d++) { string n = data.decks[d].n; int c = n.IndexOf(" ("); if (c > 0) n = n.Substring(0, c); var b = two ? new Rect(x + d % 5 * bw, r.y + 54 + d / 5 * 48, bw - 4, 44) : new Rect(x + d * bw, r.y + 6, bw - 4, 42); if (Btn(b, n, d == mapDeck ? Red : Hull, Ink, 14)) mapDeck = d; }
            if (two) Text(new Rect(r.x + 18, r.y, 200, 54), "갑판도", 21, Ink, TextAnchor.MiddleLeft, true); float y = r.y + (two ? 154 : 54); maps ??= new Texture2D[nd]; var tex = maps[mapDeck] ? maps[mapDeck] : maps[mapDeck] = DrawMap(mapDeck);
            float s = Mathf.Max(4.6f, r.width / 274), mw = 274 * s, mh = 34 * s; mapScroll = GUI.BeginScrollView(new Rect(r.x, y, r.width, mh + (mw > r.width ? 16 : 0)), mapScroll, new Rect(0, 0, mw, mh), false, false); GUI.DrawTexture(new Rect(0, 0, mw, mh), tex);
            if (phys.DeckAt(S.y) == mapDeck) { var c = new Vector2((S.x + 137) * s, (S.z + 17) * s); Fill(new Rect(c.x - 4, c.y - 4, 8, 8), Red); for (int i = 1; i < 6; i++) Fill(new Rect(c.x - 1.5f + Mathf.Cos(yaw) * i * 3, c.y - 1.5f + Mathf.Sin(yaw) * i * 3, 3, 3), Red); }
            var e = Event.current; if (e.type == EventType.MouseUp && new Rect(0, 0, mw, mh).Contains(e.mousePosition)) { float px = e.mousePosition.x / s - 137, pz = e.mousePosition.y / s - 17, py = data.decks[mapDeck].y; phys.Push(ref px, py, ref pz); if (Mathf.Abs(phys.Ground(px, pz, py + .1f) - py) < 1) { e.Use(); Close(); Jump(mapDeck, px, pz, yaw); } }
            GUI.EndScrollView(); y += mh + 18; Text(new Rect(r.x + 16, y, r.width - 30, 22), "도면을 누르면 그 자리로 이동합니다.", 14, Hex("#5b4f3d")); y += 28;
            int cols = Mathf.Max(1, (int)((r.width - 24) / 190)), j = 0; float cw = (r.width - 24) / cols; foreach (var q in data.spots) if (q.d == mapDeck) { if (Btn(new Rect(r.x + 12 + j % cols * cw, y + j / cols * 48, cw - 6, 43), q.name, Card, Dark, 15, false, TextAnchor.MiddleLeft)) { Close(); Jump(q.d, q.x, q.z, q.yaw); } j++; }
        }
        Texture2D DrawMap(int d)
        {
            int w = (int)(274 * MapPx), h = (int)(34 * MapPx); var p = new Color32[w * h]; float y = data.decks[d].y; Color32 paper = Hex("#f6f0e1"), hull = Card, floor = Hex("#e9dcc0"), named = Hex("#e6c8ad"), wall = Hex("#4a3d2c"), low = Hex("#a99c86"), stair = Hex("#8a6d3a");
            for (int i = 0; i < p.Length; i++) p[i] = paper;
            void Box(float x0, float z0, float x1, float z1, Color32 c, bool clip) { int a = Mathf.Clamp((int)((x0 + 137) * MapPx), 0, w - 1), b = Mathf.Clamp(Mathf.Max(a + 1, (int)((x1 + 137) * MapPx)), 1, w), e = Mathf.Clamp((int)((z0 + 17) * MapPx), 0, h - 1), f = Mathf.Clamp(Mathf.Max(e + 1, (int)((z1 + 17) * MapPx)), 1, h); for (int i = a; i < b; i++) { float H = clip ? phys.HalfDeck(d, i / MapPx - 137) : 99; for (int j = e; j < f; j++) if (Mathf.Abs(j / MapPx - 17) <= H) p[(h - 1 - j) * w + i] = c; } }
            Box(-135, -17, 135, 17, wall, true); for (int i = 0; i < w; i++) { float H = phys.HalfDeck(d, i / MapPx - 137) - .35f; for (int j = 0; j < h; j++) if (Mathf.Abs(i / MapPx - 137) < 134 && Mathf.Abs(j / MapPx - 17) < H) p[(h - 1 - j) * w + i] = hull; }
            var F = phys.F; for (int i = 0; i < F.Length; i += 5) if (Mathf.Abs(F[i + 4] - y) < .1f) Box(F[i], F[i + 2], F[i + 1], F[i + 3], floor, true);
            foreach (var r in data.rooms) if (r.d == d && !string.IsNullOrEmpty(r.key) && r.info >= 0 && r.x1 - r.x0 < 45) Box(r.x0, r.z0, r.x1, r.z1, named, true);
            var V = phys.W; for (int i = 0; i < V.Length; i += 6) if (V[i + 1] < y + .3f && V[i + 4] > y + .4f && V[i + 4] <= y + 1.2f) Box(V[i], V[i + 2], V[i + 3], V[i + 5], low, false); for (int i = 0; i < V.Length; i += 6) if (V[i + 1] < y + 1.1f && V[i + 4] > y + 1.2f) Box(V[i], V[i + 2], V[i + 3], V[i + 5], wall, false);
            var Q = phys.Q; for (int i = 0; i < Q.Length; i += 6) if (Mathf.Min(Q[i + 4], Q[i + 5]) < y + .2f && Mathf.Max(Q[i + 4], Q[i + 5]) > y + .2f) for (float x = Q[i]; x < Q[i + 1]; x += .5f) Box(x, Q[i + 2], x + .12f, Q[i + 3], stair, false);
            var t = new Texture2D(w, h, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp }; for (int i = 0; i < p.Length; i++) p[i] = Gc(p[i]); t.SetPixels32(p); t.Apply(false, true); return t;
        }
    }
}

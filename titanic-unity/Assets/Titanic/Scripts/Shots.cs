// 자동 점검: 명령줄에 -titanicShots <폴더> 가 있으면 장소마다 화면을 찍고 끝낸다.
using System;
using System.Collections;
using System.IO;
using UnityEngine;

namespace Titanic
{
    public partial class App
    {
        static string ShotDir() { var a = Environment.GetCommandLineArgs(); int i = Array.IndexOf(a, "-titanicShots"); return i >= 0 && i + 1 < a.Length ? a[i + 1] : null; }
        IEnumerator ShotsCo(string dir, Action done)
        {
            Directory.CreateDirectory(dir); var rt = new RenderTexture(1280, 720, 24, RenderTextureFormat.ARGB32) { antiAliasing = 1 }; var tex = new Texture2D(1280, 720, TextureFormat.RGB24, false);
            void Snap(string n)
            {
                cam.targetTexture = rt; cam.Render(); cam.targetTexture = null; RenderTexture.active = rt; tex.ReadPixels(new Rect(0, 0, 1280, 720), 0, 0); RenderTexture.active = null; tex.Apply();
                File.WriteAllBytes(Path.Combine(dir, n + ".png"), tex.EncodeToPNG()); float s = 0; var p = tex.GetPixels32(); for (int i = 0; i < p.Length; i += 97) s += p[i].r + p[i].g + p[i].b; Debug.Log($"[titanic] 화면 {n} 평균 밝기 {s / (p.Length / 97 + 1) / 3:0}");
            }
            world.Set(0); for (int i = 0; i < 30; i++) yield return null; Snap("00_title");
            mode = Mode.Walk; int k = 1;
            foreach (int i in new[] { 3, 0, 4, 6, 8, 9, 17, 24, 25, 33, 34, 37, 39, 40, 43 })
            {
                if (i >= data.spots.Length) continue; world.Set(i == 17 ? 1 : i == 3 ? 0 : 1); var s = data.spots[i]; Go(s.d, s.x, s.z, s.yaw); if (i == 24) hands.Use();
                for (int f = 0; f < 25; f++) yield return null; Snap($"{k++:00}_{s.d}_{i}");
            }
world.Set(2); Go(0, 24, 11, .3f); for (int f = 0; f < 25; f++) yield return null; Snap("99_night");
            // 움직이는 것들
            IEnumerator Wait(float sec) { float e = clock + sec; while (clock < e) yield return null; }
            ActDef Find(string type, string extra) { foreach (var a in data.acts) if (a.type == type && (extra == null || a.extra == extra)) return a; return null; }
            void Say(string n) { act.Panel(out var pa, out var pb); Debug.Log($"[titanic] 동작 {n}: 버튼 {near?.label} | {near2?.label} | {pa} | {pb}"); }
            world.Set(0); DynDef dr = null; foreach (var d in data.dyn) if (d.kind == "door" && d.d == 2 && d.to == 0 && d.ex > 0) { dr = d; break; }
            Go(2, dr.x + .42f, dr.z - 1.3f, Mathf.PI / 2); yield return Wait(.5f); Say("문 닫힘"); Snap("a1_door"); Use(); yield return Wait(1); Say("문 열림"); Snap("a2_door_open");
            var q = Find("drink", "brandy"); Go(q.d, q.x - 1, q.z, 0); yield return Wait(.4f); Say("술"); act.Act(q); yield return Wait(1); Snap("a3_drink"); act.Sip(); yield return Wait(1.1f); Snap("a4_sip"); act.hold = null;
            world.Set(2); Go(0, 69.5f, .3f, 0); yield return Wait(.4f); Say("조타실"); act.Act(Find("helm", null)); yield return Wait(.6f); Snap("a5_helm"); fakeR = -1; yield return Wait(4); fakeR = 0; Say("좌현"); Snap("a6_helm_turn");
            world.IceAhead(420, 30); world.speed = 1; act.Outside(); yield return Wait(.5f); Snap("a7_outside"); act.Leave(); world.Set(0);
            Go(0, 69.5f, .3f, 0); act.Act(Find("helm", null)); act.Outside(); yield return Wait(.6f); Snap("a8_outside_day"); act.Leave();
            q = Find("boat", null); Go(0, q.x, q.z, Mathf.PI / 2); act.Act(q); yield return Wait(3.2f); Say("구명정"); Snap("b1_boat"); fakeF = -1; yield return Wait(5); yaw = -1.2f; pitch = .3f; yield return null; yield return null; Snap("b2_boat_down"); yield return Wait(9); fakeF = 0; Say("수면"); Snap("b3_boat_sea"); act.Reset();
            q = Find("coal", null); Go(8, q.x, q.z, q.num > 0 ? Mathf.PI : 0); yield return Wait(.4f); act.Act(q); yield return Wait(.8f); Snap("b4_coal"); yield return Wait(.5f); Snap("b5_coal_throw"); yield return Wait(1);
            Go(8, 68, -5.2f, 1.57f); act.Act(Find("car", null)); yield return Wait(.5f); Snap("b6_car"); fakeF = 1; yield return Wait(2); fakeF = 0; Say("자동차"); Snap("b7_car_move"); act.Leave(); yield return null; Snap("b8_car_out");
            Debug.Log("[titanic] 화면 점검 끝"); done();
        }
    }
}

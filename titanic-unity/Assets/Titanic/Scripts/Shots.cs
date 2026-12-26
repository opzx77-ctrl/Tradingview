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
            world.Set(2); Go(0, 24, 11, .3f); for (int f = 0; f < 25; f++) yield return null; Snap("99_night"); Debug.Log("[titanic] 화면 점검 끝"); done();
        }
    }
}

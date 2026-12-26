// 전부 코드로 합성한 소리(음원 파일 없음). WebGL에서도 동작하도록 AudioClip으로 미리 만든다.
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Titanic
{
    public class Sound
    {
        const int SR = 22050; readonly GameObject go; readonly AudioSource sea, wind, eng, room, thump, one; readonly AudioSource[] steps = new AudioSource[3]; int si; readonly AudioClip[] foot = new AudioClip[2];
        readonly Dictionary<string, AudioClip> cache = new Dictionary<string, AudioClip>(); public bool on = true; readonly System.Random rnd = new System.Random(5); readonly float[] noise;

        public Sound(Transform root)
        {
            go = new GameObject("소리"); go.transform.SetParent(root, false); noise = new float[SR * 4]; float l = 0; for (int i = 0; i < noise.Length; i++) { l = l * .985f + N() * .05f; noise[i] = l * 4; }
            sea = Loop(Filter(noise, 700, .5f, false)); wind = Loop(Filter(noise, 1400, .8f, true)); eng = Loop(Filter(noise, 120, 2, false)); room = Loop(Filter(noise, 220, .5f, false));
            var th = new float[SR * 4]; for (int i = 0; i < th.Length; i++) { float t = i / (float)SR; th[i] = Mathf.Sin(t * 46 * 2 * Mathf.PI) * (.5f + .5f * Mathf.Sin(t * 2.5f * 2 * Mathf.PI)); } thump = Loop(th);
            for (int k = 0; k < 2; k++) { var a = new float[(int)(SR * .16f)]; Array.Copy(noise, 3000, a, 0, a.Length); a = Filter(a, k == 0 ? 500 : 1300, 1.1f, true); for (int i = 0; i < a.Length; i++) a[i] *= Mathf.Exp(-i / (float)SR * 45) * 3; foot[k] = Clip("발소리", a); }
            one = Src(); for (int i = 0; i < steps.Length; i++) steps[i] = Src();
        }
        float N() => (float)rnd.NextDouble() * 2 - 1;
        AudioSource Src() { var s = go.AddComponent<AudioSource>(); s.playOnAwake = false; s.spatialBlend = 0; return s; }
        AudioSource Loop(float[] d) { int f = SR / 10; for (int i = 0; i < f; i++) { float k = i / (float)f; d[i] = d[i] * k + d[d.Length - f + i] * (1 - k); } var e = new float[d.Length - f]; Array.Copy(d, e, e.Length); var s = Src(); s.clip = Clip("바탕음", e); s.loop = true; s.volume = 0; return s; }
        static AudioClip Clip(string n, float[] d) { for (int i = 0; i < d.Length; i++) d[i] = Mathf.Clamp(d[i], -1, 1); var c = AudioClip.Create(n, d.Length, 1, SR, false); c.SetData(d, 0); return c; }
        static float[] Filter(float[] x, float f, float q, bool band)
        {
            float w = 2 * Mathf.PI * f / SR, a = Mathf.Sin(w) / (2 * q), c = Mathf.Cos(w), a0 = 1 + a, b0 = band ? a : (1 - c) / 2, b1 = band ? 0 : 1 - c, b2 = band ? -a : (1 - c) / 2, a1 = -2 * c, a2 = 1 - a, x1 = 0, x2 = 0, y1 = 0, y2 = 0; var y = new float[x.Length];
            for (int i = 0; i < x.Length; i++) { float o = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o; } return y;
        }
        static void Reverb(float[] d, float wet) { int[] D = { 1116, 1277, 1491 }; var o = new float[d.Length]; foreach (int k in D) { var b = new float[d.Length]; for (int i = 0; i < d.Length; i++) { b[i] = d[i] + (i >= k ? b[i - k] * .78f : 0); o[i] += b[i]; } } for (int i = 0; i < d.Length; i++) d[i] += (o[i] / 3 - d[i]) * wet; }
        void Note(float[] d, float f, float t, float len, float v, bool tri)
        {
            int a = (int)(t * SR), n = (int)(len * SR); for (int i = 0; i < n && a + i < d.Length; i++) { float s = i / (float)SR, p = f * s % 1, w = tri ? 1 - 4 * Mathf.Abs(p - .5f) : Mathf.Sin(p * 2 * Mathf.PI), e = Mathf.Min(1, s / .008f) * Mathf.Pow(.005f, s / len); d[a + i] += (w + Mathf.Sin(f * 2.001f * s * 2 * Mathf.PI)) * v * e; }
        }
        AudioClip Make(string k)
        {
            if (cache.TryGetValue(k, out var c)) return c; float[] d;
            if (k == "horn")
            {
                d = new float[SR * 7]; foreach (var (a, l) in new[] { (0f, 3.4f), (4f, 1.4f) }) foreach (float f in new[] { 98f, 123.5f, 147f, 196f }) for (int i = 0; i < (l + .4f) * SR; i++) { float t = i / (float)SR, e = Mathf.Min(1, t / .25f) * Mathf.Clamp01((l + .35f - t) / .5f); int j = (int)(a * SR) + i; if (j < d.Length) d[j] += (f * t % 1 * 2 - 1) * .13f * e; }
                d = Filter(d, 900, .7f, false); Reverb(d, .3f);
            }
            else if (k == "bell") { d = new float[SR * 3]; for (int i = 0; i < 3; i++) { Note(d, 880, i * .55f, 1.6f, .2f, false); Note(d, 2428, i * .55f, 1.6f, .1f, false); Note(d, 4752, i * .55f, 1.6f, .05f, false); } Reverb(d, .25f); }
            else if (k == "morse")
            {
                d = new float[SR * 13]; float q = 0;
                foreach (var ch in new[] { "-.-.", "--.-", "-..", " ", "...", "---", "...", " ", "--", "--.", "-.--" }) { foreach (char s in ch) { if (s == ' ') { q += .3f; continue; } float l = s == '.' ? .07f : .21f; for (int i = 0; i < l * SR; i++) { int j = (int)(q * SR) + i; if (j < d.Length) d[j] = 620f * i / SR % 1 < .5f ? .08f : -.08f; } q += l + .07f; } q += .16f; }
            }
            else if (k == "piano")
            {   // 〈푸른 도나우〉(1866) 첫 주제
                const float B = .42f; var n = new Dictionary<string, float> { ["D3"] = 146.8f, ["A3"] = 220, ["FS3"] = 185, ["G3"] = 196, ["E3"] = 164.8f, ["D4"] = 293.7f, ["E4"] = 329.6f, ["FS4"] = 370, ["A4"] = 440, ["CS5"] = 554.4f, ["E5"] = 659.3f, ["FS5"] = 740, ["G5"] = 784, ["A5"] = 880, ["B4"] = 493.9f, ["B5"] = 987.8f };
                var mel = "D4 1 D4 1 FS4 1 A4 1 A4 2 A5 1 A5 2 FS5 1 FS5 2 D4 1 D4 1 FS4 1 A4 1 A4 2 A5 1 A5 2 G5 1 G5 2 CS5 1 CS5 1 E5 1 B5 1 B5 2 B5 1 B5 2 G5 1 G5 3".Split(' ');
                float q = 0; for (int i = 1; i < mel.Length; i += 2) q += int.Parse(mel[i]) * B; d = new float[(int)((q + 2.5f) * SR)]; int bars = Mathf.CeilToInt(q / B / 3);
                q = 0; for (int i = 0; i < mel.Length; i += 2) { float l = int.Parse(mel[i + 1]) * B; Note(d, n[mel[i]], q, l + .9f, .17f, true); q += l; }
                for (int i = 0; i < bars; i++) { var C = i < 5 ? new[] { "D3", "FS3", "A3" } : i < 10 ? new[] { "A3", "CS5", "E4" } : new[] { "E3", "G3", "B4" }; Note(d, n[C[0]], (i * 3 + 1) * B, 1, .1f, true); foreach (int b in new[] { 2, 3 }) for (int j = 1; j < 3; j++) Note(d, n[C[j]], (i * 3 + b) * B, .4f, .05f, true); }
                Reverb(d, .2f);
            }
            else return null;
            return cache[k] = Clip(k, d);
        }
        public void Play(string k) { if (!on) return; var c = Make(k); if (c) one.PlayOneShot(c, .55f); }
        public void Step(bool wood) { if (!on) return; var s = steps[si++ % steps.Length]; s.clip = foot[wood ? 1 : 0]; s.pitch = .9f + (float)rnd.NextDouble() * .25f; s.volume = wood ? .28f : .18f; s.Play(); }
        /// <summary>out: 바깥 정도 0~1, deck: 층, mach: 기관 구역, speed: 배 속도</summary>
        public void Mix(float dt, float o, int deck, bool mach, float speed)
        {
            float k = 1 - Mathf.Exp(-dt * 2), v = on ? .55f : 0, sp = Mathf.Clamp01(Mathf.Abs(speed));
            void S(AudioSource s, float t) { if (!s.isPlaying) s.Play(); s.volume += (t * v - s.volume) * k; }
            S(sea, (o * .5f + .02f) * (.45f + .55f * sp)); S(wind, o * .09f * (.3f + .7f * sp)); S(eng, (mach ? .9f : .05f + deck * .035f) * (.25f + .75f * sp)); S(room, .12f * (1 - o)); S(thump, (mach ? .38f : deck * .012f) * sp);
        }
    }
}

// 충돌·보행. 웹 버전 src/physics.js 와 같은 로직(배 좌표계).
using System;
using System.Collections.Generic;

namespace Titanic
{
    public class Body { public float x, y, z, vx, vy, vz; public bool grounded; }

    public class ShipPhysics
    {
        public const float R = .27f, Step = .45f, Head = 1.66f, Eye = 1.64f, Cell = 3f;
        public readonly float[] W, F, Q; readonly float[] deckY, sh; readonly float[][] edge; readonly float ex, es;
        readonly Dictionary<int, List<int>> gw, gf, gr;

        public ShipPhysics(ShipData d)
        {
            W = d.walls; F = d.floors; Q = d.ramps; sh = d.sheer; edge = d.edge; ex = d.edgeX0; es = d.edgeStep;
            deckY = Array.ConvertAll(d.decks, k => k.y);
            gw = Grid(W, 6, 0, 3, 2, 5); gf = Grid(F, 5, 0, 1, 2, 3); gr = Grid(Q, 6, 0, 1, 2, 3);
        }
        static int Fl(float v) => (int)Math.Floor(v);
        static int Key(int i, int j) => (i + 100) * 1000 + (j + 20);
        static Dictionary<int, List<int>> Grid(float[] A, int s, int a, int b, int c, int d)
        {
            var g = new Dictionary<int, List<int>>();
            for (int i = 0; i < A.Length; i += s)
                for (int x = Fl((A[i + a] - .4f) / Cell); x <= Fl((A[i + b] + .4f) / Cell); x++)
                    for (int z = Fl((A[i + c] - .4f) / Cell); z <= Fl((A[i + d] + .4f) / Cell); z++)
                    { int k = Key(x, z); if (!g.TryGetValue(k, out var l)) g[k] = l = new List<int>(); l.Add(i); }
            return g;
        }
        float Lut(float[] t, float x) { float p = Math.Max(0, Math.Min(t.Length - 1.001f, (x - ex) / es)); int i = (int)p; return t[i] + (t[i + 1] - t[i]) * (p - i); }
        public float Sheer(float x) => Lut(sh, x);
        public int DeckAt(float y) { for (int i = 0; i < deckY.Length; i++) if (y >= deckY[i] - .6f) return i; return deckY.Length - 1; }
        public float Half(float x, float y) => Lut(edge[DeckAt(y)], x);
        public float HalfDeck(int d, float x) => Lut(edge[d], x);

        public float Ground(float x, float z, float y)
        {
            int k = Key(Fl(x / Cell), Fl(z / Cell)); float g = -1e9f;
            if (gf.TryGetValue(k, out var lf)) foreach (int i in lf)
                    if (F[i + 4] > g && F[i + 4] <= y + Step && x >= F[i] - .02f && x <= F[i + 1] + .02f && z >= F[i + 2] - .02f && z <= F[i + 3] + .02f) g = F[i + 4];
            if (gr.TryGetValue(k, out var lr)) foreach (int i in lr)
                    if (x >= Q[i] - .05f && x <= Q[i + 1] + .05f && z >= Q[i + 2] - .1f && z <= Q[i + 3] + .1f)
                    { float t = Math.Max(0, Math.Min(1, (x - Q[i]) / (Q[i + 1] - Q[i]))), h = Q[i + 4] + (Q[i + 5] - Q[i + 4]) * t; if (h <= y + Step && h > g) g = h; }
            return g;
        }

        public bool Push(ref float px, float py, ref float pz)
        {
            bool hit = false;
            for (int it = 0; it < 3; it++)
            {
                bool any = false;
                if (gw.TryGetValue(Key(Fl(px / Cell), Fl(pz / Cell)), out var l)) foreach (int i in l)
                    {
                        if (W[i + 4] <= py + Step || W[i + 1] >= py + Head) continue;
                        float cx = Math.Max(W[i], Math.Min(W[i + 3], px)), cz = Math.Max(W[i + 2], Math.Min(W[i + 5], pz)), dx = px - cx, dz = pz - cz, d2 = dx * dx + dz * dz;
                        if (d2 >= R * R) continue;
                        any = hit = true;
                        if (d2 > 1e-8f) { float d = (float)Math.Sqrt(d2), k = (R + 1e-4f) / d; px = cx + dx * k; pz = cz + dz * k; }
                        else
                        {
                            float a = px - W[i] + R, b = W[i + 3] - px + R, c = pz - W[i + 2] + R, e = W[i + 5] - pz + R, m = Math.Min(Math.Min(a, b), Math.Min(c, e));
                            if (m == a) px -= a; else if (m == b) px += b; else if (m == c) pz -= c; else pz += e;
                        }
                    }
                if (!any) break;
            }
            float h = Math.Max(.05f, Half(px, py) - .42f);
            pz = Math.Max(-h, Math.Min(h, pz)); px = Math.Max(-133f, Math.Min(132.5f, px));
            return hit;
        }
        public bool Blocked(float x, float y, float z) { float a = x, b = z; Push(ref a, y, ref b); return Math.Sqrt((a - x) * (a - x) + (b - z) * (b - z)) > .03; }

        public void Move(Body s, float dx, float dz, float dt)
        {
            int n = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(dx * dx + dz * dz) / .12));
            for (int i = 0; i < n; i++)
            {
                float px = s.x + dx / n, pz = s.z + dz / n; Push(ref px, s.y, ref pz);
                float q = Ground(px, pz, s.y); if (q < s.y - 3.2f) continue;
                s.x = px; s.z = pz; if (s.vy <= 0 && q > s.y - .5f) s.y = q;
            }
            float g = Ground(s.x, s.z, s.y);
            if (s.vy > 0 || s.y > g + .02f) { s.vy -= 12 * dt; s.y += s.vy * dt; if (s.y <= g) { s.y = g; s.vy = 0; } }
            else { s.vy = 0; s.y = g; }
            s.grounded = s.y <= g + .03f;
        }
    }
}

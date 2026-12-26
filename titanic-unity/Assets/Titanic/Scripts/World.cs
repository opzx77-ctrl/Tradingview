// 하늘·바다·연기·빙산·시간대와 배의 항해 상태
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Titanic
{
    public class TimeSet
    {
        public string name; public Color zen, hor, sunC, deep; public Vector3 sun, sky, gnd, win; public float si, k, star, cloud, lamp, night, exp;
        static Color H(string s) { ColorUtility.TryParseHtmlString(s, out var c); return c.linear; }
        public static readonly TimeSet[] All =
        {
            new TimeSet { name = "낮", zen = H("#2a66ae"), hor = H("#b7d2e6"), sun = new Vector3(.42f, .62f, .55f), sunC = H("#fff3dc"), si = 3.4f, sky = new Vector3(.62f, .76f, .98f), gnd = new Vector3(.30f, .35f, .38f), k = .95f, star = 0, cloud = .9f, lamp = .72f, night = 0, win = new Vector3(1.15f, 1.2f, 1.2f), exp = .92f, deep = H("#0c3346") },
            new TimeSet { name = "석양", zen = H("#26406f"), hor = H("#f0a468"), sun = new Vector3(.9f, .105f, .36f), sunC = H("#ffb066"), si = 3, sky = new Vector3(.62f, .52f, .58f), gnd = new Vector3(.34f, .25f, .22f), k = .62f, star = .12f, cloud = 1, lamp = .95f, night = 1.5f, win = new Vector3(1.05f, .78f, .52f), exp = 1, deep = H("#122c3c") },
            new TimeSet { name = "밤 (1912.4.14)", zen = H("#04070f"), hor = H("#0d1626"), sun = new Vector3(-.4f, .5f, -.5f), sunC = H("#4a5a80"), si = .16f, sky = new Vector3(.05f, .065f, .11f), gnd = new Vector3(.02f, .025f, .035f), k = .9f, star = 1.3f, cloud = 0, lamp = 1.08f, night = 3.4f, win = new Vector3(.72f, .5f, .28f), exp = 1.12f, deep = H("#03080f") },
        };
    }

    public class World
    {
        public int time; public TimeSet T => TimeSet.All[time];
        public readonly Light sun; readonly Transform dome, sea; readonly Material mSea, mSmoke;
        // 항해: heading 라디안(우현 선회 +), speed 0~1.1, 바다 위 위치(m)
        public float heading, speed = 1, shake; public Vector2 pos; public int order = 5;
        class Berg { public float x, z, s, a; public Transform t; } readonly List<Berg> bergs = new List<Berg>(); readonly GameObject ice;
        static readonly float[] IcePos = { 620, 120, 1, 1500, -260, 1.4f, 2300, 190, .8f, 900, -900, 1.2f, 1900, 1100, 1.7f, -900, 700, 1, -1500, -600, 1.3f, 300, 1500, .9f, 2700, -1200, 1.5f, -300, -1700, 1.1f, 1300, 520, .7f, 3300, -60, 1.2f };

        public World(Transform root, Material shipWhite, bool hq)
        {
            Mesh sph = Sphere(3000, 32, 16);
            dome = Obj(root, "하늘", sph, new Material(Resources.Load<Shader>("Shaders/TitanicSky")));
            mSea = new Material(Resources.Load<Shader>("Shaders/TitanicSea")); sea = Obj(root, "바다", SeaMesh(hq ? 150 : 90, hq ? 160 : 96), mSea);
            mSmoke = new Material(Resources.Load<Shader>("Shaders/TitanicSmoke")); Obj(root, "연기", Smoke(hq ? 70 : 40), mSmoke);
            ice = new GameObject("빙산"); ice.transform.SetParent(root, false); var im = new Material(Resources.Load<Shader>("Shaders/TitanicIce")); var mesh = IceMesh(); for (int i = 0; i < IcePos.Length; i += 3) { float s = IcePos[i + 2]; var b = new Berg { x = IcePos[i], z = IcePos[i + 1], s = s, a = i / 3 * 1.7f, t = Obj(ice.transform, "빙산", mesh, im) }; b.t.localScale = new Vector3(s, s * (.8f + i / 3 % 3 * .2f), s); bergs.Add(b); }
            sun = new GameObject("해").AddComponent<Light>(); sun.transform.SetParent(root, false); sun.type = LightType.Directional; sun.shadowStrength = 1; sun.shadowBias = .04f; sun.shadowNormalBias = .4f;
            Set(1);
        }
        static Transform Obj(Transform root, string n, Mesh m, Material mat)
        {
            var g = new GameObject(n); g.transform.SetParent(root, false); g.AddComponent<MeshFilter>().sharedMesh = m; var r = g.AddComponent<MeshRenderer>(); r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false; r.lightProbeUsage = LightProbeUsage.Off; r.reflectionProbeUsage = ReflectionProbeUsage.Off; return g.transform;
        }
        static readonly Bounds Huge = new Bounds(Vector3.zero, Vector3.one * 12000);
        static Mesh Sphere(float R, int A, int B)
        {
            var v = new Vector3[(A + 1) * (B + 1)]; var t = new int[A * B * 6]; int k = 0;
            for (int j = 0; j <= B; j++) for (int i = 0; i <= A; i++) { float a = i * Mathf.PI * 2 / A, b = j * Mathf.PI / B; v[j * (A + 1) + i] = new Vector3(Mathf.Cos(a) * Mathf.Sin(b), Mathf.Cos(b), Mathf.Sin(a) * Mathf.Sin(b)) * R; }
            for (int j = 0; j < B; j++) for (int i = 0; i < A; i++) { int a = j * (A + 1) + i, b = a + A + 1; t[k++] = a; t[k++] = a + 1; t[k++] = b; t[k++] = b; t[k++] = a + 1; t[k++] = b + 1; }
            return new Mesh { vertices = v, triangles = t, bounds = Huge };
        }
        static Mesh SeaMesh(int N, int A)
        {
            var v = new Vector3[(N + 1) * (A + 1)]; var t = new int[N * A * 6]; int k = 0;
            for (int j = 0; j <= N; j++) { float r = j < 2 ? j * 3 : 3 + Mathf.Pow(j / (float)N, 3.2f) * 2900 + j * 1.1f; for (int i = 0; i <= A; i++) { float a = i * Mathf.PI * 2 / A; v[j * (A + 1) + i] = new Vector3(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r); } }
            for (int j = 0; j < N; j++) for (int i = 0; i < A; i++) { int a = j * (A + 1) + i, b = a + A + 1; t[k++] = a; t[k++] = a + 1; t[k++] = b + 1; t[k++] = a; t[k++] = b + 1; t[k++] = b; }
            return new Mesh { indexFormat = IndexFormat.UInt32, vertices = v, triangles = t, bounds = Huge };
        }
        static Mesh Smoke(int n)
        {
            float[] F = { 56.5f, 17.5f, -18.5f }; int c = F.Length * n; var v = new Vector3[c * 4]; var u = new Vector2[c * 4]; var s = new Vector2[c * 4]; var t = new int[c * 6]; var rnd = new System.Random(3);
            for (int i = 0; i < c; i++)
            {
                var sd = new Vector2((i % n) / (float)n, (float)rnd.NextDouble());
                for (int q = 0; q < 4; q++) { v[i * 4 + q] = new Vector3(F[i / n], 40.3f, 0); u[i * 4 + q] = new Vector2(q & 1, q >> 1); s[i * 4 + q] = sd; }
                int a = i * 4, k = i * 6; t[k] = a; t[k + 1] = a + 2; t[k + 2] = a + 1; t[k + 3] = a + 1; t[k + 4] = a + 2; t[k + 5] = a + 3;
            }
            var m = new Mesh { vertices = v, uv = u, uv2 = s, triangles = t, bounds = Huge }; return m;
        }

        static Mesh IceMesh()
        {
            const int A = 34, B = 18; var g = new Vector3[A, B + 1]; float N(Vector3 p) => Mathf.Sin(p.x * 3.1f + 1.3f) * Mathf.Cos(p.z * 2.7f + p.y) * .5f + Mathf.Sin(p.x * 7.3f + p.z * 5.1f) * Mathf.Cos(p.y * 6.7f) * .22f + Mathf.Abs(Mathf.Sin(p.x * 4.7f - p.z * 6.1f)) * .25f;
            for (int j = 0; j <= B; j++) for (int i = 0; i < A; i++) { float a = i * Mathf.PI * 2 / A, b = j * Mathf.PI / B; var p = new Vector3(Mathf.Cos(a) * Mathf.Sin(b), Mathf.Cos(b), Mathf.Sin(a) * Mathf.Sin(b)); p *= 1 + N(p) * .55f; p.y = p.y * .95f + (Mathf.Abs(p.x + .25f) < .3f ? .5f * Mathf.Max(0, p.y) : 0); g[i, j] = new Vector3(p.x * 34, p.y * 30 - 5, -p.z * 26); }
            var v = new List<Vector3>(); var n = new List<Vector3>();
            void Tri(Vector3 a, Vector3 b, Vector3 c) { var m = Vector3.Cross(b - a, c - a); if (m.sqrMagnitude < 1e-8f) return; m.Normalize(); v.Add(a); v.Add(b); v.Add(c); n.Add(m); n.Add(m); n.Add(m); }
            for (int j = 0; j < B; j++) for (int i = 0; i < A; i++) { int k = (i + 1) % A; Tri(g[i, j], g[i, j + 1], g[k, j]); Tri(g[k, j], g[i, j + 1], g[k, j + 1]); }
            // 바깥을 보도록 방향 맞추기
            int bad = 0; for (int i = 0; i < v.Count; i += 3) if (Vector3.Dot(n[i], v[i] + v[i + 1] + v[i + 2] + Vector3.up * 15) < 0) bad++; if (bad > v.Count / 6) { for (int i = 0; i < v.Count; i += 3) { var q = v[i + 1]; v[i + 1] = v[i + 2]; v[i + 2] = q; } for (int i = 0; i < n.Count; i++) n[i] = -n[i]; }
            var t = new int[v.Count]; for (int i = 0; i < t.Length; i++) t[i] = i; var M = new Mesh(); M.SetVertices(v); M.SetNormals(n); M.SetTriangles(t, 0); M.RecalculateBounds(); return M;
        }

        /// <summary>항해. 빙산에 부딪히면 true</summary>
        public bool Sail(float dt, float rudder, bool helm)
        {
            const float L = 4200; heading += rudder * speed * .032f * dt; float c = Mathf.Cos(heading), s = Mathf.Sin(heading); pos += new Vector2(c, s) * (speed * 9 * dt); bool hit = false; if (time != 2) return false;
            foreach (var b in bergs)
            {
                float rx = b.x - pos.x, rz = b.z - pos.y; rx -= Mathf.Round(rx / L) * L; rz -= Mathf.Round(rz / L) * L; float x = rx * c + rz * s, z = -rx * s + rz * c, r = 27 * b.s;
                if (!helm && Mathf.Abs(z) < 60 + r && x > 0 && x < 900) { float k = (z < 0 ? -1 : 1) * dt * 12; b.x -= k * s; b.z += k * c; }
                if (Mathf.Abs(x) < 128 + r && Mathf.Abs(z) < 13 + r) { float q = (z < 0 ? -1 : 1) * (16 + r - Mathf.Abs(z)); b.x -= q * s; b.z += q * c; z += q; if (Mathf.Abs(speed) > .08f) hit = true; }
                b.t.SetPositionAndRotation(ShipView.U(x, 0, z), Quaternion.Euler(0, -(b.a + heading) * Mathf.Rad2Deg, 0));
            }
            return hit;
        }
        /// <summary>자동 점검용: 빙산 하나를 뱃머리 앞에 둔다</summary>
        public void IceAhead(float d, float side) { float c = Mathf.Cos(heading), s = Mathf.Sin(heading); bergs[0].x = pos.x + c * d - s * side; bergs[0].z = pos.y + s * d + c * side; }

        static void G(string n, Vector3 v) => Shader.SetGlobalVector(n, v);
        static Vector3 C(Color c) => new Vector3(c.r, c.g, c.b);
        public void Set(int i)
        {
            time = i; var t = T; ice.SetActive(i == 2);
            G("_TZen", C(t.zen)); G("_THor", C(t.hor)); G("_TSunHue", C(t.sunC)); G("_TDeep", C(t.deep)); G("_TSunCol", C(t.sunC) * t.si);
            G("_TLamp", new Vector3(1.18f, .97f, .7f) * t.lamp); G("_TSky", t.sky * t.k); G("_TGnd", t.gnd * t.k); G("_TWin", t.win);
            Shader.SetGlobalFloat("_TStar", t.star); Shader.SetGlobalFloat("_TCloud", t.cloud); Shader.SetGlobalFloat("_TNight", t.night); Shader.SetGlobalFloat("_TMin", .05f);
        }
        /// <summary>배 기준 해 방향(Unity 좌표)</summary>
        public Vector3 SunDir()
        {
            var s = T.sun.normalized; float c = Mathf.Cos(heading), q = Mathf.Sin(heading);
            return ShipView.U(s.x * c + s.z * q, s.y, -s.x * q + s.z * c);
        }
        public void Tick(float dt, float t, Vector3 camU, float fire)
        {
            dome.position = camU; sea.position = new Vector3(camU.x, 0, camU.z);
            var sd = SunDir(); G("_TSunDir", sd); sun.transform.rotation = Quaternion.LookRotation(-sd);
            Shader.SetGlobalFloat("_TT", t); G("_TFire", new Vector3(1.35f, .46f, .12f) * fire);
            // 셰이더는 Unity 좌표(z 반전)이므로 회전 방향도 반대
            Shader.SetGlobalVector("_TShipPos", new Vector4(pos.x, -pos.y, Mathf.Cos(heading), -Mathf.Sin(heading)));
            float s = Mathf.Clamp01(Mathf.Abs(speed)); mSea.SetFloat("_Speed", s); mSmoke.SetFloat("_Speed", s);
        }
    }
}

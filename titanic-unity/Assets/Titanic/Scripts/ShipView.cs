// 배 그리기: 재질·메시·인스턴스를 만들고 보이는 구역만 그린다.
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;

namespace Titanic
{
    public class ShipView
    {
        [StructLayout(LayoutKind.Sequential)]
        public struct Vtx { public Vector3 p; public sbyte nx, ny, nz, nw; public Color32 c; public Vector2 uv; public Color32 b; }
        static readonly VertexAttributeDescriptor[] Layout =
        {
            new VertexAttributeDescriptor(VertexAttribute.Position, VertexAttributeFormat.Float32, 3),
            new VertexAttributeDescriptor(VertexAttribute.Normal, VertexAttributeFormat.SNorm8, 4),
            new VertexAttributeDescriptor(VertexAttribute.Color, VertexAttributeFormat.UNorm8, 4),
            new VertexAttributeDescriptor(VertexAttribute.TexCoord0, VertexAttributeFormat.Float32, 2),
            new VertexAttributeDescriptor(VertexAttribute.TexCoord1, VertexAttributeFormat.UNorm8, 4),
        };

        public class Part { public Mesh mesh; public Material mat; public bool shadow; }
        public class Group
        {
            public int deck, proto = -1; public Vector3 mn, mx; public bool visible;
            public MeshRenderer rend;                                   // 고정 메시
            public Part[] parts; public Matrix4x4[] m; public MaterialPropertyBlock mpb; public Bounds bounds; // 인스턴스
            public int srcOffset;
        }

        public readonly ShipData D; readonly ShipPhysics phys;
        public readonly Material[] mats, imats;
        public readonly List<Group> groups = new List<Group>();
        readonly Dictionary<int, Part[]> protoCache = new Dictionary<int, Part[]>();
        Vector3 last = new Vector3(1e9f, 0, 0);

        /// <summary>배 좌표 → Unity 좌표</summary>
        public static Vector3 U(float x, float y, float z) => new Vector3(x, y, -z);

        public ShipView(ShipData d, ShipPhysics ph, bool normals)
        {
            D = d; phys = ph; mats = new Material[d.mats.Length]; imats = new Material[d.mats.Length];
            for (int i = 0; i < mats.Length; i++) { mats[i] = MakeMat(d.mats[i], normals); imats[i] = new Material(mats[i]) { enableInstancing = true }; }
            Shader.SetGlobalTexture("_TitanicEnv", MakeEnv());
        }

        static Material MakeMat(MatDef m, bool normals)
        {
            var sh = Resources.Load<Shader>(m.glass > 0 ? "Shaders/TitanicGlass" : "Shaders/TitanicShip");
            var M = new Material(sh) { name = m.name };
            Texture2D T(string n)
            {
                var t = Resources.Load<Texture2D>("Titanic/tex/" + n);
                if (t == null) { Debug.LogWarning("텍스처 없음: " + n); return null; }
                t.wrapMode = TextureWrapMode.Repeat; t.anisoLevel = 8; return t;
            }
            if (m.tex != null) M.SetTexture("_MainTex", T(m.tex));
            if (m.nrm != null && normals) { var t = T(m.nrm); if (t) { M.SetTexture("_BumpMap", t); M.SetFloat("_HasNrm", 1); } }
            M.SetVector("_BaseCol", new Vector4(m.gain, m.gain, m.gain, 1));
            M.SetFloat("_Rough", m.rough); M.SetFloat("_Metal", m.metal); M.SetFloat("_Glow", m.glow); M.SetFloat("_Port", m.port ? 1 : 0); M.SetFloat("_UseTint", m.tint ? 1 : 0);
            if (m.glass > 0)
            {
                ColorUtility.TryParseHtmlString(m.glass == 2 ? "#3fa8a4" : "#dfeaf0", out var c); M.SetVector("_BaseCol", c.linear);
                M.SetFloat("_Opacity", m.glass == 2 ? .62f : .16f);
            }
            else { M.SetFloat("_Cut", m.alpha ? .42f : 0); M.SetFloat("_Cull", m.alpha || m.dbl ? 0 : 2); }
            return M;
        }

        // 창과 천장등이 있는 방을 거칠기별로 흐린 반사 큐브맵
        static Cubemap MakeEnv()
        {
            float Ev(Vector3 d)
            {
                if (d.y > .02f)
                {
                    float x = d.x / d.y * 6.85f, z = d.z / d.y * 6.85f;
                    for (int i = -6; i <= 6; i += 6) for (int j = -6; j <= 6; j += 6) if (Mathf.Abs(x - i) < .75f && Mathf.Abs(z - j) < .75f) return 7;
                }
                if (Mathf.Abs(d.z) > .02f)
                {
                    float k = 11.85f / Mathf.Abs(d.z), x = d.x * k, y = d.y * k;
                    if (Mathf.Abs(y - 2) < 2) for (int i = -9; i <= 9; i += 6) if (Mathf.Abs(x - i) < 1.2f) return 2.2f;
                }
                float h = Mathf.Max(Mathf.Abs(d.x), Mathf.Abs(d.z)) / Mathf.Max(1e-4f, Mathf.Abs(d.y));
                return d.y > 0 && h * 7.5f < 20 ? .62f : d.y < 0 && h * 5.5f < 20 ? .16f : .42f;
            }
            const int N = 32, S = 56; int mips = 6;
            var cube = new Cubemap(N, TextureFormat.RGBAHalf, mips) { filterMode = FilterMode.Trilinear, name = "실내 반사" };
            for (int mip = 0; mip < mips; mip++)
            {
                int n = N >> mip; float r = Mathf.Max(.06f, mip / (float)(mips - 1)), a = r * r;
                for (int f = 0; f < 6; f++)
                {
                    var px = new Color[n * n];
                    for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
                        {
                            float u = (x + .5f) / n * 2 - 1, v = 1 - (y + .5f) / n * 2;
                            Vector3 d = (f == 0 ? new Vector3(1, v, -u) : f == 1 ? new Vector3(-1, v, u) : f == 2 ? new Vector3(u, 1, -v) : f == 3 ? new Vector3(u, -1, v) : f == 4 ? new Vector3(u, v, 1) : new Vector3(-u, v, -1)).normalized;
                            Vector3 t = Vector3.Cross(Mathf.Abs(d.y) < .9f ? Vector3.up : Vector3.right, d).normalized, b = Vector3.Cross(d, t);
                            float sum = 0, w = 0;
                            for (int s = 0; s < S; s++)
                            {
                                float e = (s + .5f) / S, ph = s * 2.399963f, ct = Mathf.Sqrt((1 - e) / (1 + (a * a - 1) * e)), st = Mathf.Sqrt(1 - ct * ct);
                                Vector3 h = t * (st * Mathf.Cos(ph)) + b * (st * Mathf.Sin(ph)) + d * ct, l = 2 * Vector3.Dot(d, h) * h - d; float nl = Vector3.Dot(d, l);
                                if (nl > 0) { sum += Ev(l) * nl; w += nl; }
                            }
                            float c = sum / Mathf.Max(w, 1e-4f); px[y * n + x] = new Color(c, c, c, 1);
                        }
                    cube.SetPixels(px, (CubemapFace)f, mip);
                }
            }
            cube.Apply(false, true); return cube;
        }

        public Mesh BuildMesh(MeshDef m, bool mirror = false)
        {
            var b = D.bin; var v = new Vtx[m.c]; float sx = mirror ? -1 : 1;
            for (int i = 0; i < m.c; i++)
            {
                int o = m.v + i * 24;
                float X = m.b[0] + (b[o] | b[o + 1] << 8) / 65535f * m.b[3], Y = m.b[1] + (b[o + 2] | b[o + 3] << 8) / 65535f * m.b[4], Z = m.b[2] + (b[o + 4] | b[o + 5] << 8) / 65535f * m.b[5];
                v[i].p = new Vector3(X * sx, Y, -Z);
                v[i].nx = (sbyte)(mirror ? -(sbyte)b[o + 8] : (sbyte)b[o + 8]); v[i].ny = (sbyte)b[o + 9]; v[i].nz = (sbyte)-(sbyte)b[o + 10];
                v[i].uv = new Vector2((short)(b[o + 12] | b[o + 13] << 8) / 1024f, (short)(b[o + 14] | b[o + 15] << 8) / 1024f);
                v[i].b = new Color32(b[o + 16], b[o + 17], b[o + 18], b[o + 19]); v[i].c = new Color32(b[o + 20], b[o + 21], b[o + 22], 255);
            }
            // z 뒤집기 → 앞면 방향 반전. 좌우 거울이면 한 번 더 뒤집혀 원래대로.
            var ix = new int[m.n];
            for (int i = 0; i < m.n; i++) ix[i] = m.u32 ? b[m.i + i * 4] | b[m.i + i * 4 + 1] << 8 | b[m.i + i * 4 + 2] << 16 | b[m.i + i * 4 + 3] << 24 : b[m.i + i * 2] | b[m.i + i * 2 + 1] << 8;
            if (!mirror) for (int i = 0; i < m.n; i += 3) { int t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
            var M = new Mesh { name = D.mats[m.mat].name, indexFormat = m.c > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16 };
            M.SetVertexBufferParams(m.c, Layout); M.SetVertexBufferData(v, 0, 0, m.c);
            M.SetIndices(ix, MeshTopology.Triangles, 0, false);
            M.bounds = new Bounds(new Vector3((m.b[0] + m.b[3] / 2) * sx, m.b[1] + m.b[4] / 2, -(m.b[2] + m.b[5] / 2)), new Vector3(m.b[3], m.b[4], m.b[5]));
            M.UploadMeshData(true); return M;
        }

        public Part[] Proto(int i, bool mirror = false)
        {
            int k = i * 2 + (mirror ? 1 : 0); if (protoCache.TryGetValue(k, out var p)) return p;
            p = System.Array.ConvertAll(D.protos[i], q => new Part { mesh = BuildMesh(q, mirror), mat = imats[q.mat], shadow = D.mats[q.mat].glass == 0 });
            return protoCache[k] = p;
        }
        public Part[] Proto(string name, bool mirror = false) => Proto(System.Array.IndexOf(D.protoNames, name), mirror);

        /// <summary>배 좌표계의 위치·회전·크기를 Unity 행렬로</summary>
        public static Matrix4x4 Mat(float x, float y, float z, float rot, float sx, float sy, float sz)
        {
            float c = Mathf.Cos(rot), s = Mathf.Sin(rot); var m = Matrix4x4.identity;
            m.m00 = c * sx; m.m02 = -s * sz; m.m20 = s * sx; m.m22 = c * sz; m.m11 = sy; m.m03 = x; m.m13 = y; m.m23 = -z; return m;
        }

        /// <summary>무거운 메시 만들기를 여러 프레임에 나눈다. 진행률 반환.</summary>
        public IEnumerator<float> Build(Transform root)
        {
            int total = D.meshes.Length + D.inst.Length, done = 0;
            foreach (var m in D.meshes)
            {
                var go = new GameObject(D.mats[m.mat].name); go.transform.SetParent(root, false); go.AddComponent<MeshFilter>().sharedMesh = BuildMesh(m);
                var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = mats[m.mat]; r.shadowCastingMode = D.mats[m.mat].glass > 0 ? ShadowCastingMode.Off : ShadowCastingMode.On;
                r.lightProbeUsage = LightProbeUsage.Off; r.reflectionProbeUsage = ReflectionProbeUsage.Off; r.enabled = false;
                groups.Add(new Group { deck = m.deck, rend = r, mn = new Vector3(m.b[0], m.b[1], m.b[2]), mx = new Vector3(m.b[0] + m.b[3], m.b[1] + m.b[4], m.b[2] + m.b[5]) });
                if (++done % 40 == 0) yield return done / (float)total;
            }
            foreach (var q in D.inst)
            {
                var f = D.Floats(q.o, q.n * 9); var g = new Group { deck = q.deck, proto = q.proto, parts = Proto(q.proto), m = new Matrix4x4[q.n], mpb = new MaterialPropertyBlock(), srcOffset = q.o };
                var bk = new Vector4[q.n]; var ti = new Vector4[q.n]; Vector3 a = Vector3.one * 1e9f, z = -a;
                for (int i = 0; i < q.n; i++)
                {
                    int o = i * 9, u = q.o + i * 36 + 28; var p = new Vector3(f[o], f[o + 1], f[o + 2]); a = Vector3.Min(a, p); z = Vector3.Max(z, p);
                    g.m[i] = Mat(p.x, p.y, p.z, f[o + 3], f[o + 4], f[o + 5], f[o + 6]);
                    bk[i] = new Vector4(D.bin[u], D.bin[u + 1], D.bin[u + 2], D.bin[u + 3]) / 255f; ti[i] = new Vector4(D.bin[u + 4], D.bin[u + 5], D.bin[u + 6], 255) / 255f;
                }
                var e = Vector3.one * (q.deck < 0 ? 9 : 2.5f); g.mn = a - e; g.mx = z + e; g.mpb.SetVectorArray("_IBake", bk); g.mpb.SetVectorArray("_ITint", ti);
                var c = (g.mn + g.mx) / 2; g.bounds = new Bounds(U(c.x, c.y, c.z), g.mx - g.mn); groups.Add(g);
                if (++done % 40 == 0) yield return done / (float)total;
            }
        }

        static float Gap(float a, float b, float v) => Mathf.Max(a - v, 0, v - b);
        /// <summary>c = 배 좌표의 카메라 위치</summary>
        public void Cull(Vector3 c, bool force = false, float far = 1)
        {
            if (!force && (last - c).sqrMagnitude < .35f) return; last = c;
            float y = c.y - 1.2f - phys.Sheer(c.x); int dk = phys.DeckAt(y);
            bool shaft = c.x > -46 && c.x < -20 && Mathf.Abs(c.z) < 14 && dk >= 5, outside = Mathf.Abs(c.z) > phys.Half(c.x, y) + .5f || y > 21.5f || Mathf.Abs(c.x) > 134;
            foreach (var g in groups)
            {
                bool v, i = g.rend == null; float dx = Gap(g.mn.x, g.mx.x, c.x), dy = Gap(g.mn.y, g.mx.y, c.y), dz = Gap(g.mn.z, g.mx.z, c.z);
                if (g.deck < 0) v = i ? (outside ? dx < 240 : dk < 4 || dx + dy < 12) : (outside || dk < 5 || c.y < 9 && dy < 6);
                else if (outside) v = Mathf.Sqrt(dx * dx + dy * dy + dz * dz) < (i ? 22 : 40);
                else
                {
                    float h = Mathf.Sqrt(dx * dx + dz * dz); int a = Mathf.Abs(g.deck - dk);
                    v = a == 0 ? h < (i ? 34 : 62) * far : a == 1 ? h < (i ? 13 : 19) : Mathf.Sqrt(h * h + dy * dy) < 11;
                    if (shaft && g.deck >= 5 && h < 24) v = true;
                    if (dk == 8 && g.deck == 8) v = h < 48 * far;
                }
                if (v != g.visible) { g.visible = v; if (!i) g.rend.enabled = v; }
            }
        }

        public void Draw(bool shadows)
        {
            foreach (var g in groups)
                if (g.visible && g.rend == null)
                    foreach (var p in g.parts)
                    {
                        var rp = new RenderParams(p.mat) { matProps = g.mpb, worldBounds = g.bounds, receiveShadows = true, shadowCastingMode = shadows && p.shadow ? ShadowCastingMode.On : ShadowCastingMode.Off, lightProbeUsage = LightProbeUsage.Off, reflectionProbeUsage = ReflectionProbeUsage.Off };
                        Graphics.RenderMeshInstanced(rp, p.mesh, 0, g.m);
                    }
        }
    }
}

// 1인칭 손. 웹 버전 src/hands.js 와 같은 식(배 좌표계 행렬)이고 그릴 때만 Unity 좌표로 뒤집는다.
// 벽에 파묻히지 않게 눈 쪽으로 축소(K)해 그린다(보이는 크기는 같음).
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Titanic
{
    public class Hands
    {
        const float K = .45f; readonly ShipView view; readonly Dictionary<string, ShipView.Part[]> R = new Dictionary<string, ShipView.Part[]>(), L = new Dictionary<string, ShipView.Part[]>();
        readonly MaterialPropertyBlock mpb = new MaterialPropertyBlock(), mpl = new MaterialPropertyBlock(); readonly float[] probe = new float[4]; Vector4 bake; float act = 9, sway, g0; Vector2 lag; readonly Vector4[] b1 = new Vector4[1], t1 = new Vector4[1]; readonly Matrix4x4[] m1 = new Matrix4x4[1]; float sun = 1;
        public bool visible = true;
        public Hands(ShipView v)
        {
            view = v; foreach (var n in new[] { "handA", "handB", "handG", "handN", "handF", "gTumbler", "gFlute", "gWine", "gMug", "gCup", "liquid", "shovel", "coalbit" }) R[n] = v.Proto(n);
            foreach (var n in new[] { "handA", "handF" }) L[n] = v.Proto(n, true); mpb.SetVectorArray("_ITint", new[] { Vector4.one });
        }
        public void Use() { act = 0; }
        static float Sm(float t) { t = Mathf.Clamp01(t); return t * t * (3 - 2 * t); }
        static Matrix4x4 Eul(float x, float y, float z, float rx, float ry, float rz) => MX.T(x, y, z) * MX.RY(ry) * MX.RX(rx) * MX.RZ(rz);
        void Put(ShipView.Part[] parts, Matrix4x4 ship, MaterialPropertyBlock mp = null)
        {
            m1[0] = MX.Flip(ship);
            foreach (var p in parts)
            {
                var rp = new RenderParams(p.mat) { matProps = mp ?? mpb, worldBounds = new Bounds(m1[0].GetColumn(3), Vector3.one * 3), receiveShadows = false, shadowCastingMode = ShadowCastingMode.Off, lightProbeUsage = LightProbeUsage.Off, reflectionProbeUsage = ReflectionProbeUsage.Off };
                Graphics.RenderMeshInstanced(rp, p.mesh, 0, m1);
            }
        }
        // 물체 행렬 M(축 +y)의 높이 gy를 쥔 손. r=굵기, spin=축 둘레 회전
        static Matrix4x4 Grip(Matrix4x4 M, float gy, float spin, bool left, float r)
        {
            bool fist = r < .022f; float cx = 0, cy = fist ? -.028f : -.0155f - r, cz = fist ? -.095f : r < .03f ? -.075f : -.085f;
            return M * MX.T(0, gy, 0) * MX.RY(spin) * MX.RZ(left ? Mathf.PI / 2 : -Mathf.PI / 2) * MX.T(left ? cx : -cx, -cy, -cz);
        }
        public void Tick(Matrix4x4 eye, Matrix4x4 body, float aspect, Pose p, Body S, int deck, float dt, float t, float bob, float speed, float dyaw, float dpitch, float outside)
        {
            act += dt; float k = 1 - Mathf.Exp(-dt * 9); sway += (Mathf.Min(1.5f, speed) - sway) * k;
            lag.x += (Mathf.Clamp(dyaw * 1.6f, -.09f, .09f) - lag.x) * k; lag.y += (Mathf.Clamp(dpitch * 1.4f, -.07f, .07f) - lag.y) * k;
            view.D.Probe(deck, S.x, S.z, probe); bake += (new Vector4(probe[0], probe[1], probe[2], Mathf.Min(probe[3] * .72f, .4f)) - bake) * (1 - Mathf.Exp(-dt * 6)); b1[0] = bake; mpb.SetVectorArray("_IBake", b1); sun += (outside - sun) * k; mpb.SetFloat("_SunK", sun); mpl.SetFloat("_SunK", sun);
            if (!visible) return;
            var E = eye * MX.SC(K); float w = sway, s = Mathf.Sin(bob), c = Mathf.Cos(bob * 2), X = Mathf.Min(.215f, .06f + .105f * aspect), Z = -.4f, Y = -.238f - .026f * Mathf.Max(0, 1 - w) + Mathf.Sin(t * 1.5f) * .004f + (S.grounded ? 0 : .02f), lx = -lag.x * .5f, ly = -lag.y * .5f; int kind = p == null ? 0 : p.kind;
            void Fist(Matrix4x4 M, bool l, float spin) => Put(l ? L["handF"] : R["handF"], body * Grip(M, 0, (l ? 1 : -1) * spin, l, .01f));
            if (kind == 1)
            {
                float g = Mathf.Repeat(p.a + .45f, .9f) - .45f; g0 = Mathf.Lerp(g0, g, 1 - Mathf.Exp(-dt * 22));
                for (int l = 0; l < 2; l++) { float a = (l > 0 ? -1 : 1) * p.at + g0; Fist(MX.T(p.c.x, p.c.y, p.c.z) * MX.RZ(-a) * MX.T(0, p.R, 0) * MX.RZ(l > 0 ? -Mathf.PI / 2 : Mathf.PI / 2), l > 0, p.spin); }
                return;
            }
            if (kind == 2) { for (int l = 0; l < 2; l++) Fist(MX.T(p.c.x + (l > 0 ? -1 : 1) * p.w, p.c.y, p.c.z) * MX.RZ(l > 0 ? -Mathf.PI / 2 : Mathf.PI / 2), l > 0, p.spin); return; }
            if (kind == 3)
            {
                float u = p.t, dig = Sm(u / .3f) * (1 - Sm((u - .34f) / .2f)), thr = Sm((u - .5f) / .14f) * (1 - Sm((u - .72f) / .25f)), lift = Sm((u - .3f) / .2f) * (1 - Sm((u - .75f) / .25f));
                var B = body * MX.SC(K); var M = MX.T(.12f + .1f * dig - .12f * thr, -.29f - .12f * dig + .07f * lift + .05f * thr, -.38f + .05f * dig - .3f * thr) * MX.RY(-.35f * dig + .18f * thr) * MX.RX(1.2f - .3f * dig + .2f * lift + .1f * thr) * MX.RZ(.12f);
                Put(R["shovel"], B * M * MX.RY(Mathf.PI / 2)); if (u > .22f && u < .6f) Put(R["coalbit"], B * M * MX.T(0, -.78f, -.02f)); Put(R["handF"], B * Grip(M, .18f, .8f, false, .016f)); Put(L["handF"], B * Grip(M, -.3f, -.8f, true, .016f)); return;
            }
            Put(L["handA"], E * Eul(-X + lx + .012f * s * w, Y + ly + (-.03f * s + .008f * c) * w, Z + .05f * s * w, .42f + .12f * s * w, -.13f + lx, .5f));
            if (kind == 4)
            {
                var h = p.hold; var D = Drink.All[h.type]; float e = Sm(h.up), i = Sm(h.fade), tilt = e * (.75f + .55f * (1 - h.lvl));
                var M = E * MX.T(Mathf.Lerp(Mathf.Min(.17f, X * .8f), .012f, e) + lx, Mathf.Lerp(-.155f, -.115f, e) + ly - (1 - i) * .3f + (.008f * c + .012f * s) * w * (1 - e), Mathf.Lerp(-.4f, -.135f, e)) * MX.RY(.25f * (1 - e)) * MX.RX(tilt) * MX.RZ(-.06f * (1 - e));
                Put(R[D.glass], M); if (h.lvl > .02f) { t1[0] = ((Color)D.c).gamma; mpl.SetVectorArray("_IBake", b1); mpl.SetVectorArray("_ITint", t1); Put(R["liquid"], M * MX.T(0, D.b, 0) * MX.SC(D.lr, D.h * h.lvl, D.lr), mpl); }
                Put(D.r < .03f ? R["handN"] : R["handG"], Grip(M, D.glass == "gTumbler" ? -.012f : 0, -.55f - .3f * e, false, D.r)); return;
            }
            float A = act, r = A < .22f ? A / .22f : A < .5f ? 1 : A < .85f ? 1 - (A - .5f) / .35f : 0, q = r * r * (3 - 2 * r), px = X + lx + .012f * s * w, py = Y + ly + (.03f * s + .008f * c) * w, pz = Z - .05f * s * w;
            Put(q < .35f ? R["handA"] : R["handB"], E * Eul(px + (.075f - px) * q * .8f, py + (-.115f - py) * q, pz - .1f * q, .42f - .12f * s * w * (1 - q) - .02f * q, .13f + lx + .3f * q, -.5f * (1 - q * .7f)));
        }
    }
}

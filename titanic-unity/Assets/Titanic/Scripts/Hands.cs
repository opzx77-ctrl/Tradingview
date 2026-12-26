// 1인칭 손. 벽에 파묻히지 않게 눈 쪽으로 축소(K)해 그린다(보이는 크기는 같음).
using UnityEngine;
using UnityEngine.Rendering;

namespace Titanic
{
    public class Hands
    {
        const float K = .45f; readonly ShipView view; readonly ShipView.Part[] R, L, P; readonly MaterialPropertyBlock mpb = new MaterialPropertyBlock();
        readonly float[] probe = new float[4]; Vector4 bake; float act = 9, sway; Vector2 lag; readonly Vector4[] b1 = new Vector4[1]; readonly Matrix4x4[] m1 = new Matrix4x4[1];
        public bool visible = true;
        public Hands(ShipView v) { view = v; R = v.Proto("handA"); L = v.Proto("handA", true); P = v.Proto("handB"); mpb.SetVectorArray("_ITint", new[] { Vector4.one }); }
        public void Use() { act = 0; }

        // 웹 버전과 같은 카메라 공간(x 오른쪽, y 위, −z 앞, YXZ 회전)을 Unity 카메라 공간으로
        static Matrix4x4 Local(float x, float y, float z, float rx, float ry, float rz, float s)
        {
            Quaternion q = Quaternion.AngleAxis(ry * Mathf.Rad2Deg, Vector3.up) * Quaternion.AngleAxis(rx * Mathf.Rad2Deg, Vector3.right) * Quaternion.AngleAxis(rz * Mathf.Rad2Deg, Vector3.forward);
            q = new Quaternion(-q.x, -q.y, q.z, q.w); // z 반전
            return Matrix4x4.TRS(new Vector3(x, y, -z) * s, q, Vector3.one * s);
        }
        void Draw(ShipView.Part[] parts, Matrix4x4 world, bool shadow)
        {
            m1[0] = world;
            foreach (var p in parts)
            {
                var rp = new RenderParams(p.mat) { matProps = mpb, worldBounds = new Bounds(world.GetColumn(3), Vector3.one * 2), receiveShadows = shadow, shadowCastingMode = ShadowCastingMode.Off, lightProbeUsage = LightProbeUsage.Off, reflectionProbeUsage = ReflectionProbeUsage.Off };
                Graphics.RenderMeshInstanced(rp, p.mesh, 0, m1);
            }
        }
        public void Tick(Camera cam, Body S, int deck, float dt, float t, float bob, float speed, float dyaw, float dpitch, bool shadow)
        {
            act += dt; float k = 1 - Mathf.Exp(-dt * 9); sway += (Mathf.Min(1.5f, speed) - sway) * k;
            lag.x += (Mathf.Clamp(dyaw * 1.6f, -.09f, .09f) - lag.x) * k; lag.y += (Mathf.Clamp(dpitch * 1.4f, -.07f, .07f) - lag.y) * k;
            view.D.Probe(deck, S.x, S.z, probe); bake += (new Vector4(probe[0], probe[1], probe[2], probe[3]) - bake) * (1 - Mathf.Exp(-dt * 6)); b1[0] = bake; mpb.SetVectorArray("_IBake", b1);
            if (!visible) return;
            float w = sway, s = Mathf.Sin(bob), c = Mathf.Cos(bob * 2), X = Mathf.Min(.215f, .06f + .105f * cam.aspect), Z = -.4f, Y = -.238f - .026f * Mathf.Max(0, 1 - w) + Mathf.Sin(t * 1.5f) * .004f + (S.grounded ? 0 : .02f), lx = -lag.x * .5f, ly = -lag.y * .5f;
            float a = act, r = a < .22f ? a / .22f : a < .5f ? 1 : a < .85f ? 1 - (a - .5f) / .35f : 0, e = r * r * (3 - 2 * r); var C = cam.transform.localToWorldMatrix;
            Draw(L, C * Local(-X + lx + .012f * s * w, Y + ly + (-.03f * s + .008f * c) * w, Z + .05f * s * w, .42f + .12f * s * w, -.13f + lx, .5f, K), shadow);
            float px = X + lx + .012f * s * w, py = Y + ly + (.03f * s + .008f * c) * w, pz = Z - .05f * s * w;
            Draw(e < .35f ? R : P, C * Local(px + (.075f - px) * e * .8f, py + (-.115f - py) * e, pz - .1f * e, .42f - .12f * s * w * (1 - e) - .02f * e, .13f + lx + .3f * e, -.5f * (1 - e * .7f), K), shadow);
        }
    }
}

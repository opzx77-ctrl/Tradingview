// 실제로 움직이는 것들: 문, 배 운전, 구명정, 자동차, 술·차, 석탄, 앉기·눕기, 체육관 기구. 웹 버전 src/interact.js 와 같은 로직.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Titanic
{
    /// <summary>배 좌표계(오른손) 행렬. 그릴 때 Flip으로 Unity 좌표로 바꾼다.</summary>
    public static class MX
    {
        public static Matrix4x4 T(float x, float y, float z) { var m = Matrix4x4.identity; m.m03 = x; m.m13 = y; m.m23 = z; return m; }
        public static Matrix4x4 RX(float a) { float c = Mathf.Cos(a), s = Mathf.Sin(a); var m = Matrix4x4.identity; m.m11 = c; m.m12 = -s; m.m21 = s; m.m22 = c; return m; }
        public static Matrix4x4 RY(float a) { float c = Mathf.Cos(a), s = Mathf.Sin(a); var m = Matrix4x4.identity; m.m00 = c; m.m02 = s; m.m20 = -s; m.m22 = c; return m; }
        public static Matrix4x4 RZ(float a) { float c = Mathf.Cos(a), s = Mathf.Sin(a); var m = Matrix4x4.identity; m.m00 = c; m.m01 = -s; m.m10 = s; m.m11 = c; return m; }
        public static Matrix4x4 SC(float x, float y, float z) { var m = Matrix4x4.identity; m.m00 = x; m.m11 = y; m.m22 = z; return m; }
        public static Matrix4x4 SC(float s) => SC(s, s, s);
        public static Vector3 Mul(Matrix4x4 m, Vector3 p) => new Vector3(m.m00 * p.x + m.m01 * p.y + m.m02 * p.z + m.m03, m.m10 * p.x + m.m11 * p.y + m.m12 * p.z + m.m13, m.m20 * p.x + m.m21 * p.y + m.m22 * p.z + m.m23);
        public static Matrix4x4 Flip(Matrix4x4 m) { m.m02 = -m.m02; m.m12 = -m.m12; m.m20 = -m.m20; m.m21 = -m.m21; m.m23 = -m.m23; return m; }
        /// <summary>+y 축을 v 방향으로 돌리는 행렬</summary>
        public static Matrix4x4 UpTo(Vector3 v)
        {
            v = v.normalized; Vector3 a = Mathf.Abs(v.x) < .9f ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), z = Vector3.Cross(a, v).normalized, x = Vector3.Cross(v, z); var m = Matrix4x4.identity;
            m.m00 = x.x; m.m10 = x.y; m.m20 = x.z; m.m01 = v.x; m.m11 = v.y; m.m21 = v.z; m.m02 = z.x; m.m12 = z.y; m.m22 = z.z; return m;
        }
    }

    /// <summary>움직이는 물체 한 종류의 인스턴스 묶음</summary>
    public class DynBatch
    {
        const int Max = 100; readonly ShipView.Part[] parts; readonly List<Matrix4x4[]> m = new List<Matrix4x4[]>(); readonly List<Vector4[]> b = new List<Vector4[]>(); readonly List<MaterialPropertyBlock> mp = new List<MaterialPropertyBlock>(); static readonly Vector4[] White = Make(); int n;
        static Vector4[] Make() { var w = new Vector4[Max]; for (int i = 0; i < Max; i++) w[i] = Vector4.one; return w; }
        public DynBatch(ShipView v, int proto) { parts = v.Proto(proto); }
        public DynBatch(ShipView v, string proto) { parts = v.Proto(proto); }
        public void Begin() { n = 0; }
        public void Add(Matrix4x4 ship, Vector4 bake) { int k = n / Max; if (k == m.Count) { m.Add(new Matrix4x4[Max]); b.Add(new Vector4[Max]); mp.Add(new MaterialPropertyBlock()); } m[k][n % Max] = MX.Flip(ship); b[k][n % Max] = bake; n++; }
        public void Draw(Vector3 centre, bool shadows)
        {
            for (int k = 0; k * Max < n; k++)
            {
                mp[k].SetVectorArray("_IBake", b[k]); mp[k].SetVectorArray("_ITint", White);
                foreach (var p in parts)
                {
                    var rp = new RenderParams(p.mat) { matProps = mp[k], worldBounds = new Bounds(centre, Vector3.one * 700), receiveShadows = true, shadowCastingMode = shadows && p.shadow ? ShadowCastingMode.On : ShadowCastingMode.Off, lightProbeUsage = LightProbeUsage.Off, reflectionProbeUsage = ReflectionProbeUsage.Off };
                    Graphics.RenderMeshInstanced(rp, p.mesh, 0, m[k], Mathf.Min(Max, n - k * Max));
                }
            }
        }
    }

    public class Choice { public string label; public Action run; public Choice(string l, Action r) { label = l; run = r; } }

    public class Drink
    {
        public string glass, name; public float r, h, b, lr, a; public Vector4 c;
        Drink(string g, float r, float c0, float c1, float c2, float h, float b, float lr, float a, string n) { glass = g; this.r = r; c = new Vector4(c0, c1, c2, 1); this.h = h; this.b = b; this.lr = lr; this.a = a; name = n; }
        public static readonly Dictionary<string, Drink> All = new Dictionary<string, Drink>
        {
            ["brandy"] = new Drink("gTumbler", .038f, .35f, .1f, .015f, .035f, -.029f, .0325f, .3f, "브랜디"), ["whisky"] = new Drink("gTumbler", .038f, .55f, .22f, .03f, .035f, -.031f, .0325f, .3f, "위스키"),
            ["champagne"] = new Drink("gFlute", .026f, .8f, .6f, .2f, .115f, -.036f, .0225f, .2f, "샴페인"), ["wine"] = new Drink("gWine", .036f, .16f, .004f, .012f, .05f, -.029f, .032f, .22f, "와인"),
            ["stout"] = new Drink("gMug", .043f, .03f, .012f, .006f, .12f, -.05f, .037f, .22f, "흑맥주"), ["tea"] = new Drink("gCup", .036f, .38f, .1f, .015f, .03f, -.008f, .034f, 0, "홍차"), ["coffee"] = new Drink("gCup", .036f, .05f, .018f, .006f, .03f, -.008f, .034f, 0, "커피"),
        };
    }
    public class Hold { public string type; public float lvl = 1, fade, up, sip = -1, l0; public bool gulped, leaving; }

    /// <summary>손 자세. kind: 0 없음, 1 타륜, 2 손잡이, 3 삽, 4 잔</summary>
    public class Pose { public int kind; public Vector3 c; public float R, at, a, w, spin, t; public Hold hold; }

    public class Interact
    {
        public enum Mode { None, Helm, Car, Boat, Seat }
        public static readonly (string n, float v)[] Orders = { ("전속 후진", -.45f), ("반속 후진", -.22f), ("정지", 0), ("미속 전진", .28f), ("반속 전진", .6f), ("전속 전진", 1) };
        class SeatType { public float h, z; public string k; public float[] o; }
        static readonly Dictionary<string, SeatType> Types = new Dictionary<string, SeatType>
        {
            ["chair"] = St(.48f, 0, "sit"), ["swivel"] = St(.48f, 0, "sit"), ["armchair"] = St(.48f, .05f, "sit"), ["club"] = St(.5f, .06f, "sit"), ["wchair"] = St(.46f, .02f, "sit"), ["sofa"] = St(.5f, .05f, "sit", -.55f, 0, .55f), ["bench2"] = St(.44f, .02f, "sit", -.5f, 0, .5f), ["dchair"] = St(.4f, 0, "recline"),
            ["dbench"] = St(.45f, 0, "sit", -.5f, 0, .5f), ["lbench"] = St(.45f, 0, "sit", -1, 0, 1), ["bed"] = St(.6f, 0, "lie"), ["bunk"] = St(.5f, 0, "lie"), ["divan"] = St(.45f, 0, "lie"), ["horse"] = St(1.32f, .05f, "horse"), ["camel"] = St(1.46f, 0, "camel"), ["cycle"] = St(.95f, 0, "cycle"), ["rower"] = St(.3f, 0, "row"),
        };
        static SeatType St(float h, float z, string k, params float[] o) => new SeatType { h = h, z = z, k = k, o = o.Length > 0 ? o : new[] { 0f } };
        class Seat { public float x, y, z, rot; public SeatType s; }

        public Mode mode; public Hold hold; public float drunk, flare, swim, lean, roll, sRoll, sYaw, sPitch, bodyYaw; public bool ext; public Pose pose;
        public Action<float, float> look; public Action<float> addYaw; public Action<string, float> toast; public Action lift; public Action<Action> fade; public Func<float> outdoors; public bool touch;
        readonly ShipData D; readonly ShipView view; readonly ShipPhysics phys; readonly World world; readonly Sound snd; readonly Body S;
        readonly List<DynDef> doors = new List<DynDef>(), boats = new List<DynDef>(), davits = new List<DynDef>(), levers = new List<DynDef>(); readonly DynDef car, wh; readonly List<Seat> seats = new List<Seat>();
        readonly Dictionary<int, DynBatch> B = new Dictionary<int, DynBatch>(); readonly DynBatch open, rope, block; readonly float[] probe = new float[4];
        float t, wheel, rudder, coal, carV, carSt, orderT, winchT, creakT; bool wet; DynDef boat; Seat seat; Vector2 seatP; float seatE; Vector3 back;
        const float Q = Mathf.PI / 2; static float Damp(float a, float b, float k, float dt) => a + (b - a) * (1 - Mathf.Exp(-k * dt)); static float Hyp(float a, float b) => Mathf.Sqrt(a * a + b * b);

        public Interact(ShipData d, ShipView v, ShipPhysics p, World w, Sound s, Body body)
        {
            D = d; view = v; phys = p; world = w; snd = s; S = body;
            foreach (var q in d.dyn)
            {
                if (!B.ContainsKey(q.proto)) B[q.proto] = new DynBatch(v, q.proto);
                switch (q.kind) { case "door": if (doors.Count * 7919L % 100 < 9) q.open = q.to = 1; doors.Add(q); break; case "boat": boats.Add(q); break; case "davit": davits.Add(q); break; case "lever": levers.Add(q); break; case "car": car = q; break; case "wheel": wh = q; break; }
            }
            open = new DynBatch(v, "boatO"); rope = new DynBatch(v, "rope"); block = new DynBatch(v, "block");
            foreach (var q in d.inst) if (Types.TryGetValue(d.protoNames[q.proto], out var ty)) { var f = d.Floats(q.o, q.n * 9); for (int i = 0; i < q.n; i++) { float x = f[i * 9]; seats.Add(new Seat { x = x, y = f[i * 9 + 1] - p.Sheer(x), z = f[i * 9 + 2], rot = f[i * 9 + 3], s = ty }); } }
        }

        // ── 고를 수 있는 동작
        public void Scan(float yaw, out Choice best, out Choice second)
        {
            int d = phys.DeckAt(S.y); float fx = Mathf.Cos(yaw), fz = Mathf.Sin(yaw), bs = 1e9f; best = second = null; ActDef pick = null;
            foreach (var a in D.acts)
            {
                if (a.d != d || a.type == "drink" && hold != null || a.type == "car") continue; float dx = a.x - S.x, dz = a.z - S.z, l = Hyp(dx, dz); if (l > a.r) continue;
                float f = l > .35f ? (dx * fx + dz * fz) / l : 1, s = l - f * .9f + (a.type == "drink" ? .5f : 0); if (f > -.2f && s < bs) { bs = s; pick = a; }
            }
            if (pick != null) { var a = pick; best = new Choice(a.label, () => Act(a)); }
            if (d > 0 && d < 6 && S.x > 34.6f && S.x < 38.6f && Mathf.Abs(S.z) < 2.7f && (best == null || bs > .6f)) best = new Choice("승강기 타기", lift);
            var D1 = Door(1.5f, fx, fz); if (D1 != null && (bs > .2f || best == null)) best = new Choice(D1.to > 0 ? "문 닫기" : "문 열기", () => { D1.to = D1.to > 0 ? 0 : 1; snd.Play(D1.to > 0 ? "open" : "shut"); });
            if (d == 8 && best == null && Hyp(car.x - S.x, car.z - S.z) < 2.6f) best = new Choice("르노 자동차 운전하기", () => Enter(Mode.Car, null));
            if (hold != null && best == null) best = new Choice("한 모금 마시기", Sip);
            if (hold != null) { second = new Choice("잔 내려놓기", () => { if (hold != null) hold.leaving = true; snd.Play("clink"); }); return; }
            float m = 1.25f;
            foreach (var s in seats)
            {
                if (Mathf.Abs(s.y - S.y) > .6f || Mathf.Abs(s.x - S.x) > 1.8f || Mathf.Abs(s.z - S.z) > 1.8f) continue; float c = Mathf.Cos(s.rot), q = Mathf.Sin(s.rot);
                foreach (float o in s.s.o) { float x = s.x + c * o, z = s.z - q * o, l = Hyp(x - S.x, z - S.z), f = ((x - S.x) * fx + (z - S.z) * fz) / Mathf.Max(l, .001f); if (l < m && (f > 0 || l < .4f)) { m = l; var s1 = s; second = new Choice(s.s.k == "lie" ? "눕기" : s.s.k == "sit" || s.s.k == "recline" ? "앉기" : "운동 기구 타기", () => Sit(s1, x, z)); } }
            }
        }
        /// <summary>앉은 자리에서 손 닿는 술상</summary>
        public Choice Table() { int d = phys.DeckAt(S.y); ActDef b = null; float m = 1.9f; foreach (var a in D.acts) if (a.d == d && a.type == "drink") { float l = Hyp(a.x - seatP.x, a.z - seatP.y); if (l < m) { m = l; b = a; } } return b == null ? null : new Choice(b.label, () => Act(b)); }
        DynDef Door(float r, float fx, float fz)
        {
            DynDef b = null; float m = r;
            foreach (var d in doors) { if (Mathf.Abs(d.x + .42f - S.x) > r || Mathf.Abs(d.y - S.y) > 1) continue; float dx = d.x + .42f - S.x, dz = d.z - S.z, l = Hyp(dx, dz), f = l > .05f ? (dx * fx + dz * fz) / l : 0, q = l - f * .9f; if ((l < .45f && f > -.3f || f > .35f) && q < m) { m = q; b = d; } }
            return b;
        }
        public void Act(ActDef a)
        {
            switch (a.type)
            {
                case "helm": Enter(Mode.Helm, null); break; case "car": Enter(Mode.Car, null); break; case "boat": Enter(Mode.Boat, D.dyn[a.num]); break;
                case "drink": hold = new Hold { type = a.extra }; snd.Play("clink"); break; case "coal": if (coal <= 0) { coal = 1.9f; snd.Play("scoop"); } break; case "tele": SetOrder((world.order + 1) % 6); break; default: snd.Play(a.type); break;
            }
        }
        public void Sip() { if (hold != null && hold.sip < 0 && hold.lvl > 0) hold.sip = 0; }
        public void SetOrder(int o) { world.order = Mathf.Clamp(o, 0, 5); snd.Play("tele"); toast("기관 명령: " + Orders[world.order].n, 2.2f); }
        public void Enter(Mode k, DynDef b)
        {
            back = new Vector3(S.x, S.y, S.z); mode = k; boat = b; ext = false; S.vx = S.vz = 0; if (k != Mode.Boat) hold = null;
            if (k == Mode.Helm) look(0, -.1f); if (k == Mode.Car) look(CarYaw, -.08f); if (k == Mode.Boat) { b.busy = true; look(b.ex * Q * .9f, -.1f); snd.Play("winch"); }
        }
        void Sit(Seat s, float x, float z) { back = new Vector3(S.x, S.y, S.z); mode = Mode.Seat; seat = s; seatP = new Vector2(x, z); seatE = 0; S.vx = S.vz = 0; string k = s.s.k; look(k == "lie" ? -s.rot : Q - s.rot, k == "lie" ? .55f : k == "recline" ? .12f : 0); snd.Play("cloth"); }
        void Back() { S.x = back.x; S.y = back.y; S.z = back.z; }
        public void Leave()
        {
            var m = mode; mode = Mode.None; snd.Motor(false, 0);
            if (m == Mode.Car) { float y = CarYaw, x = car.x + Mathf.Sin(y) * 1.5f, z = car.z - Mathf.Cos(y) * 1.5f; Cars(); phys.Push(ref x, back.y, ref z); S.x = x; S.z = z; S.y = back.y; carV = 0; }
            else if (m == Mode.Boat) { var b = boat; fade(() => { b.busy = false; b.dn = b.o = 0; Back(); }); } else Back();
        }
        /// <summary>다른 곳으로 순간 이동할 때</summary>
        public void Reset() { if (mode == Mode.Boat) { boat.busy = false; boat.dn = boat.o = 0; } mode = Mode.None; snd.Motor(false, 0); }
        float CarYaw => Q - car.rot;
        void Cars() { float s = Mathf.Sin(car.rot), q = Mathf.Cos(car.rot); phys.DC.Clear(); foreach (float o in new[] { -1f, .35f, 1.7f }) phys.DC.Add(new[] { car.x + s * o, car.z + q * o, .85f, car.y, car.y + 1.9f }); }
        public string LeaveLabel => mode == Mode.Helm ? "타륜 놓기" : mode == Mode.Car ? "차에서 내리기" : mode == Mode.Boat ? "갑판으로 돌아가기" : seat.s.k == "lie" ? "일어나기" : "일어서기";
        public void Outside() { ext = !ext; if (ext) look(.5f, -.17f); else look(0, -.1f); }
        public bool Panel(out string a, out string b)
        {
            a = b = null;
            if (mode == Mode.Helm)
            {
                int deg = ((Mathf.RoundToInt((world.heading + 4.64f) * Mathf.Rad2Deg) % 360) + 360) % 360; a = $"침로 {deg:000}° · {world.speed * 22.5f:0.0}노트 · 타각 " + (Mathf.Abs(rudder) < .02f ? "중앙" : (rudder > 0 ? "우현 " : "좌현 ") + Mathf.RoundToInt(Mathf.Abs(rudder) * 35) + "°");
                b = "기관: " + Orders[world.order].n + (touch ? " · 원: 좌우 타륜, 위아래 속도" : " · A/D 타륜, W/S 속도");
            }
            else if (mode == Mode.Boat) { a = boat.dn >= 1 ? "수면에 닿았습니다" : boat.o < 1 ? "구명정을 뱃전 밖으로 내는 중" : $"수면까지 {Mathf.Max(0, (boat.y + .6f) * (1 - boat.dn)):0.0}m"; b = touch ? "원: 아래로 내리기, 위로 올리기" : "S 내리기 · W 올리기"; }
            else if (mode == Mode.Car) { a = $"{Mathf.Abs(carV * 3.6f):0} km/h"; b = touch ? "원으로 운전합니다" : "W 전진 · S 후진 · A/D 핸들"; }
            return a != null;
        }

        /// <summary>걷기 대신 쓸 눈 위치가 있으면 true (배 좌표, 갑판 휨 제외)</summary>
        public bool Tick(float dt, float f, float r, bool run, bool joy, float yaw, float pitch, out Vector3 eye)
        {
            t += dt; eye = default; bool has = false; pose = null; bodyYaw = yaw; var w = world;
            // 배: 기관 명령을 서서히 따라감
            bool helm = mode == Mode.Helm; w.speed += (Orders[w.order].v - w.speed) * (1 - Mathf.Exp(-dt * .22f));
            if (helm) { if (joy) { orderT -= dt; if (Mathf.Abs(f) > .8f && Mathf.Abs(r) < .5f && orderT <= 0) { SetOrder(w.order + (f > 0 ? 1 : -1)); orderT = .8f; } } wheel = Mathf.Clamp(wheel + r * dt * 2.6f, -6.3f, 6.3f); }
            if (!helm || r == 0) wheel = Damp(wheel, 0, helm ? .25f : .8f, dt); rudder = Damp(rudder, wheel / 6.3f, 1.2f, dt);
            if (w.Sail(dt, rudder, helm)) { w.shake = 1; w.order = 2; w.speed *= .15f; snd.Play("crash"); toast("빙산과 충돌했습니다! 기관을 멈춥니다. 1912년 4월 14일 밤 11시 40분, 타이타닉은 오른쪽 옆구리를 약 90m에 걸쳐 긁혔습니다.", 9); }
            w.shake = Mathf.Max(0, w.shake - dt * .35f);
            if (helm)
            {
                has = true; if (ext) { float cp = Mathf.Cos(pitch); eye = new Vector3(8 - Mathf.Cos(yaw) * cp * 215, Mathf.Max(4, 16 - Mathf.Sin(pitch) * 215), -Mathf.Sin(yaw) * cp * 215); }
                else { eye = new Vector3(wh.x - .84f, back.y + 1.68f, 0); bodyYaw = 0; pose = new Pose { kind = 1, c = new Vector3(0, wh.y - back.y - 1.68f, -.84f), R = .47f, at = .8f, a = wheel, spin = .55f }; }
            }
            // 문
            phys.DB.Clear();
            foreach (var d in doors)
            {
                if (d.open != d.to) { bool near = Mathf.Abs(S.x - d.x - .42f) < .7f && Mathf.Abs(S.z - d.z) < .5f && Mathf.Abs(S.y - d.y) < 1; if (!(near && d.to == 0 && d.open < .7f)) d.open = Mathf.Clamp01(d.open + (d.to > 0 ? 1 : -1) * dt * 1.9f); }
                if (d.open < .55f && Mathf.Abs(d.x - S.x) < 3 && Mathf.Abs(d.z - S.z) < 2 && Mathf.Abs(d.y - S.y) < 1) phys.DB.Add(new[] { d.x, d.y, d.z - .05f, d.x + .84f, d.y + 2.04f, d.z + .05f });
            }
            // 자동차
            if (mode == Mode.Car)
            {
                carV = Damp(carV, f * (f < 0 ? 2 : run && !joy ? 6 : 4), f != 0 ? 1.1f : 2.2f, dt); carSt = Damp(carSt, r, 5, dt); float dr = carSt * carV * dt * .34f; car.rot -= dr; addYaw(dr); float s = Mathf.Sin(car.rot), q = Mathf.Cos(car.rot); car.x += s * carV * dt; car.z += q * carV * dt;
                float hf = Mathf.Max(0, phys.Half(car.x, car.y + .5f) - 1.5f); car.z = Mathf.Clamp(car.z, -hf, hf);
                foreach (float o in new[] { 1.7f, -1f, .35f }) { float ax = car.x + s * o, az = car.z + q * o, px = ax, pz = az; if (phys.Circle(ref px, ref pz, car.y + .25f, car.y + 1.6f, .85f)) { car.x += px - ax; car.z += pz - az; if (Mathf.Abs(carV) > 1.2f) snd.Play("bump"); carV *= .4f; } }
                snd.Motor(true, Mathf.Abs(carV) / 6); has = true; eye = new Vector3(car.x + s * -.35f + q * .3f, car.y + 1.7f + Mathf.Sin(t * 31) * .002f * (1 + Mathf.Abs(carV)), car.z + q * -.35f - s * .3f); S.x = car.x; S.z = car.z; bodyYaw = CarYaw; pose = new Pose { kind = 1, c = new Vector3(0, -.45f, -1.02f), R = .185f, at = 1.25f, a = carSt * .5f };
            }
            else Cars();
            // 구명정
            if (mode == Mode.Boat)
            {
                var b = boat; int dir = f < -.3f ? 1 : f > .3f ? -1 : 0;
                if (b.o < 1 && b.dn <= 0 && dir >= 0) b.o = Mathf.Min(1, b.o + dt / 2.6f);
                else if (dir != 0)
                {
                    float o = b.dn; b.dn = Mathf.Clamp01(b.dn + dir * dt * 1.7f / (b.y + .6f));
                    if (b.dn != o) { if ((winchT -= dt) < 0) { snd.Play("winch"); winchT = 1.1f; } if (b.dn == 1) { snd.Play("splash"); toast("물에 떠 있습니다. 위를 올려다보면 11층 높이의 선체가 보입니다.", 6); } }
                    else if (b.dn == 0 && dir < 0) b.o = Mathf.Max(0, b.o - dt / 2.6f);
                }
                var p = BoatPos(b); has = true; eye = new Vector3(p.x - 1.75f, p.y + 1.5f, p.z);
            }
            // 앉기·눕기·운동
            roll = 0;
            if (mode == Mode.Seat)
            {
                var s = seat; string k = s.s.k; float cR = Mathf.Cos(s.rot), sR = Mathf.Sin(s.rot); Vector2 L(float x, float z) => new Vector2(seatP.x + cR * x + sR * z, seatP.y - sR * x + cR * z);
                seatE = Mathf.Min(1, seatE + dt * 2.2f); float e = seatE * seatE * (3 - 2 * seatE), y = s.y + s.s.h + .76f; Vector2 p = L(0, s.s.z);
                if (k == "lie") { p = L(-.62f, 0); y = s.y + s.s.h + .2f; } else if (k == "recline") { p = L(0, -.25f); y = s.y + 1.05f; }
                if (k == "camel" || k == "horse") { float a = t * (k == "camel" ? 3.2f : 5); y += Mathf.Sin(a) * .09f; p = L(0, s.s.z + Mathf.Cos(a) * .08f); roll = Mathf.Sin(a * .5f) * .03f; if ((creakT -= dt) < 0) { creakT = k == "camel" ? .98f : .63f; snd.Play("creak"); } }
                if (k == "row") { float a = Mathf.Sin(t * 1.6f); p = L(0, -.1f + a * .25f); pose = new Pose { kind = 2, c = new Vector3(0, -.42f, -.5f - a * .12f), w = .2f }; }
                if (k == "camel" || k == "horse" || k == "cycle") pose = new Pose { kind = 2, c = new Vector3(0, k == "cycle" ? -.5f : -.52f, -.42f), w = .2f };
                has = true; eye = new Vector3(back.x + (p.x - back.x) * e, back.y + 1.64f + (y - back.y - 1.64f) * e, back.z + (p.y - back.z) * e); bodyYaw = Q - s.rot; if (e < 1) pose = null;
            }
            // 잔
            if (hold != null)
            {
                var h = hold; h.fade = Mathf.Clamp01(h.fade + (h.leaving ? -dt : dt) * 2.4f);
                if (h.sip >= 0)
                {
                    h.sip += dt; h.up = h.sip < .6f ? h.sip / .6f : h.sip < 1.5f ? 1 : 1 - (h.sip - 1.5f) / .6f; if (h.sip > .75f && !h.gulped) { h.gulped = true; h.l0 = h.lvl; snd.Play("gulp"); }
                    if (h.gulped) h.lvl = Mathf.Max(h.l0 - .25f * Mathf.Clamp01((h.sip - .75f) / .7f), 0);
                    if (h.sip >= 2.1f) { var dr = Drink.All[h.type]; h.sip = -1; h.up = 0; h.gulped = false; drunk = Mathf.Min(1.6f, drunk + dr.a); if (h.lvl < .02f) { h.lvl = 0; h.leaving = true; snd.Play("clink"); toast(dr.name + " 한 잔을 다 마셨습니다.", 2.2f); } }
                }
                if (h.leaving && h.fade <= 0) hold = null; if (pose == null) pose = new Pose { kind = 4, hold = h };
            }
            drunk = Mathf.Max(0, drunk - dt / 55);
            // 석탄
            if (coal > 0) { float o = coal; coal -= dt; if (pose == null || pose.kind == 4) pose = new Pose { kind = 3, t = Mathf.Clamp01(1 - coal / 1.9f) }; if (o > 1.9f * .38f && coal <= 1.9f * .38f) { flare = 1; snd.Play("fire"); } }
            flare = Mathf.Max(0, flare - dt * .55f);
            // 난간 너머 내려다보기
            float want = 0; if (mode == Mode.None && outdoors() >= 1 && pitch < -.3f) { float s = S.z < 0 ? -1 : 1, hf = phys.Half(S.x, S.y); if (Mathf.Abs(S.z) > hf - 1.15f && Mathf.Sin(yaw) * s > .35f) want = s * Mathf.Clamp01((-pitch - .3f) * 2.2f) * (hf - Mathf.Abs(S.z) + .38f); }
            lean = Damp(lean, want, 5, dt);
            sRoll = roll + Mathf.Sin(t * .8f) * .035f * drunk + Mathf.Sin(t * 37) * .012f * w.shake; sYaw = Mathf.Sin(t * .53f) * .035f * drunk; sPitch = Mathf.Sin(t * .71f) * .025f * drunk + Mathf.Sin(t * 43) * .008f * w.shake;
            // 수영장
            swim = 0; if (mode == Mode.None && phys.DeckAt(S.y + 1.7f) == 6 && S.x > 45.4f && S.x < 54.6f && S.z > 7 && S.z < 11.4f && S.y < 1.1f) { swim = Mathf.Clamp01((1.1f - S.y) / .9f); if (!wet) { wet = true; snd.Play("splash"); } } else wet = false;
            return has;
        }
        Vector3 BoatPos(DynDef b) { float q = b.o * b.o * (3 - 2 * b.o); return new Vector3(b.x, b.y + (-.42f - b.y) * b.dn + (b.dn >= 1 ? Mathf.Sin(t * 1.1f) * .1f : 0) + Mathf.Sin(q * Mathf.PI) * .35f, b.z + b.ex * 3.1f * q + Mathf.Sin(t * .9f) * .03f * b.o); }

        /// <summary>c = 배 좌표의 카메라 위치</summary>
        public void Draw(Vector3 c, bool shadows)
        {
            foreach (var b in B.Values) b.Begin(); rope.Begin(); block.Begin(); open.Begin(); int dk = phys.DeckAt(c.y - 1.2f - phys.Sheer(c.x));
            Matrix4x4 At(float x, float y, float z, float r) => MX.T(x, y + phys.Sheer(x), z) * MX.RY(r);
            foreach (var d in doors)
            {
                float dx = d.x - c.x, dz = d.z - c.z; int a = Mathf.Abs(d.d - dk); if (a > 1 || dx * dx + dz * dz > (a > 0 ? 169 : 1100)) continue; float k = (c.z - d.z) * d.ex > 0 ? 1 : d.open; B[d.proto].Add(At(d.x, d.y, d.z, d.rot * d.open), Vector4.Lerp(d.c, d.b, k));
            }
            if (dk < 4 || c.y > 9 || Mathf.Abs(c.z) > 14)
            {
                foreach (var b in boats) { var p = BoatPos(b); var M = At(b.x, p.y, p.z, b.rot) * MX.SC(b.sx, b.sy, b.sz); (b.busy || b.o > 0 ? open : B[b.proto]).Add(M, b.b); }
                foreach (var d in davits)
                {
                    DynDef b = null; foreach (var q in boats) if (q.ex == d.ex && Mathf.Abs(q.x - d.x) < 4.2f) b = q;
                    float a = b == null ? 0 : b.o * b.o * (3 - 2 * b.o); var M = At(d.x, d.y, d.z, d.rot) * MX.T(0, 0, 1.91f * a) * MX.RX(.55f * a) * MX.SC(1, 1, .9f); B[d.proto].Add(M, d.b); if (b == null) continue;
                    Vector3 h = MX.Mul(M, new Vector3(0, 3.42f, 1.5f)), p = BoatPos(b), e = new Vector3(d.x, p.y + 1.05f * b.sy + phys.Sheer(b.x), p.z), v = e - h; var R = MX.UpTo(v) * MX.SC(.014f, v.magnitude, .014f);
                    rope.Add(MX.T(h.x - .05f, h.y, h.z) * R, d.b); rope.Add(MX.T(h.x + .05f, h.y, h.z) * R, d.b); block.Add(MX.T(e.x, e.y + .12f, e.z), d.b); block.Add(MX.T(h.x, h.y - .12f, h.z), d.b);
                }
            }
            foreach (var d in levers) B[d.proto].Add(At(d.x, d.y, d.z, d.rot) * MX.RZ((world.order - 2.5f) * -.5f), d.b);
            B[wh.proto].Add(At(wh.x, wh.y, wh.z, wh.rot) * MX.RZ(wheel), wh.b);
            Vector4 cb = car.b; if (mode == Mode.Car || Mathf.Abs(car.x - 68) > .1f) { D.Probe(phys.DeckAt(car.y), car.x, car.z, probe); cb = new Vector4(probe[0], probe[1], probe[2], probe[3]); } B[car.proto].Add(At(car.x, car.y, car.z, car.rot), cb);
            var o1 = ShipView.U(c.x, c.y, c.z); foreach (var b in B.Values) b.Draw(o1, shadows); rope.Draw(o1, shadows); block.Draw(o1, shadows); open.Draw(o1, shadows);
        }
    }
}

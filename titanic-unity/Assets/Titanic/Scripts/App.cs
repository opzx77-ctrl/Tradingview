// 진행·조작. 장면에 아무것도 없어도 Play만 누르면 스스로 시작한다.
using System.Collections;
using UnityEngine;

namespace Titanic
{
    public partial class App : MonoBehaviour
    {
        public enum Mode { Load, Title, Walk }
        public static bool Finished; public Mode mode = Mode.Load; public float progress;
        ShipData data; ShipPhysics phys; ShipView view; World world; Hands hands; Interact act; Sound snd; Camera cam; PostFx post;
        readonly Body S = new Body { x = 72.6f, y = 18.4f, z = .8f, grounded = true };
        float yaw, pitch, lyaw, lpitch, bob, stepD, eyeY = float.NaN, exp = 1, clock, whereT; int quality; float sens = 1, fov = 72; bool touch;
        bool drone; Vector3 fly; RoomDef room; string roomKey; Choice near, near2; string info = ""; float infoT;
        Vector2 joy; bool joyOn; int joyId = -1, lookId = -1;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot() { if (!FindAnyObjectByType<App>()) new GameObject("타이타닉").AddComponent<App>(); }

        IEnumerator Start()
        {
            Application.targetFrameRate = -1; touch = Application.isMobilePlatform; quality = PlayerPrefs.GetInt("q", touch ? 0 : 2); sens = PlayerPrefs.GetFloat("sens", 1); fov = PlayerPrefs.GetFloat("fov", 72);
            foreach (var c in FindObjectsByType<Camera>(FindObjectsSortMode.None)) c.gameObject.SetActive(false);
            foreach (var l in FindObjectsByType<Light>(FindObjectsSortMode.None)) l.gameObject.SetActive(false);
            cam = new GameObject("눈") { tag = "MainCamera" }.AddComponent<Camera>(); cam.transform.SetParent(transform, false); cam.gameObject.AddComponent<AudioListener>(); cam.nearClipPlane = .05f; cam.farClipPlane = 6000; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = Color.black; cam.allowHDR = true;
            RenderSettings.ambientLight = Color.black; RenderSettings.skybox = null; RenderSettings.fog = false; ApplyQuality(); yield return null;
            data = new ShipData(Resources.Load<TextAsset>("Titanic/ship_meta").text, Resources.Load<TextAsset>("Titanic/ship_bin").bytes);
            progress = .1f; yield return null;
            phys = new ShipPhysics(data); view = new ShipView(data, phys, quality > 0); progress = .15f; yield return null;
            var b = view.Build(new GameObject("배").transform); while (b.MoveNext()) { progress = .15f + b.Current * .8f; yield return null; }
            hands = new Hands(view); world = new World(new GameObject("바깥").transform, null, quality > 0); snd = new Sound(transform); act = new Interact(data, view, phys, world, snd, S) { touch = touch, look = (y, p) => { yaw = lyaw = y; pitch = lpitch = p; }, addYaw = d => { yaw += d; lyaw += d; }, toast = Toast, lift = OpenLift, outdoors = () => outdoors, fade = f => { if (jump != null) StopCoroutine(jump); jump = StartCoroutine(FadeCo(() => { f(); eyeY = float.NaN; })); } }; post = cam.gameObject.AddComponent<PostFx>(); post.bloom = quality > 1;
            mode = Mode.Title; progress = 1;
            var shots = ShotDir(); if (shots != null) StartCoroutine(ShotsCo(shots, () => { Finished = true; if (!Application.isEditor) Application.Quit(); }));
        }

        void ApplyQuality()
        {
            QualitySettings.vSyncCount = 1; QualitySettings.antiAliasing = quality == 0 ? 0 : quality == 1 ? 2 : 4; QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable; QualitySettings.shadows = quality > 0 ? ShadowQuality.All : ShadowQuality.Disable;
            QualitySettings.shadowDistance = 70; QualitySettings.shadowCascades = quality > 1 ? 2 : 1; QualitySettings.shadowResolution = quality > 1 ? ShadowResolution.VeryHigh : ShadowResolution.High; QualitySettings.pixelLightCount = 1; cam.allowMSAA = quality > 0; if (post) post.bloom = quality > 1;
        }

        public void Board() { mode = Mode.Walk; var s = data.spots[3]; Go(s.d, s.x, s.z, .3f); Lock(true); }
        void Lock(bool on) { if (touch) return; Cursor.lockState = on ? CursorLockMode.Locked : CursorLockMode.None; Cursor.visible = !on; }

        void Go(int d, float x, float z, float a)
        {
            act.Reset(); float y = data.decks[d].y; S.x = x; S.z = z; S.vx = S.vy = S.vz = 0; phys.Push(ref S.x, y + .02f, ref S.z); float g = phys.Ground(S.x, S.z, y + .3f); S.y = g > -50 ? g : y;
            eyeY = float.NaN; yaw = lyaw = a; pitch = lpitch = 0; drone = false; view.Cull(new Vector3(S.x, S.y + ShipPhysics.Eye, S.z), true);
        }
        Coroutine jump; void Jump(int d, float x, float z, float a) { if (jump != null) StopCoroutine(jump); jump = StartCoroutine(JumpCo(d, x, z, a)); }
        IEnumerator JumpCo(int d, float x, float z, float a) => FadeCo(() => Go(d, x, z, a));
        IEnumerator FadeCo(System.Action f) { for (float t = 1; t > 0; t -= Time.deltaTime * 5) { post.fade = t; yield return null; } f(); for (float t = 0; t < 1; t += Time.deltaTime * 5) { post.fade = t; yield return null; } post.fade = 1; }

        void Update()
        {
            if (mode == Mode.Load) return; float dt = Mathf.Min(.05f, Time.deltaTime); clock += dt; Vector3 c;
            if (mode == Mode.Title)
            {
                float t = clock * .035f, a = -.62f + Mathf.Sin(t) * .42f; c = new Vector3(58 + Mathf.Cos(a) * 157.5f, 20 + Mathf.Sin(t * 1.3f) * 7, -Mathf.Sin(a) * 175 - 10); cam.fieldOfView = 44; world.Sail(dt, 0, false);
                Vector3 p = ShipView.U(c.x, c.y, c.z), q = ShipView.U(22, Screen.height > Screen.width ? 6 : 14, 0); cam.transform.SetPositionAndRotation(p, Quaternion.LookRotation(q - p));
            }
            else { Look(); if (!UiOpen) Keys(); else if (Down(KeyCode.Escape) || Down(KeyCode.M) && ui == Ui.Map) Close(); c = WalkTick(dt); }
            view.Cull(c, false, quality > 0 ? 1 : .7f);
            float y = c.y - 1.2f - phys.Sheer(c.x); int dk = phys.DeckAt(y); bool outside = dk < 4 || Mathf.Abs(c.z) > 14.3f || y > 19, sh = quality > 0 && outside && world.time != 2;
            world.sun.shadows = sh ? LightShadows.Soft : LightShadows.None; world.Tick(dt, clock, ShipView.U(c.x, c.y, c.z), 1 + act.flare * .8f); view.Draw(sh); act.Draw(c, sh);
            bool over = Mathf.Abs(c.z) > phys.Half(c.x, c.y - 1.6f - phys.Sheer(c.x)) + .3f || drone && c.y > 21, inside = dk >= 1 && !over && mode == Mode.Walk;
            exp += ((inside ? .9f : world.T.exp) - exp) * Mathf.Min(1, dt * 4); post.exposure = exp;
            if (mode == Mode.Walk)
            {
                hands.visible = !drone && !act.ext; post.drunk = act.drunk;
                hands.Tick(eyeM, MX.T(c.x, c.y, c.z) * MX.RY(-act.bodyYaw - Mathf.PI / 2), cam.aspect, act.pose, S, phys.DeckAt(S.y), dt, clock, bob, new Vector2(S.vx, S.vz).magnitude / 2.6f, yaw - lyaw, pitch - lpitch, act.mode == Interact.Mode.Boat ? 1 : outdoors); lyaw = yaw; lpitch = pitch;
            }
        }

        void Look()
        {
            if (Cursor.lockState == CursorLockMode.Locked) { yaw += Input.GetAxisRaw("Mouse X") * .044f * sens; pitch = Mathf.Clamp(pitch + Input.GetAxisRaw("Mouse Y") * .044f * sens, -1.5f, 1.5f); }
            else if (!touch && !UiOpen && Input.GetMouseButtonDown(0) && !OverUi(Input.mousePosition)) Lock(true);
            if (!touch) return;
            foreach (var t in Input.touches)
            {
                if (t.phase == TouchPhase.Began && !UiOpen && !OverUi(t.position)) { if (Vector2.Distance(t.position, StickPos) < StickR * 1.3f) joyId = t.fingerId; else if (lookId < 0) lookId = t.fingerId; }
                if (t.fingerId == joyId) { joy = Vector2.ClampMagnitude((t.position - StickPos) / (StickR * .78f), 1); joyOn = true; }
                if (t.fingerId == lookId && t.phase == TouchPhase.Moved) { float k = .0052f * sens * 720f / Screen.height * (Screen.height > Screen.width ? 1.6f : 1); yaw -= t.deltaPosition.x * k; pitch = Mathf.Clamp(pitch - t.deltaPosition.y * k, -1.5f, 1.5f); }
                if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled) { if (t.fingerId == joyId) { joyId = -1; joyOn = false; joy = Vector2.zero; } if (t.fingerId == lookId) lookId = -1; }
            }
        }
        static bool Down(KeyCode k) => Input.GetKeyDown(k); static bool Held(KeyCode a, KeyCode b) => Input.GetKey(a) || Input.GetKey(b);
        void Keys()
        {
            if (Down(KeyCode.M)) OpenMap(); if (Down(KeyCode.T)) CycleTime(); if (Down(KeyCode.F)) ToggleDrone(); if (Down(KeyCode.E)) Use(); if (Down(KeyCode.R)) Use2(); if (act.mode == Interact.Mode.Helm) { if (Down(KeyCode.W) || Down(KeyCode.UpArrow)) act.SetOrder(world.order + 1); if (Down(KeyCode.S) || Down(KeyCode.DownArrow)) act.SetOrder(world.order - 1); } if (Down(KeyCode.H)) snd.Play("horn");
        }
        void CycleTime() { world.Set((world.time + 1) % 3); Toast(world.T.name, 2.2f); }
        void ToggleDrone() { if (act.mode != Interact.Mode.None) return; if (drone) { drone = false; eyeY = float.NaN; } else { var p = cam.transform.position; fly = new Vector3(p.x, p.y + (S.y > 9 ? 14 : 0), -p.z + (S.y > 9 ? 18 * (S.z < 0 ? -1 : 1) : 0)); drone = true; } }
        void Use() { if (near == null || drone) return; if (act.hold == null && act.mode == Interact.Mode.None) hands.Use(); near.run(); Options(); }
        void Use2() { if (near2 == null || drone) return; near2.run(); Options(); }
        void Options()
        {
            var up = act.mode == Interact.Mode.None ? null : new Choice(act.LeaveLabel, () => { act.Leave(); eyeY = float.NaN; }); if (up == null) { act.Scan(yaw, out near, out near2); return; }
            if (act.mode == Interact.Mode.Seat && act.hold != null) { near = new Choice("한 모금 마시기", act.Sip); near2 = up; } else { near = up; near2 = act.mode == Interact.Mode.Seat ? act.Table() : act.mode == Interact.Mode.Helm ? new Choice(act.ext ? "조타실에서 보기" : "배 밖에서 보며 조종하기", act.Outside) : null; }
        }
        void Toast(string t, float sec) { info = t; infoT = sec; infoLong = sec > 5; } bool infoLong;

        Vector3 WalkTick(float dt)
        {
            float f = 0, r = 0; bool run = false;
            if (!UiOpen) { f = (Held(KeyCode.W, KeyCode.UpArrow) ? 1 : 0) - (Held(KeyCode.S, KeyCode.DownArrow) ? 1 : 0); r = (Held(KeyCode.D, KeyCode.RightArrow) ? 1 : 0) - (Held(KeyCode.A, KeyCode.LeftArrow) ? 1 : 0); run = Held(KeyCode.LeftShift, KeyCode.RightShift); if (joyOn) { f = joy.y; r = joy.x; run = joy.magnitude > .97f; } }
            if (fakeF != 0 || fakeR != 0) { f = fakeF; r = fakeR; } float l = Mathf.Sqrt(f * f + r * r); if (l > 1) { f /= l; r /= l; } float c = Mathf.Cos(yaw), s = Mathf.Sin(yaw), cp = Mathf.Cos(pitch); bool held = act.Tick(dt, drone ? 0 : f, drone ? 0 : r, run, joyOn, yaw, pitch, out var eye);
            if (drone)
            {
                float v = (run ? 60 : 20) * dt; fly.x += (f * c * cp - r * s) * v; fly.z += (f * s * cp + r * c) * v; fly.y = Mathf.Max(1.2f, fly.y + (f * Mathf.Sin(pitch) + (Input.GetKey(KeyCode.Space) ? 1 : 0) - (Input.GetKey(KeyCode.C) ? 1 : 0)) * v); eye = fly;
            }
            else if (held) { S.vx = S.vz = 0; eyeY = float.NaN; bob += dt * .2f; eye.y += phys.Sheer(eye.x); }
            else
            {
                float v = (run ? 6.2f : 2.6f) * (1 - act.swim * .55f), k = 1 - Mathf.Exp(-dt * 11); S.vx += ((f * c - r * s) * v - S.vx) * k; S.vz += ((f * s + r * c) * v - S.vz) * k; if (!UiOpen && Input.GetKey(KeyCode.Space) && S.grounded) { S.vy = 4.2f; S.grounded = false; }
                float ox = S.x, oz = S.z; phys.Move(S, S.vx * dt, S.vz * dt, dt); if (S.y < -14) Go(8, 61, 2.65f, Mathf.PI); float m = Mathf.Sqrt((S.x - ox) * (S.x - ox) + (S.z - oz) * (S.z - oz)); bob += m * (run ? 1.5f : 2.1f); stepD += m;
                if (stepD > (run ? 1.5f : .78f) && S.grounded) { stepD = 0; int d = phys.DeckAt(S.y); snd.Step(d == 8 || d < 1); }
                eyeY = float.IsNaN(eyeY) ? S.y : eyeY + (S.y - eyeY) * (1 - Mathf.Exp(-dt * 16)); float ey = eyeY + ShipPhysics.Eye; if (act.swim > 0) ey = Mathf.Max(ey, 1.3f + Mathf.Sin(clock * 1.7f) * .02f); eye = new Vector3(S.x, ey + phys.Sheer(S.x) + Mathf.Sin(bob * 2) * .018f, S.z + act.lean);
            }
            cam.fieldOfView = cam.aspect < 1 ? Mathf.Min(96, fov * 1.2f) : fov; float sw = drone ? 0 : 1; eyeM = MX.T(eye.x, eye.y, eye.z) * MX.RY(-yaw - Mathf.PI / 2 + act.sYaw * sw) * MX.RX(pitch + act.sPitch * sw) * MX.RZ(act.sRoll * sw);
            cam.transform.SetPositionAndRotation(ShipView.U(eye.x, eye.y, eye.z), Quaternion.LookRotation(ShipView.U(-eyeM.m02, -eyeM.m12, -eyeM.m22), ShipView.U(eyeM.m01, eyeM.m11, eyeM.m21)));
            if ((whereT -= dt) < 0) { whereT = .2f; Where(); } snd.Mix(dt, drone || act.mode == Interact.Mode.Boat || act.ext ? 1 : outdoors, phys.DeckAt(S.y), phys.DeckAt(S.y) == 8, world.speed); if (infoT > 0) infoT -= dt; return eye;
        }

        float fakeF, fakeR, outdoors = 1; Matrix4x4 eyeM = Matrix4x4.identity;
        void Where()
        {
            int d = phys.DeckAt(S.y + (act.swim > 0 ? 1.6f : 0)); RoomDef b = null; float ba = 1e9f; foreach (var r in data.rooms) if (r.d == d && S.x >= r.x0 && S.x <= r.x1 && S.z >= r.z0 && S.z <= r.z1) { float a = (r.x1 - r.x0) * (r.z1 - r.z0); if (a < ba) { ba = a; b = r; } }
            string k = d + (b == null ? "" : b.name + b.x0); if (k != roomKey) { roomKey = k; room = b; if (b != null && b.info >= 0) Toast(data.infos[b.info], 11); else infoT = 0; }
            Options();
            float y = S.y + 2.2f; outdoors = 1; var F = phys.F; for (int i = 0; i < F.Length; i += 5) if (F[i + 4] > y && F[i + 4] < y + 3.2f && S.x > F[i] && S.x < F[i + 1] && S.z > F[i + 2] && S.z < F[i + 3]) { outdoors = 0; break; }
            if (outdoors < 1 && d == 1 && Mathf.Abs(S.z) > 9.4f) outdoors = .7f;
        }
    }
}

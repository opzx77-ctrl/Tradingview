// ship.json / ship.bytes 읽기. 좌표는 원본(오른손: +x 선수, +y 위, +z 우현) 그대로 두고, 화면에 그릴 때만 z를 뒤집는다.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Titanic
{
    /// <summary>작은 JSON 해석기. object=Dictionary, array=List, 숫자=double.</summary>
    public static class Json
    {
        public static object Parse(string s) { int i = 0; return Val(s, ref i); }
        static void Ws(string s, ref int i) { while (i < s.Length && s[i] <= ' ') i++; }
        static object Val(string s, ref int i)
        {
            Ws(s, ref i);
            char c = s[i];
            if (c == '{')
            {
                var d = new Dictionary<string, object>(); i++; Ws(s, ref i);
                if (s[i] == '}') { i++; return d; }
                while (true)
                {
                    Ws(s, ref i); string k = Str(s, ref i); Ws(s, ref i); i++;
                    d[k] = Val(s, ref i); Ws(s, ref i);
                    if (s[i++] == '}') return d;
                }
            }
            if (c == '[')
            {
                var l = new List<object>(); i++; Ws(s, ref i);
                if (s[i] == ']') { i++; return l; }
                while (true) { l.Add(Val(s, ref i)); Ws(s, ref i); if (s[i++] == ']') return l; }
            }
            if (c == '"') return Str(s, ref i);
            if (c == 't') { i += 4; return true; }
            if (c == 'f') { i += 5; return false; }
            if (c == 'n') { i += 4; return null; }
            int a = i;
            while (i < s.Length && (char.IsDigit(s[i]) || s[i] == '-' || s[i] == '+' || s[i] == '.' || s[i] == 'e' || s[i] == 'E')) i++;
            return double.Parse(s.Substring(a, i - a), NumberStyles.Float, CultureInfo.InvariantCulture);
        }
        static string Str(string s, ref int i)
        {
            var b = new StringBuilder(); i++;
            while (s[i] != '"')
            {
                if (s[i] != '\\') { b.Append(s[i++]); continue; }
                char c = s[++i]; i++;
                if (c == 'u') { b.Append((char)int.Parse(s.Substring(i, 4), NumberStyles.HexNumber)); i += 4; }
                else b.Append(c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c);
            }
            i++; return b.ToString();
        }
    }

    public class MatDef { public string name, tex, nrm; public float rough, metal, gain = 1; public bool alpha, dbl, port, tint; public int glow, glass; }
    public class MeshDef { public int mat, deck, v, c, i, n; public bool u32; public float[] b; }
    public class InstDef { public int proto, deck, o, n; }
    public class DeckDef { public string n, e; public float y, h; }
    public class RoomDef { public int d, info; public float x0, x1, z0, z1; public string name, key; }
    public class ActDef { public int d; public float x, z, r; public string label, type, extra; public int num; }
    /// <summary>움직이는 물체. b: 방 쪽(기본) 밝기, c: 복도 쪽 밝기. open/to 문, o/dn 구명정이 밖으로 나온 정도·내려간 정도</summary>
    public class DynDef { public string kind; public int proto, d, ex; public float x, y, z, rot, sx, sy, sz, open, to, o, dn; public bool busy; public UnityEngine.Vector4 b, c; }
    public class SpotDef { public int d; public string name; public float x, z, yaw; }

    public class ShipData
    {
        public byte[] bin;
        public MatDef[] mats; public DeckDef[] decks; public MeshDef[] meshes; public InstDef[] inst;
        public string[] protoNames; public MeshDef[][] protos;
        public RoomDef[] rooms; public string[] infos; public ActDef[] acts; public DynDef[] dyn; public SpotDef[] spots;
        public float[] walls, floors, ramps, sheer; public float[][] edge; public float edgeX0, edgeStep;
        public int probeO, probeNx, probeNz; public float probeX0, probeZ0, probeStep;

        static float F(object o) => (float)(double)o;
        static int I(object o) => (int)(double)o;
        static Dictionary<string, object> D(object o) => (Dictionary<string, object>)o;
        static List<object> L(object o) => (List<object>)o;
        static int Opt(Dictionary<string, object> d, string k) => d.TryGetValue(k, out var v) && v != null ? (v is bool b ? (b ? 1 : 0) : I(v)) : 0;

        static UnityEngine.Vector4 V4(object o) { var a = L(o); return new UnityEngine.Vector4(F(a[0]), F(a[1]), F(a[2]), F(a[3])) / 255f; }

        public float[] Floats(int off, int n) { var a = new float[n]; Buffer.BlockCopy(bin, off, a, 0, n * 4); return a; }
        float[] Table(object o, int k) { var d = D(o); return Floats(I(d["o"]), I(d["n"]) * k); }

        static MeshDef Mesh(object o)
        {
            var d = D(o); var b = L(d["b"]); var m = new MeshDef { mat = I(d["m"]), deck = Opt(d, "d"), v = I(d["v"]), c = I(d["c"]), i = I(d["i"]), n = I(d["n"]), u32 = Opt(d, "l") == 1, b = new float[6] };
            for (int i = 0; i < 6; i++) m.b[i] = F(b[i]);
            return m;
        }

        public ShipData(string json, byte[] bytes)
        {
            bin = bytes; var r = D(Json.Parse(json));
            var ml = new List<MatDef>();
            foreach (var kv in D(r["mats"]))
            {
                var d = D(kv.Value); var m = new MatDef { name = kv.Key, rough = F(d["rough"]), metal = F(d["metal"]), alpha = Opt(d, "alpha") > 0, dbl = Opt(d, "dbl") > 0, port = Opt(d, "port") > 0, tint = Opt(d, "it") > 0, glow = Opt(d, "glow"), glass = Opt(d, "glass") };
                if (d.TryGetValue("tex", out var t) && t is string ts) m.tex = ts;
                if (Opt(d, "nrm") > 0) m.nrm = (m.tex ?? m.name) + "_n";
                if (d.TryGetValue("gain", out var g)) m.gain = F(g);
                ml.Add(m);
            }
            mats = ml.ToArray();
            decks = L(r["decks"]).ConvertAll(o => { var d = D(o); return new DeckDef { n = (string)d["n"], e = (string)d["e"], y = F(d["y"]), h = F(d["h"]) }; }).ToArray();
            meshes = L(r["meshes"]).ConvertAll(Mesh).ToArray();
            inst = L(r["inst"]).ConvertAll(o => { var d = D(o); return new InstDef { proto = I(d["p"]), deck = I(d["d"]), o = I(d["o"]), n = I(d["n"]) }; }).ToArray();
            protoNames = L(r["protoNames"]).ConvertAll(o => (string)o).ToArray();
            var pd = D(r["protos"]); protos = new MeshDef[protoNames.Length][];
            for (int i = 0; i < protos.Length; i++) protos[i] = L(pd[protoNames[i]]).ConvertAll(Mesh).ToArray();
            walls = Table(r["walls"], 6); floors = Table(r["floors"], 5); ramps = Table(r["ramps"], 6);
            var e = D(r["edge"]); int en = I(e["n"]); edgeX0 = F(e["x0"]); edgeStep = F(e["step"]); edge = L(e["o"]).ConvertAll(o => Floats(I(o), en)).ToArray(); sheer = Floats(I(r["sheer"]), en);
            rooms = L(r["rooms"]).ConvertAll(o => { var a = L(o); return new RoomDef { d = I(a[0]), x0 = F(a[1]), x1 = F(a[2]), z0 = F(a[3]), z1 = F(a[4]), name = (string)a[5], info = I(a[6]), key = (string)a[7] }; }).ToArray();
            infos = L(r["infos"]).ConvertAll(o => (string)o).ToArray();
            acts = L(r["acts"]).ConvertAll(o => { var a = L(o); return new ActDef { d = I(a[0]), x = F(a[1]), z = F(a[2]), r = F(a[3]), label = (string)a[4], type = (string)a[5], extra = a.Count > 6 ? a[6] as string : null, num = a.Count > 6 && a[6] is double q ? (int)q : 0 }; }).ToArray();
            dyn = L(r["dyn"]).ConvertAll(o => { var a = L(o); var q = new DynDef { kind = (string)a[0], proto = I(a[1]), d = I(a[2]), x = F(a[3]), y = F(a[4]), z = F(a[5]), rot = F(a[6]), sx = F(a[7]), sy = F(a[8]), sz = F(a[9]), b = V4(a[10]), ex = I(a[11]) }; q.c = a.Count > 12 ? V4(a[12]) : q.b; return q; }).ToArray();
            spots = L(r["spots"]).ConvertAll(o => { var a = L(o); return new SpotDef { d = I(a[0]), name = (string)a[1], x = F(a[2]), z = F(a[3]), yaw = F(a[4]) }; }).ToArray();
            var p = D(r["probe"]); probeO = I(p["o"]); probeNx = I(p["nx"]); probeNz = I(p["nz"]); probeX0 = F(p["x0"]); probeZ0 = F(p["z0"]); probeStep = F(p["step"]);
        }

        /// <summary>그 자리의 조명(부호화된 0~1 값). 손에 쓰인다.</summary>
        public void Probe(int deck, float x, float z, float[] o)
        {
            float u = Math.Max(0, Math.Min(probeNx - 1.001f, (x - probeX0) / probeStep)), v = Math.Max(0, Math.Min(probeNz - 1.001f, (z - probeZ0) / probeStep));
            int i = (int)u, j = (int)v; float f = u - i, g = v - j;
            int q = probeO + ((deck * probeNz + j) * probeNx + i) * 4, w = probeNx * 4;
            for (int c = 0; c < 4; c++) o[c] = ((bin[q + c] * (1 - f) + bin[q + 4 + c] * f) * (1 - g) + (bin[q + w + c] * (1 - f) + bin[q + w + 4 + c] * f) * g) / 255f;
        }
    }
}

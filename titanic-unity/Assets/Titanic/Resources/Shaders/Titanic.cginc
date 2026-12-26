// 배 공통 조명: 미리 구운 전등·하늘·차폐 값(정점/인스턴스) + 해 직사광 + 실내 반사 환경
#ifndef TITANIC_INCLUDED
#define TITANIC_INCLUDED
#include "UnityCG.cginc"
#include "AutoLight.cginc"
#define TPI 3.14159265

float3 _TLamp, _TFire, _TSky, _TGnd, _TWin, _TSunDir, _TSunCol;
float _TMin, _TNight, _TT;
UNITY_DECLARE_TEXCUBE(_TitanicEnv);
sampler2D _MainTex, _BumpMap;
float4 _BaseCol;
float _Rough, _Metal, _HasNrm, _Glow, _Port, _UseTint, _Opacity, _SunK;

UNITY_INSTANCING_BUFFER_START(TProps)
    UNITY_DEFINE_INSTANCED_PROP(float4, _IBake)
    UNITY_DEFINE_INSTANCED_PROP(float4, _ITint)
UNITY_INSTANCING_BUFFER_END(TProps)

struct tin
{
    float4 vertex : POSITION;
    float3 normal : NORMAL;
    float4 color : COLOR;
    float2 uv : TEXCOORD0;
    float4 bake : TEXCOORD1;
    UNITY_VERTEX_INPUT_INSTANCE_ID
};
struct tv
{
    float4 pos : SV_POSITION;
    float2 uv : TEXCOORD0;
    float3 wp : TEXCOORD1;
    float3 wn : TEXCOORD2;
    float4 bk : TEXCOORD3;
    float3 col : TEXCOORD4;
    float3 ti : TEXCOORD5;
    UNITY_SHADOW_COORDS(6)
};

float4 TDecode(float4 b) { return float4(b.r * b.r * 4, b.g * b.g, b.b, b.a * b.a * 4); }

tv tvert(tin v)
{
    tv o;
    UNITY_INITIALIZE_OUTPUT(tv, o);
    UNITY_SETUP_INSTANCE_ID(v);
    o.wp = mul(unity_ObjectToWorld, float4(v.vertex.xyz, 1)).xyz;
    o.pos = mul(UNITY_MATRIX_VP, float4(o.wp, 1));
    o.wn = normalize(mul(v.normal, (float3x3)unity_WorldToObject));
    o.uv = v.uv;
    o.col = GammaToLinearSpace(v.color.rgb);
#ifdef INSTANCING_ON
    o.bk = TDecode(UNITY_ACCESS_INSTANCED_PROP(TProps, _IBake)) * v.bake.b;
    o.ti = GammaToLinearSpace(UNITY_ACCESS_INSTANCED_PROP(TProps, _ITint).rgb);
#else
    o.bk = TDecode(v.bake);
    o.ti = 1;
#endif
    UNITY_TRANSFER_SHADOW(o, v.uv);
    return o;
}

// 접선 없이 화면 미분으로 노멀맵 적용
float3 TBump(float3 N, float3 wp, float2 uv)
{
    float3 t = UnpackNormal(tex2D(_BumpMap, uv));
    t.xy *= .9;
    float3 a = ddx(wp), b = ddy(wp);
    float2 ua = ddx(uv), ub = ddy(uv);
    float3 bp = cross(b, N), ap = cross(N, a);
    float s = dot(a, bp) < 0 ? -1 : 1;
    float3 T = (bp * ua.x + ap * ub.x) * s, B = (bp * ua.y + ap * ub.y) * s;
    float m = max(dot(T, T), dot(B, B));
    float k = m > 0 ? 1 / sqrt(m) : 0;
    return normalize(T * (t.x * k) + B * (t.y * k) + N * t.z);
}

float2 TDfg(float r, float nv)
{
    float4 q = r * float4(-1, -.0275, -.572, .022) + float4(1, .0425, 1.04, -.04);
    float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y;
    return float2(-1.04, 1.04) * a + q.zw;
}

float3 TShade(tv i, float facing, float4 tex, float shadow)
{
    float3 N0 = normalize(i.wn) * (facing < 0 ? -1 : 1);
    float3 N = _HasNrm > .5 ? TBump(N0, i.wp, i.uv) : N0;
    float3 V = normalize(_WorldSpaceCameraPos - i.wp);
    float3 alb = tex.rgb * _BaseCol.rgb * i.col;
    if (_UseTint > .5) alb *= i.ti;

    float3 em = 0;
    if (_Port > .5) { em = float3(1, .66, .3) * _TNight * step(.5, i.ti.r); alb = float3(.03, .045, .06); }
    else if (_Glow > 2.5) { em = alb * _TWin; alb *= .5; }
    else if (_Glow > 1.5) em = alb * (1.8 + .5 * sin(_TT * 9) * sin(_TT * 5.3) + .25 * sin(_TT * 17));
    else if (_Glow > .5) { em = i.col * i.col * 2.6; alb *= .3; }

    float3 dn = max(abs(ddx(N0)), abs(ddy(N0)));
    float rough = min(1, max(_Rough, .0525) + max(max(dn.x, dn.y), dn.z));
    float3 dif = alb * (1 - _Metal), f0 = lerp(.04, alb, _Metal);
    float nv = saturate(dot(N, V));

    // 구운 조명
    float hemi = N0.y * .5 + .5;
    float3 envL = _TLamp * i.bk.x + _TFire * i.bk.w + lerp(_TGnd, _TSky, hemi) * i.bk.y;
    float3 c = em + dif * (envL + _TMin * (.4 + .6 * i.bk.z) * float3(1, .95, .88));

    // 실내 반사
    float3 R = normalize(lerp(reflect(-V, N), N, rough * rough));
    float3 rad = UNITY_SAMPLE_TEXCUBE_LOD(_TitanicEnv, R, rough * 5).rgb * (envL * 1.15 + _TMin) * lerp(.5, 1, i.bk.z);
    float2 ab = TDfg(rough, nv);
    c += rad * (f0 * ab.x + ab.y);

    // 해·달
    float nl = saturate(dot(N, _TSunDir));
    if (nl > 0)
    {
        float3 L = _TSunDir, H = normalize(L + V);
        float nh = saturate(dot(N, H)), vh = saturate(dot(V, H));
        float a = rough * rough, a2 = a * a;
        float D = a2 / max(1e-6, TPI * pow(nh * nh * (a2 - 1) + 1, 2));
        float G = .5 / max(1e-5, nl * sqrt(a2 + (1 - a2) * nv * nv) + nv * sqrt(a2 + (1 - a2) * nl * nl));
        float3 F = f0 + (1 - f0) * exp2((-5.55473 * vh - 6.98316) * vh);
        c += _TSunCol * nl * shadow * _SunK * smoothstep(.04, .3, i.bk.y) * (dif / TPI + F * D * G);
    }
    return c;
}
#endif

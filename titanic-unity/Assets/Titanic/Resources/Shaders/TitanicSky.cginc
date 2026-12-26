#ifndef TITANIC_SKY
#define TITANIC_SKY
#include "UnityCG.cginc"
float3 _TZen, _THor, _TSunHue, _TSunDir, _TDeep;
float _TStar, _TCloud, _TT, _TNight;
float4 _TShipPos; // xy: 바다 위 이동 거리, zw: 뱃머리 방향 cos, sin

float h21(float2 p) { p = frac(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return frac(p.x * p.y); }
float vn(float2 p)
{
    float2 i = floor(p), f = frac(p); f = f * f * (3 - 2 * f);
    return lerp(lerp(h21(i), h21(i + float2(1, 0)), f.x), lerp(h21(i + float2(0, 1)), h21(i + float2(1, 1)), f.x), f.y);
}
float fbm(float2 p) { float a = .5, s = 0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = float2(1.6 * p.x - 1.2 * p.y, 1.2 * p.x + 1.6 * p.y); a *= .5; } return s; }
// 배 기준 → 세계 기준 (배가 선회하면 하늘과 바다가 돈다)
float2 toWorld(float2 p) { return float2(p.x * _TShipPos.z - p.y * _TShipPos.w, p.x * _TShipPos.w + p.y * _TShipPos.z); }

float3 skyBase(float3 d)
{
    float h = max(d.y, 0); float3 c = lerp(_THor, _TZen, pow(h, .42)); float s = max(dot(d, _TSunDir), 0);
    return c + _TSunHue * (pow(s, 6) * .18 + pow(s, 60) * .35);
}
float3 sky(float3 d)
{
    float3 c = skyBase(d); float s = max(dot(d, _TSunDir), 0);
    c += _TSunHue * smoothstep(.99965, .9998, s) * 14 * step(.01, _TCloud);
    if (d.y > .015)
    {
        float2 w = toWorld(d.xz);
        float2 p = w / (d.y + .12) * 1.15 + _TT * .004; float n = fbm(p * 1.3 + fbm(p * .6) * 1.1), k = smoothstep(.5, .86, n) * _TCloud * smoothstep(.015, .2, d.y);
        float3 cc = lerp(_THor * 1.05 + _TSunHue * .12, _TSunHue * .55 + _THor * .55, smoothstep(.45, .95, n + .25 * s)); c = lerp(c, cc, k * .85);
        if (_TStar > 0)
        {
            float2 q = w / (d.y + .35) * 90, g = floor(q); float r = h21(g); float2 o = frac(q) - .5 - (float2(h21(g + 3.1), h21(g + 7.7)) - .5) * .7; float m = pow(h21(g + 1.7), 9) * 2.6 + .35;
            c += _TStar * step(.86, r) * (1 - smoothstep(0, .11, length(o))) * m * (.8 + .2 * sin(_TT * 3 + r * 99)) * lerp(float3(.8, .88, 1), float3(1, .9, .75), h21(g + 5)) * smoothstep(.015, .15, d.y);
            float mw = fbm(float2(w.x * 2 + w.y * 3, d.y * 4) * 1.4); c += _TStar * float3(.035, .04, .065) * smoothstep(.015, .22, d.y) * smoothstep(.45, .8, mw);
        }
    }
    return c;
}
#endif

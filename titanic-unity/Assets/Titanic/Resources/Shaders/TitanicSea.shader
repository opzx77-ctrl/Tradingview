Shader "Titanic/Sea"
{
    Properties { _Speed ("Ship speed 0-1", Float) = 1 }
    SubShader
    {
        Tags { "Queue"="Geometry+100" "RenderType"="Opaque" "IgnoreProjector"="True" }
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TitanicSky.cginc"
            float _Speed;
            struct v2f { float4 pos : SV_POSITION; float3 w : TEXCOORD0; };
            float2 Q(float2 p) { return toWorld(p) + _TShipPos.xy; }
            v2f vert(float4 v : POSITION)
            {
                v2f o; float4 w = mul(unity_ObjectToWorld, v); float r = length(v.xz); float2 q = Q(w.xz); float a = 1 / (1 + r * .004);
                w.y += a * (.32 * sin(q.x * .085 + _TT * .8 + q.y * .05) + .2 * sin(q.y * .13 - _TT * .9 + q.x * .04) + .1 * sin(q.x * .31 + q.y * .27 + _TT * 1.7)) - .35;
                o.w = w.xyz; o.pos = mul(UNITY_MATRIX_VP, float4(w.xyz, 1)); return o;
            }
            float hw(float x) { return x > 35 ? 14.1 * (1 - pow(saturate((x - 35) / 97.5), 1.7)) : x < -45 ? 14.1 * (1 - pow(saturate((-x - 45) / 77), 2)) : 14.1; }
            float hgt(float2 p) { return vn(p * .22) * 1.1 + vn(p * .55 + _TT * .35) * .55 + vn(p * 1.3 - _TT * .6) * .26 + vn(p * 3.1 + _TT) * .1; }
            float4 frag(v2f i) : SV_Target
            {
                float3 W = i.w; float H = abs(W.x) < 133 ? hw(W.x) : 0; float az = abs(W.z);
                if (az < H - .12 && abs(W.x) < 132.5) discard;
                float3 V = W - _WorldSpaceCameraPos; float D = length(V); V /= D;
                float2 q = Q(W.xz); float e = .12 + D * .004, k = 1 / (1 + D * .012), h0 = hgt(q);
                float2 g = float2(hgt(q + float2(e, 0)) - h0, hgt(q + float2(0, e)) - h0) / e * .42 * k;
                g = float2(g.x * _TShipPos.z + g.y * _TShipPos.w, -g.x * _TShipPos.w + g.y * _TShipPos.z);
                float3 n = normalize(float3(-g.x, 1, -g.y)), R = reflect(V, n); R.y = abs(R.y) + .02; R = normalize(R);
                float F = .02 + .98 * pow(1 - saturate(dot(-V, n)), 5); F *= lerp(1, .72, smoothstep(100, 900, D));
                float3 c = lerp(_TDeep * (.7 + .5 * h0), skyBase(R), F);
                c += _TSunHue * pow(max(dot(R, _TSunDir), 0), 220) * 2.6;
                float wk = 0;
                if (W.x < 133)
                {
                    float d = az - H, al = saturate((133 - W.x) / 266), w1 = 1 + al * 7;
                    wk = (1 - smoothstep(0, w1, d)) * step(-.5, d) * (.35 + .65 * smoothstep(.02, .3, al)) * step(-134, W.x);
                    float bw = abs(az - (H + (133 - W.x) * .17)); wk += (1 - smoothstep(0, 3 + al * 5, bw)) * .55 * (1 - smoothstep(20, 330, 133 - W.x));
                    if (W.x < -120) { float t = -120 - W.x; wk += (1 - smoothstep(2, 10 + t * .045, az)) * exp(-t * .0026) * 1.1; }
                    wk *= _Speed;
                }
                float fm = fbm(q * .55) + .5 * vn(q * 2.6), foam = smoothstep(.62, 1.05, fm * .72 + wk * .62) * saturate(wk * 1.6);
                c = lerp(c, _THor * .75 + _TSunHue * .35, foam * .85);
                float gl = _TNight * .02 * (1 - smoothstep(0, 26, az - H)) * (1 - smoothstep(70, 128, abs(W.x))); c += float3(1, .6, .25) * gl * (.4 + h0 * .8);
                c = lerp(c, skyBase(normalize(float3(V.x, .004, V.z))), smoothstep(700, 2800, D));
                return float4(c, 1);
            }
            ENDCG
        }
    }
}

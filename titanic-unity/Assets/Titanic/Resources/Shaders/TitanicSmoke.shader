Shader "Titanic/Smoke"
{
    Properties { _Speed ("Ship speed 0-1", Float) = 1 }
    SubShader
    {
        Tags { "Queue"="Transparent+50" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Cull Off ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TitanicSky.cginc"
            float _Speed;
            struct a2v { float4 vertex : POSITION; float2 uv : TEXCOORD0; float2 sd : TEXCOORD1; };
            struct v2f { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float2 a : TEXCOORD1; };
            v2f vert(a2v v)
            {
                v2f o; float l = frac(v.sd.x + _TT * .028); float3 p = v.vertex.xyz;
                p.x -= (l * 150 + l * l * 60) * (.12 + .88 * _Speed); p.y += sqrt(l) * 17 + l * 8 + sin(v.sd.y * 40 + l * 7) * l * 7 + l * 40 * (1 - _Speed); p.z += sin(v.sd.y * 70 + l * 5) * l * 11;
                o.a = float2(smoothstep(0, .03, l) * pow(1 - l, 1.5), v.sd.y);
                float4 m = mul(UNITY_MATRIX_V, float4(p, 1)); m.xy += (v.uv - .5) * (3.2 + l * 26) * 1.2;
                o.pos = mul(UNITY_MATRIX_P, m); o.uv = v.uv; return o;
            }
            float4 frag(v2f i) : SV_Target
            {
                float2 p = i.uv - .5; float r = length(p) * 2, n = fbm(p * 4 + i.a.y * 50 + _TT * .05);
                float a = (1 - smoothstep(.1, 1, r + n * .7 - .25)) * i.a.x * .5;
                float3 c = lerp(.035, _THor * .45 + _TSunHue * .05, .3 + n * .35);
                return float4(c, a);
            }
            ENDCG
        }
    }
}

Shader "Titanic/Ice"
{
    SubShader
    {
        Tags { "Queue"="Geometry" "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TitanicSky.cginc"
            float3 _TSunCol, _TSky, _TGnd;
            struct a2v { float4 vertex : POSITION; float3 normal : NORMAL; };
            struct v2f { float4 pos : SV_POSITION; float3 w : TEXCOORD0; float3 n : TEXCOORD1; };
            v2f vert(a2v v) { v2f o; o.w = mul(unity_ObjectToWorld, v.vertex).xyz; o.pos = mul(UNITY_MATRIX_VP, float4(o.w, 1)); o.n = mul((float3x3)unity_ObjectToWorld, v.normal); return o; }
            float4 frag(v2f i) : SV_Target
            {
                float3 n = normalize(i.n), V = i.w - _WorldSpaceCameraPos; float D = length(V); V /= D;
                float3 c = float3(.62, .77, .89) * (lerp(_TGnd, _TSky, n.y * .5 + .5) * 1.5 + _TSunCol * max(dot(n, _TSunDir), 0) * 1.4 + .02) + _TSky * pow(1 - saturate(dot(-V, n)), 4) * .5;
                c = lerp(c, skyBase(normalize(float3(V.x, .004, V.z))), smoothstep(900, 3000, D)); return float4(c, 1);
            }
            ENDCG
        }
    }
}

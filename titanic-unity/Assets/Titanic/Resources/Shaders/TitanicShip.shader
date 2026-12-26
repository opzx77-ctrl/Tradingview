Shader "Titanic/Ship"
{
    Properties
    {
        _MainTex ("Texture", 2D) = "white" {}
        _BumpMap ("Normal", 2D) = "bump" {}
        _BaseCol ("Color", Color) = (1,1,1,1)
        _Rough ("Roughness", Float) = .5
        _Metal ("Metalness", Float) = 0
        _HasNrm ("Has normal", Float) = 0
        _Glow ("Glow mode", Float) = 0
        _Port ("Porthole", Float) = 0
        _UseTint ("Instance tint", Float) = 0
        _SunK ("Sun factor", Float) = 1
        _Cut ("Cutoff", Float) = 0
        _Cull ("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Cull [_Cull]
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex tvert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight noshadowmask
            #include "Titanic.cginc"
            float _Cut;
            float4 frag(tv i, float facing : VFACE) : SV_Target
            {
                float4 t = tex2D(_MainTex, i.uv);
                if (_Cut > 0) clip(t.a - _Cut);
                UNITY_LIGHT_ATTENUATION(sh, i, i.wp);
                return float4(TShade(i, facing, t, sh), 1);
            }
            ENDCG
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            Cull Off
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_shadowcaster
            #include "UnityCG.cginc"
            sampler2D _MainTex; float _Cut;
            struct a2v { float4 vertex : POSITION; float3 normal : NORMAL; float2 uv : TEXCOORD0; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct v2f { V2F_SHADOW_CASTER; float2 uv : TEXCOORD1; };
            v2f vert(a2v v)
            {
                v2f o; UNITY_INITIALIZE_OUTPUT(v2f, o);
                UNITY_SETUP_INSTANCE_ID(v);
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                o.uv = v.uv;
                return o;
            }
            float4 frag(v2f i) : SV_Target
            {
                if (_Cut > 0) clip(tex2D(_MainTex, i.uv).a - _Cut);
                SHADOW_CASTER_FRAGMENT(i)
            }
            ENDCG
        }
    }
}

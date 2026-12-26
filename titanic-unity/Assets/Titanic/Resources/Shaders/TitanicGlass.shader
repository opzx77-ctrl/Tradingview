Shader "Titanic/Glass"
{
    Properties
    {
        _MainTex ("Texture", 2D) = "white" {}
        _BumpMap ("Normal", 2D) = "bump" {}
        _BaseCol ("Color", Color) = (1,1,1,1)
        _Rough ("Roughness", Float) = .06
        _Metal ("Metalness", Float) = 0
        _HasNrm ("Has normal", Float) = 0
        _Glow ("Glow mode", Float) = 0
        _Port ("Porthole", Float) = 0
        _UseTint ("Instance tint", Float) = 0
        _SunK ("Sun factor", Float) = 1
        _Opacity ("Opacity", Float) = .16
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent" "IgnoreProjector"="True" }
        Cull Off ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex tvert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Titanic.cginc"
            float4 frag(tv i, float facing : VFACE) : SV_Target
            {
                return float4(TShade(i, facing, 1, 1), _Opacity);
            }
            ENDCG
        }
    }
}

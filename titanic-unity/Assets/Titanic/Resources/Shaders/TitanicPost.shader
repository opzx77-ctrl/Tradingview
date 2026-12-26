Shader "Hidden/Titanic/Post"
{
    Properties { _MainTex ("", 2D) = "white" {} }
    CGINCLUDE
    #include "UnityCG.cginc"
    sampler2D _MainTex, _BloomTex; float4 _MainTex_TexelSize; float _Exposure, _Bloom, _Drunk, _TT, _Fade;
    float3 Box(float2 uv, float s)
    {
        float4 o = _MainTex_TexelSize.xyxy * float2(-s, s).xxyy;
        return (tex2D(_MainTex, uv + o.xy).rgb + tex2D(_MainTex, uv + o.zy).rgb + tex2D(_MainTex, uv + o.xw).rgb + tex2D(_MainTex, uv + o.zw).rgb) * .25;
    }
    float4 pre(v2f_img i) : SV_Target { float3 c = min(Box(i.uv, 1), 40); float l = dot(c, float3(.299, .587, .114)); return float4(c * smoothstep(1.05, 1.06, l), 1); }
    float4 down(v2f_img i) : SV_Target { return float4(Box(i.uv, 1), 1); }
    float4 up(v2f_img i) : SV_Target { return float4(Box(i.uv, .5), 1); }
    // 화면 톤: ACES(Stephen Hill 근사)
    float3 aces(float3 c)
    {
        c = float3(dot(c, float3(.59719, .35458, .04823)), dot(c, float3(.076, .90834, .01566)), dot(c, float3(.0284, .13383, .83777)));
        c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
        return saturate(float3(dot(c, float3(1.60475, -.53108, -.07367)), dot(c, float3(-.10208, 1.10813, -.00605)), dot(c, float3(-.00327, -.07276, 1.07602))));
    }
    float4 fin(v2f_img i) : SV_Target
    {
        float2 uv = i.uv;
        if (_Drunk > 0) uv += float2(sin(_TT * 1.3 + uv.y * 5), cos(_TT * 1.1 + uv.x * 4)) * .006 * _Drunk;
        float3 c = tex2D(_MainTex, uv).rgb;
        if (_Drunk > 0) { float2 o = float2(sin(_TT * .7), cos(_TT * .9)) * .012 * _Drunk; c = lerp(c, tex2D(_MainTex, uv + o).rgb, .45 * saturate(_Drunk)); }
        c += tex2D(_BloomTex, uv).rgb * _Bloom;
        return float4(aces(c * _Exposure / .6) * _Fade, 1);
    }
    ENDCG
    SubShader
    {
        Cull Off ZWrite Off ZTest Always
        Pass { CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment pre
            ENDCG }
        Pass { CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment down
            ENDCG }
        Pass { Blend One One
            CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment up
            ENDCG }
        Pass { CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment fin
            ENDCG }
    }
}

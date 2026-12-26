using UnityEngine;

namespace Titanic
{
    /// <summary>번짐(블룸)과 필름 톤. 카메라에 붙는다.</summary>
    [RequireComponent(typeof(Camera))]
    public class PostFx : MonoBehaviour
    {
        public float exposure = 1, drunk, fade = 1; public bool bloom = true; Material m;
        void Awake() { m = new Material(Resources.Load<Shader>("Shaders/TitanicPost")); }
        void OnRenderImage(RenderTexture s, RenderTexture d)
        {
            var f = s.format; RenderTexture top = null; m.SetFloat("_Exposure", exposure); m.SetFloat("_Drunk", drunk); m.SetFloat("_Fade", fade);
            if (bloom)
            {
                const int N = 5; var a = new RenderTexture[N]; int w = s.width / 2, h = s.height / 2;
                for (int i = 0; i < N; i++) { a[i] = RenderTexture.GetTemporary(Mathf.Max(2, w >> i), Mathf.Max(2, h >> i), 0, f); a[i].filterMode = FilterMode.Bilinear; Graphics.Blit(i == 0 ? s : a[i - 1], a[i], m, i == 0 ? 0 : 1); }
                for (int i = N - 1; i > 0; i--) { Graphics.Blit(a[i], a[i - 1], m, 2); RenderTexture.ReleaseTemporary(a[i]); }
                top = a[0]; m.SetTexture("_BloomTex", top); m.SetFloat("_Bloom", .07f);
            }
            else m.SetFloat("_Bloom", 0);
            Graphics.Blit(s, d, m, 3); if (top) RenderTexture.ReleaseTemporary(top);
        }
    }
}

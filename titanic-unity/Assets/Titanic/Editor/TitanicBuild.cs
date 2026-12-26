// 메뉴 "타이타닉" · 명령줄: Unity -batchmode -quit -projectPath . -executeMethod Titanic.TitanicBuild.WebGL
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Titanic
{
    public class TitanicImport : AssetPostprocessor
    {
        public override uint GetVersion() => 3;
        void OnPreprocessTexture()
        {
            if (!assetPath.Contains("/Resources/Titanic/tex/")) return; var t = (TextureImporter)assetImporter; string n = Path.GetFileNameWithoutExtension(assetPath); bool nrm = n.EndsWith("_n");
            t.textureType = nrm ? TextureImporterType.NormalMap : TextureImporterType.Default; t.sRGBTexture = !nrm; t.mipmapEnabled = true; t.wrapMode = TextureWrapMode.Repeat; t.anisoLevel = 8; t.maxTextureSize = 1024; t.textureCompression = TextureImporterCompression.CompressedHQ;
            if (assetPath.EndsWith(".png")) { t.alphaIsTransparency = true; t.mipMapsPreserveCoverage = true; t.alphaTestReferenceValue = .42f; }
        }
    }

    public static class TitanicBuild
    {
        const string Scene = "Assets/Titanic/Titanic.unity";

        [InitializeOnLoadMethod] static void Auto() => EditorApplication.delayCall += () => { if (!Application.isBatchMode && !File.Exists(Scene)) Setup(); };

        [MenuItem("타이타닉/1. 프로젝트 준비")]
        public static void Setup()
        {
            PlayerSettings.colorSpace = ColorSpace.Linear; PlayerSettings.companyName = "Titanic3D"; PlayerSettings.productName = "타이타닉 3D"; PlayerSettings.runInBackground = true;
            PlayerSettings.WebGL.template = "PROJECT:Titanic"; PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip; PlayerSettings.WebGL.decompressionFallback = true; PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly; PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Low);
            var so = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]); var p = so.FindProperty("activeInputHandler"); if (p != null && p.intValue == 1) { p.intValue = 0; so.ApplyModifiedProperties(); Debug.LogWarning("입력 방식을 예전 Input Manager로 바꿨습니다. 에디터를 다시 시작해 주세요."); }
            if (!File.Exists(Scene)) { var s = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single); new GameObject("타이타닉").AddComponent<App>(); EditorSceneManager.SaveScene(s, Scene); }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Scene, true) }; AssetDatabase.SaveAssets(); Debug.Log("타이타닉 준비 완료. Play를 누르면 승선할 수 있습니다.");
        }

        [MenuItem("타이타닉/2. 웹(WebGL) 빌드")]
        public static void WebGL() => Build(BuildTarget.WebGL, "Build/WebGL");
        [MenuItem("타이타닉/3. 윈도우 빌드")]
        public static void Windows() => Build(BuildTarget.StandaloneWindows64, "Build/Windows/Titanic.exe");

        /// <summary>Unity -batchmode -projectPath . -executeMethod Titanic.TitanicBuild.Shots -titanicShots Shots  (‑quit, -nographics 없이)</summary>
        public static void Shots() { Setup(); EditorSceneManager.OpenScene(Scene); EditorSettings.enterPlayModeOptionsEnabled = true; EditorSettings.enterPlayModeOptions = EnterPlayModeOptions.DisableDomainReload; App.Finished = false; double t0 = EditorApplication.timeSinceStartup; EditorApplication.update += () => { if (App.Finished || EditorApplication.timeSinceStartup - t0 > 600) { Debug.Log(App.Finished ? "[titanic] 정상 종료" : "[titanic] 시간 초과"); EditorApplication.Exit(App.Finished ? 0 : 2); } }; EditorApplication.EnterPlaymode(); }

        static void Build(BuildTarget t, string path)
        {
            Setup(); var r = BuildPipeline.BuildPlayer(new[] { Scene }, path, t, BuildOptions.None);
            Debug.Log($"타이타닉 빌드 {r.summary.result}: {path} ({r.summary.totalSize / 1048576} MB, 오류 {r.summary.totalErrors})");
            if (r.summary.result != BuildResult.Succeeded) { if (Application.isBatchMode) EditorApplication.Exit(1); } else if (!Application.isBatchMode) EditorUtility.RevealInFinder(path);
        }
    }
}

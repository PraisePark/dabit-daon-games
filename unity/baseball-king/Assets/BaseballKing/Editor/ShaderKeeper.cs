using System.IO;
using UnityEditor;
using UnityEngine;

namespace BaseballKing.EditorTools
{
    // 게임은 재질을 코드로 만들어요. 실행 파일(빌드)에서도 셰이더가 빠지지 않도록
    // Resources 폴더에 셰이더를 쓰는 재질 몇 개를 자동으로 만들어 둬요.
    [InitializeOnLoad]
    static class ShaderKeeper
    {
        const string Dir = "Assets/BaseballKing/Resources/ShaderKeep";

        static ShaderKeeper() { EditorApplication.delayCall += Ensure; }

        static void Ensure()
        {
            if (!Directory.Exists(Dir)) Directory.CreateDirectory(Dir);
            Make("Lit", "Universal Render Pipeline/Lit", false);
            Make("LitGlow", "Universal Render Pipeline/Lit", true);
            Make("Unlit", "Universal Render Pipeline/Unlit", false);
            Make("Sprite", "Sprites/Default", false);
        }

        static void Make(string name, string shaderName, bool emission)
        {
            string path = Dir + "/" + name + ".mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(path) != null) return;
            var sh = Shader.Find(shaderName);
            if (sh == null) return;
            var m = new Material(sh);
            if (emission)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", Color.white);
            }
            AssetDatabase.CreateAsset(m, path);
            AssetDatabase.SaveAssets();
        }
    }
}

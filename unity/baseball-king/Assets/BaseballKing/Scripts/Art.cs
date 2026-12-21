using System.Collections.Generic;
using UnityEngine;

namespace BaseballKing
{
    // 재질과 그림(텍스처)을 코드로 만들어요. 파일 없이도 바로 보이게.
    public static class Art
    {
        static readonly Dictionary<string, Material> cache = new Dictionary<string, Material>();
        static Shader lit, unlit;

        static Shader LitShader()
        {
            if (lit == null) lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) lit = Shader.Find("Standard");
            return lit;
        }

        static Shader UnlitShader()
        {
            if (unlit == null) unlit = Shader.Find("Universal Render Pipeline/Unlit");
            if (unlit == null) unlit = Shader.Find("Unlit/Color");
            return unlit;
        }

        public static Material Lit(Color c, float smooth = 0.3f, float metal = 0f)
        {
            string key = "L" + c + smooth + metal;
            if (cache.TryGetValue(key, out var m)) return m;
            m = new Material(LitShader()) { color = c };
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smooth);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metal);
            cache[key] = m;
            return m;
        }

        public static Material Glow(Color c, float intensity)
        {
            string key = "G" + c + intensity;
            if (cache.TryGetValue(key, out var m)) return m;
            m = new Material(LitShader()) { color = c };
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
            cache[key] = m;
            return m;
        }

        public static Material Unlit(Color c)
        {
            string key = "U" + c;
            if (cache.TryGetValue(key, out var m)) return m;
            m = new Material(UnlitShader()) { color = c };
            cache[key] = m;
            return m;
        }

        public static Material Textured(Texture2D tex, Vector2 tiling, float smooth = 0.15f)
        {
            var m = new Material(LitShader()) { color = Color.white, mainTexture = tex, mainTextureScale = tiling };
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smooth);
            return m;
        }

        // 파티클·선용 재질 (투명, 부드러운 동그라미)
        static Material particle;
        public static Material Particle
        {
            get
            {
                if (particle == null)
                {
                    particle = new Material(Shader.Find("Sprites/Default")) { mainTexture = SoftDot };
                }
                return particle;
            }
        }

        static Material line;
        public static Material Line
        {
            get
            {
                if (line == null) line = new Material(Shader.Find("Sprites/Default"));
                return line;
            }
        }

        static Texture2D softDot;
        public static Texture2D SoftDot
        {
            get
            {
                if (softDot != null) return softDot;
                const int n = 64;
                softDot = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
                for (int y = 0; y < n; y++)
                for (int x = 0; x < n; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(n / 2f, n / 2f)) / (n / 2f);
                    float a = Mathf.Clamp01(1f - d);
                    a = a * a * (3 - 2 * a);
                    softDot.SetPixel(x, y, new Color(1, 1, 1, a));
                }
                softDot.Apply();
                return softDot;
            }
        }

        // 잔디 줄무늬
        public static Texture2D GrassStripes()
        {
            const int n = 128;
            var t = new Texture2D(n, n, TextureFormat.RGB24, true) { wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Bilinear };
            var a = Data.Hex("#2f8f47");
            var b = Data.Hex("#257a3b");
            var rnd = new System.Random(3);
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                var c = (y < n / 2) ? a : b;
                float k = (float)rnd.NextDouble() * 0.06f - 0.03f;
                t.SetPixel(x, y, new Color(c.r + k, c.g + k, c.b + k));
            }
            t.Apply();
            return t;
        }

        // 흙 바닥
        public static Texture2D Dirt()
        {
            const int n = 128;
            var t = new Texture2D(n, n, TextureFormat.RGB24, true) { wrapMode = TextureWrapMode.Repeat };
            var c = Data.Hex("#b77b45");
            var rnd = new System.Random(5);
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float k = (float)rnd.NextDouble() * 0.12f - 0.06f;
                t.SetPixel(x, y, new Color(c.r + k, c.g + k * 0.8f, c.b + k * 0.6f));
            }
            t.Apply();
            return t;
        }

        // 관중석: 알록달록한 사람 점들
        public static Texture2D Crowd()
        {
            const int w = 256, h = 64;
            var t = new Texture2D(w, h, TextureFormat.RGB24, true) { wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Point };
            var bg = Data.Hex("#141c3c");
            Color[] shirts =
            {
                Data.Hex("#ff5a5a"), Data.Hex("#ffd23a"), Data.Hex("#5ab8ff"), Data.Hex("#ffffff"),
                Data.Hex("#36d26a"), Data.Hex("#ff9a3a"), Data.Hex("#c08aff"), Data.Hex("#3a4c90"),
            };
            var skin = new[] { Data.Hex("#f2c8a0"), Data.Hex("#d9a070"), Data.Hex("#a8704a") };
            var rnd = new System.Random(9);
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) t.SetPixel(x, y, bg);
            for (int row = 0; row < h / 8; row++)
            for (int col = 0; col < w / 4; col++)
            {
                if (rnd.NextDouble() < 0.12) continue; // 빈자리
                var sh = shirts[rnd.Next(shirts.Length)];
                var sk = skin[rnd.Next(skin.Length)];
                int bx = col * 4, by = row * 8 + rnd.Next(2);
                for (int dx = 0; dx < 3; dx++)
                {
                    for (int dy = 0; dy < 3; dy++) t.SetPixel(bx + dx, by + dy, sh);
                    if (dx == 1) for (int dy = 3; dy < 5; dy++) t.SetPixel(bx + dx, by + dy, sk);
                }
            }
            t.Apply();
            return t;
        }

        // 모서리가 둥근 UI 판 (9-slice)
        static Sprite rounded;
        public static Sprite Rounded
        {
            get
            {
                if (rounded != null) return rounded;
                const int n = 64, r = 20;
                var t = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
                for (int y = 0; y < n; y++)
                for (int x = 0; x < n; x++)
                {
                    float cx = Mathf.Clamp(x + 0.5f, r, n - r), cy = Mathf.Clamp(y + 0.5f, r, n - r);
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(cx, cy));
                    t.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(r - d + 0.5f)));
                }
                t.Apply();
                rounded = Sprite.Create(t, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100f, 0, SpriteMeshType.FullRect, new Vector4(r, r, r, r));
                return rounded;
            }
        }

        public static GameObject Prim(PrimitiveType type, Transform parent, Vector3 pos, Vector3 scale, Material mat, string name = null)
        {
            var g = GameObject.CreatePrimitive(type);
            if (name != null) g.name = name;
            var col = g.GetComponent<Collider>();
            if (col != null) Object.Destroy(col);
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            g.transform.localScale = scale;
            g.GetComponent<Renderer>().sharedMaterial = mat;
            return g;
        }
    }
}

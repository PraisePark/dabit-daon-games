using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace BaseballKing
{
    // 밤 야구장을 코드로 지어요. 홈플레이트가 (0,0,0), 투수는 +Z 방향 18.4m.
    public static class Stadium
    {
        public const float MoundZ = 18.4f;
        public const float FenceR = 85f;

        public static void Build(Transform root)
        {
            var white = Art.Lit(Color.white, 0.2f);

            // 잔디
            var grass = Art.Textured(Art.GrassStripes(), new Vector2(1, 40));
            var ground = Art.Prim(PrimitiveType.Plane, root, new Vector3(0, 0, 60), new Vector3(40, 1, 40), grass, "Grass");
            ground.transform.localRotation = Quaternion.Euler(0, 45f, 0);

            // 내야 흙 (다이아몬드)
            var dirt = Art.Textured(Art.Dirt(), new Vector2(8, 8), 0.05f);
            const float diag = 19.4f; // 27.4m * 0.707
            var infield = Art.Prim(PrimitiveType.Cube, root, new Vector3(0, 0.01f, diag), new Vector3(33f, 0.02f, 33f), dirt, "Infield");
            infield.transform.localRotation = Quaternion.Euler(0, 45f, 0);
            var inGrass = Art.Prim(PrimitiveType.Cube, root, new Vector3(0, 0.02f, diag), new Vector3(23f, 0.02f, 23f), grass, "InfieldGrass");
            inGrass.transform.localRotation = Quaternion.Euler(0, 45f, 0);
            Art.Prim(PrimitiveType.Cylinder, root, new Vector3(0, 0.02f, 0.5f), new Vector3(8.5f, 0.02f, 8.5f), dirt, "HomeDirt");
            Art.Prim(PrimitiveType.Cylinder, root, new Vector3(0, 0.08f, MoundZ), new Vector3(5.4f, 0.12f, 5.4f), dirt, "Mound");
            Art.Prim(PrimitiveType.Cube, root, new Vector3(0, 0.21f, MoundZ - 0.3f), new Vector3(0.6f, 0.03f, 0.15f), white, "Rubber");

            // 홈플레이트 + 베이스
            var plate = Art.Prim(PrimitiveType.Cylinder, root, new Vector3(0, 0.04f, 0), new Vector3(0.48f, 0.01f, 0.48f), white, "Plate");
            plate.transform.localRotation = Quaternion.Euler(0, 45f, 0);
            Art.Prim(PrimitiveType.Cube, root, new Vector3(diag, 0.06f, diag), new Vector3(0.4f, 0.1f, 0.4f), white, "1B");
            Art.Prim(PrimitiveType.Cube, root, new Vector3(0, 0.06f, diag * 2), new Vector3(0.4f, 0.1f, 0.4f), white, "2B");
            Art.Prim(PrimitiveType.Cube, root, new Vector3(-diag, 0.06f, diag), new Vector3(0.4f, 0.1f, 0.4f), white, "3B");

            // 타석 분필 선
            foreach (float sx in new[] { -0.95f, 0.95f })
            {
                Chalk(root, new Vector3(sx - 0.45f, 0, -1.6f), new Vector3(sx - 0.45f, 0, 1.6f), white);
                Chalk(root, new Vector3(sx + 0.45f, 0, -1.6f), new Vector3(sx + 0.45f, 0, 1.6f), white);
                Chalk(root, new Vector3(sx - 0.45f, 0, 1.6f), new Vector3(sx + 0.45f, 0, 1.6f), white);
                Chalk(root, new Vector3(sx - 0.45f, 0, -1.6f), new Vector3(sx + 0.45f, 0, -1.6f), white);
            }

            // 파울 선
            float lineLen = FenceR;
            Chalk(root, Vector3.zero, new Vector3(Mathf.Sin(45 * Mathf.Deg2Rad), 0, Mathf.Cos(45 * Mathf.Deg2Rad)) * lineLen, white, 0.12f);
            Chalk(root, Vector3.zero, new Vector3(-Mathf.Sin(45 * Mathf.Deg2Rad), 0, Mathf.Cos(45 * Mathf.Deg2Rad)) * lineLen, white, 0.12f);

            // 외야 담장 (아치 모양)
            var wall = Art.Lit(Data.Hex("#16305e"), 0.3f);
            var pad = Art.Glow(Data.Hex("#ffd23a"), 1.5f);
            int segs = 36;
            for (int i = 0; i < segs; i++)
            {
                float a0 = Mathf.Lerp(-48f, 48f, i / (float)segs), a1 = Mathf.Lerp(-48f, 48f, (i + 1) / (float)segs);
                float a = (a0 + a1) * 0.5f;
                float w = 2f * FenceR * Mathf.Sin((a1 - a0) * 0.5f * Mathf.Deg2Rad) + 0.1f;
                var dir = Dir(a);
                var seg = Art.Prim(PrimitiveType.Cube, root, dir * FenceR + Vector3.up * 1.75f, new Vector3(w, 3.5f, 0.4f), wall, "Wall");
                seg.transform.localRotation = Quaternion.Euler(0, a, 0);
                var top = Art.Prim(PrimitiveType.Cube, root, dir * FenceR + Vector3.up * 3.55f, new Vector3(w, 0.15f, 0.5f), pad, "WallTop");
                top.transform.localRotation = Quaternion.Euler(0, a, 0);
            }
            // 파울 폴
            foreach (float a in new[] { -45f, 45f })
                Art.Prim(PrimitiveType.Cylinder, root, Dir(a) * FenceR + Vector3.up * 9f, new Vector3(0.3f, 9f, 0.3f), pad, "FoulPole");

            // 관중석 (계단식)
            var crowdTex = Art.Crowd();
            var crowdMat = Art.Textured(crowdTex, new Vector2(3, 1), 0.05f);
            int ssegs = 40;
            for (int tier = 0; tier < 4; tier++)
            {
                float r = FenceR + 6f + tier * 9f;
                float h = 5f + tier * 7f;
                for (int i = 0; i < ssegs; i++)
                {
                    float a0 = Mathf.Lerp(-80f, 80f, i / (float)ssegs), a1 = Mathf.Lerp(-80f, 80f, (i + 1) / (float)ssegs);
                    float a = (a0 + a1) * 0.5f;
                    float w = 2f * r * Mathf.Sin((a1 - a0) * 0.5f * Mathf.Deg2Rad) + 0.2f;
                    var s = Art.Prim(PrimitiveType.Cube, root, Dir(a) * r + Vector3.up * h * 0.5f, new Vector3(w, h, 9f), crowdMat, "Stands");
                    s.transform.localRotation = Quaternion.Euler(0, a, 0);
                }
            }

            // 조명탑
            var pole = Art.Lit(Data.Hex("#3a4466"), 0.5f);
            var lamp = Art.Glow(new Color(1f, 0.97f, 0.88f), 6f);
            foreach (float a in new[] { -62f, -25f, 25f, 62f })
            {
                var basePos = Dir(a) * (FenceR + 45f);
                Art.Prim(PrimitiveType.Cylinder, root, basePos + Vector3.up * 25f, new Vector3(1.2f, 25f, 1.2f), pole, "LightPole");
                var head = new GameObject("LightHead").transform;
                head.SetParent(root, false);
                head.localPosition = basePos + Vector3.up * 52f;
                head.localRotation = Quaternion.Euler(0, a + 180f, 0);
                Art.Prim(PrimitiveType.Cube, head, Vector3.zero, new Vector3(12f, 6f, 0.8f), pole, "Panel");
                for (int x = 0; x < 4; x++)
                for (int y = 0; y < 2; y++)
                    Art.Prim(PrimitiveType.Cube, head, new Vector3(-4.2f + x * 2.8f, -1.4f + y * 2.8f, 0.5f), new Vector3(2.2f, 2.2f, 0.3f), lamp, "Lamp");
            }

            // 전광판
            var board = new GameObject("Scoreboard").transform;
            board.SetParent(root, false);
            board.localPosition = Dir(0) * (FenceR + 52f) + Vector3.up * 34f;
            board.localRotation = Quaternion.Euler(0, 180f, 0);
            Art.Prim(PrimitiveType.Cube, board, Vector3.zero, new Vector3(44f, 18f, 2f), Art.Lit(Data.Hex("#0a0f22"), 0.6f), "BoardBody");
            Art.Prim(PrimitiveType.Cube, board, new Vector3(0, 0, 1.05f), new Vector3(40f, 14f, 0.1f), Art.Glow(Data.Hex("#1a3a8a"), 1.2f), "Screen");
            Color[] dots = { Data.Hex("#ffd23a"), Data.Hex("#ff5a5a"), Data.Hex("#5ab8ff"), Data.Hex("#36d26a") };
            for (int i = 0; i < 12; i++)
                Art.Prim(PrimitiveType.Cube, board, new Vector3(-16.5f + i * 3f, 5.5f, 1.15f), new Vector3(1.6f, 1.6f, 0.1f), Art.Glow(dots[i % 4], 3f), "BoardLight");
            Art.Prim(PrimitiveType.Cube, board, new Vector3(0, -1f, 1.15f), new Vector3(30f, 6f, 0.1f), Art.Glow(Data.Hex("#ffd23a"), 2.2f), "BoardTitle");

            // 별
            var stars = Fx.Make("Stars", new Vector3(0, 0, 60), 400);
            var sm = stars.main;
            sm.loop = true;
            sm.startLifetime = 100000f;
            sm.startSpeed = 0f;
            sm.startSize = new ParticleSystem.MinMaxCurve(0.6f, 2f);
            sm.startColor = new ParticleSystem.MinMaxGradient(new Color(1, 1, 1, 0.5f), new Color(0.8f, 0.9f, 1f, 1f));
            var ssh = stars.shape;
            ssh.enabled = true;
            ssh.shapeType = ParticleSystemShapeType.Hemisphere;
            ssh.radius = 320f;
            ssh.radiusThickness = 0f;
            stars.emission.SetBursts(new[] { new ParticleSystem.Burst(0f, (short)400) });
            stars.Play();

            // 빛
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Data.Hex("#4a5c9a");
            RenderSettings.ambientEquatorColor = Data.Hex("#2a3466");
            RenderSettings.ambientGroundColor = Data.Hex("#1a2a1e");
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = Data.Hex("#0d1a42");
            RenderSettings.fogStartDistance = 90f;
            RenderSettings.fogEndDistance = 320f;

            var key = new GameObject("StadiumLight").AddComponent<Light>();
            key.transform.SetParent(root, false);
            key.type = LightType.Directional;
            key.color = new Color(1f, 0.96f, 0.9f);
            key.intensity = 1.4f;
            key.shadows = LightShadows.Soft;
            key.shadowStrength = 0.7f;
            key.transform.localRotation = Quaternion.Euler(55f, 200f, 0);

            var fill = new GameObject("FillLight").AddComponent<Light>();
            fill.transform.SetParent(root, false);
            fill.type = LightType.Directional;
            fill.color = Data.Hex("#7a9aff");
            fill.intensity = 0.35f;
            fill.shadows = LightShadows.None;
            fill.transform.localRotation = Quaternion.Euler(35f, 20f, 0);
        }

        public static Vector3 Dir(float deg) => new Vector3(Mathf.Sin(deg * Mathf.Deg2Rad), 0, Mathf.Cos(deg * Mathf.Deg2Rad));

        static void Chalk(Transform root, Vector3 a, Vector3 b, Material m, float w = 0.07f)
        {
            var mid = (a + b) * 0.5f + Vector3.up * 0.045f;
            var len = Vector3.Distance(a, b);
            var g = Art.Prim(PrimitiveType.Cube, root, mid, new Vector3(w, 0.01f, len), m, "Chalk");
            g.transform.localRotation = Quaternion.LookRotation((b - a).normalized, Vector3.up);
        }

        // 블룸(빛 번짐) + 색감
        public static void PostFx(Transform root, Camera cam)
        {
            var data = cam.GetUniversalAdditionalCameraData();
            if (data != null)
            {
                data.renderPostProcessing = true;
                data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            }
            var go = new GameObject("PostFx");
            go.transform.SetParent(root, false);
            var vol = go.AddComponent<Volume>();
            vol.isGlobal = true;
            vol.priority = 10f;
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            var bloom = profile.Add<Bloom>(true);
            bloom.threshold.Override(0.95f);
            bloom.intensity.Override(1.1f);
            bloom.scatter.Override(0.65f);
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.ACES);
            var color = profile.Add<ColorAdjustments>(true);
            color.saturation.Override(15f);
            color.postExposure.Override(0.25f);
            var vig = profile.Add<Vignette>(true);
            vig.intensity.Override(0.3f);
            vol.profile = profile;
        }
    }
}

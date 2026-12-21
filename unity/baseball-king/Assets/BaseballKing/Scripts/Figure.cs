using UnityEngine;

namespace BaseballKing
{
    // 도형으로 만든 3D 야구선수 (투수 / 타자)
    public class Figure : MonoBehaviour
    {
        public Transform upper, armL, armR, legL, legR, batPivot, batTip;
        public Renderer batBody;
        public TrailRenderer batTrail;
        public bool isBatter;

        float swingStart = -10f;
        float releaseTime = -10f;
        public const float SwingDur = 0.32f;

        public static Figure Build(string name, Transform parent, Vector3 pos, float yaw, Color uniform, Color accent, bool batter)
        {
            var root = new GameObject(name);
            root.transform.SetParent(parent, false);
            root.transform.localPosition = pos;
            root.transform.localRotation = Quaternion.Euler(0, yaw, 0);
            var f = root.AddComponent<Figure>();
            f.isBatter = batter;

            var skin = Art.Lit(Data.Hex("#f0c39a"), 0.35f);
            var cloth = Art.Lit(uniform, 0.25f);
            var acc = Art.Lit(accent, 0.55f);
            var dark = Art.Lit(Data.Hex("#1a1f33"), 0.4f);
            var tr = root.transform;

            // 다리
            f.legL = Pivot("legL", tr, new Vector3(-0.12f, 0.95f, 0));
            f.legR = Pivot("legR", tr, new Vector3(0.12f, 0.95f, 0));
            foreach (var leg in new[] { f.legL, f.legR })
            {
                Art.Prim(PrimitiveType.Capsule, leg, new Vector3(0, -0.45f, 0), new Vector3(0.22f, 0.45f, 0.22f), cloth);
                Art.Prim(PrimitiveType.Cube, leg, new Vector3(0, -0.9f, 0.06f), new Vector3(0.18f, 0.1f, 0.3f), dark); // 신발
                Art.Prim(PrimitiveType.Capsule, leg, new Vector3(0, -0.62f, 0), new Vector3(0.2f, 0.12f, 0.2f), acc); // 양말 띠
            }

            // 윗몸 (휘두를 때 같이 돌아가요)
            f.upper = Pivot("upper", tr, new Vector3(0, 0.95f, 0));
            Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(0, 0.02f, 0), new Vector3(0.36f, 0.12f, 0.24f), dark); // 벨트
            Art.Prim(PrimitiveType.Capsule, f.upper, new Vector3(0, 0.34f, 0), new Vector3(0.44f, 0.32f, 0.28f), cloth);
            Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(0, 0.4f, 0.13f), new Vector3(0.06f, 0.3f, 0.02f), acc); // 단추 줄
            Art.Prim(PrimitiveType.Sphere, f.upper, new Vector3(0, 0.8f, 0), new Vector3(0.26f, 0.28f, 0.26f), skin);  // 머리
            if (batter)
            {
                Art.Prim(PrimitiveType.Sphere, f.upper, new Vector3(0, 0.85f, -0.01f), new Vector3(0.3f, 0.26f, 0.31f), Art.Lit(accent, 0.85f)); // 헬멧
                Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(0, 0.79f, 0.15f), new Vector3(0.24f, 0.03f, 0.12f), Art.Lit(accent, 0.85f));
            }
            else
            {
                Art.Prim(PrimitiveType.Sphere, f.upper, new Vector3(0, 0.88f, 0), new Vector3(0.28f, 0.16f, 0.28f), acc); // 모자
                Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(0, 0.84f, 0.15f), new Vector3(0.2f, 0.025f, 0.14f), acc);
            }
            Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(-0.06f, 0.82f, 0.12f), new Vector3(0.05f, 0.03f, 0.02f), dark); // 눈
            Art.Prim(PrimitiveType.Cube, f.upper, new Vector3(0.06f, 0.82f, 0.12f), new Vector3(0.05f, 0.03f, 0.02f), dark);

            // 팔
            f.armL = Pivot("armL", f.upper, new Vector3(-0.26f, 0.58f, 0));
            f.armR = Pivot("armR", f.upper, new Vector3(0.26f, 0.58f, 0));
            foreach (var arm in new[] { f.armL, f.armR })
            {
                Art.Prim(PrimitiveType.Capsule, arm, new Vector3(0, -0.16f, 0), new Vector3(0.14f, 0.16f, 0.14f), acc); // 소매
                Art.Prim(PrimitiveType.Capsule, arm, new Vector3(0, -0.38f, 0), new Vector3(0.1f, 0.16f, 0.1f), skin);
                Art.Prim(PrimitiveType.Sphere, arm, new Vector3(0, -0.56f, 0), new Vector3(0.12f, 0.12f, 0.12f), batter ? dark : skin); // 손(장갑)
            }

            if (batter)
            {
                f.batPivot = Pivot("batPivot", f.upper, new Vector3(0.05f, 0.42f, 0.32f));
                var batRoot = new GameObject("bat").transform;
                batRoot.SetParent(f.batPivot, false);
                Art.Prim(PrimitiveType.Cylinder, batRoot, new Vector3(0, 0.18f, 0), new Vector3(0.035f, 0.2f, 0.035f), dark); // 손잡이
                var body = Art.Prim(PrimitiveType.Cylinder, batRoot, new Vector3(0, 0.62f, 0), new Vector3(0.07f, 0.26f, 0.07f), cloth);
                f.batBody = body.GetComponent<Renderer>();
                f.batTip = new GameObject("tip").transform;
                f.batTip.SetParent(batRoot, false);
                f.batTip.localPosition = new Vector3(0, 0.88f, 0);
                f.batTrail = f.batTip.gameObject.AddComponent<TrailRenderer>();
                f.batTrail.time = 0.15f;
                f.batTrail.minVertexDistance = 0.02f;
                f.batTrail.widthCurve = AnimationCurve.Linear(0, 0.18f, 1, 0f);
                f.batTrail.sharedMaterial = Art.Line;
                f.batTrail.emitting = false;
            }
            else
            {
                // 투수 글러브
                Art.Prim(PrimitiveType.Sphere, f.armL, new Vector3(0, -0.58f, 0.03f), new Vector3(0.2f, 0.22f, 0.12f), Art.Lit(Data.Hex("#8a4a20"), 0.4f));
            }
            f.Pose(0f);
            return f;
        }

        static Transform Pivot(string name, Transform parent, Vector3 pos)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = pos;
            return t;
        }

        public void SetBat(int grade)
        {
            if (batBody == null) return;
            var g = Data.Grades[grade].color;
            Color wood = Data.Hex("#c8915a");
            batBody.sharedMaterial = grade == 0 ? Art.Lit(wood, 0.5f) : Art.Glow(g, 0.6f + grade * 0.5f);
            var grad = new Gradient();
            grad.SetKeys(
                new[] { new GradientColorKey(grade == 0 ? Color.white : g, 0), new GradientColorKey(Color.white, 1) },
                new[] { new GradientAlphaKey(0.8f, 0), new GradientAlphaKey(0f, 1) });
            batTrail.colorGradient = grad;
            batTrail.widthCurve = AnimationCurve.Linear(0, 0.16f + grade * 0.05f, 1, 0f);
        }

        public void Swing() { swingStart = Time.time; }
        public bool Swinging => Time.time - swingStart < SwingDur + 0.35f;
        public void Throw(float release) { releaseTime = release; }

        void Update() { Pose(Time.time); }

        static float Smooth(float a, float b, float t) => Mathf.SmoothStep(0, 1, Mathf.InverseLerp(a, b, t));

        void Pose(float now)
        {
            float breathe = Mathf.Sin(now * 3f) * 0.015f;
            if (isBatter)
            {
                float s = (now - swingStart) / SwingDur;
                float yaw, tilt, lean;
                if (s < 0f || s > 2.2f)
                {
                    // 준비 자세: 배트를 어깨 위로, 살짝 흔들흔들
                    yaw = 55f + Mathf.Sin(now * 2.2f) * 4f;
                    tilt = -30f + Mathf.Sin(now * 2.2f) * 6f;
                    lean = 8f;
                    batTrail.emitting = false;
                }
                else if (s <= 1f)
                {
                    float e = s * s * (3 - 2 * s);
                    yaw = Mathf.Lerp(65f, -115f, e);
                    tilt = Mathf.Lerp(-30f, 95f, Mathf.Min(1f, s * 2.2f));
                    lean = Mathf.Lerp(8f, -6f, e);
                    batTrail.emitting = true;
                }
                else
                {
                    float k = Smooth(1.2f, 2.2f, s);
                    yaw = Mathf.Lerp(-115f, 55f, k);
                    tilt = Mathf.Lerp(95f, -30f, k);
                    lean = Mathf.Lerp(-6f, 8f, k);
                    batTrail.emitting = s < 1.15f;
                }
                upper.localRotation = Quaternion.Euler(lean, yaw, 0);
                upper.localPosition = new Vector3(0, 0.95f + breathe, 0);
                batPivot.localRotation = Quaternion.Euler(tilt, 0, -15f);
                armL.localRotation = Quaternion.Euler(-70f, 20f, 0);
                armR.localRotation = Quaternion.Euler(-60f, -25f, 0);
                legL.localRotation = Quaternion.Euler(0, 0, 10f);
                legR.localRotation = Quaternion.Euler(0, 0, -10f);
            }
            else
            {
                float t = now - releaseTime;
                float arm = 10f, leg = 0f, lean = 0f;
                if (t > -0.75f && t < 0.6f)
                {
                    if (t < -0.15f)
                    {
                        float k = Smooth(-0.75f, -0.15f, t);
                        arm = Mathf.Lerp(10f, 170f, k);
                        leg = -75f * Mathf.Sin(k * Mathf.PI);
                        lean = Mathf.Lerp(0f, -12f, k);
                    }
                    else if (t < 0.05f)
                    {
                        float k = Smooth(-0.15f, 0.05f, t);
                        arm = Mathf.Lerp(170f, -90f, k);
                        lean = Mathf.Lerp(-12f, 25f, k);
                    }
                    else
                    {
                        float k = Smooth(0.05f, 0.6f, t);
                        arm = Mathf.Lerp(-90f, 10f, k);
                        lean = Mathf.Lerp(25f, 0f, k);
                    }
                }
                upper.localRotation = Quaternion.Euler(lean, 0, 0);
                upper.localPosition = new Vector3(0, 0.95f + breathe, 0);
                armR.localRotation = Quaternion.Euler(arm, 0, 8f);
                armL.localRotation = Quaternion.Euler(-40f, 0, -10f);
                legL.localRotation = Quaternion.Euler(leg, 0, 0);
                legR.localRotation = Quaternion.identity;
            }
        }
    }
}

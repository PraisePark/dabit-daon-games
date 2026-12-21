using UnityEngine;

namespace BaseballKing
{
    // 화려한 이펙트(파티클)를 만드는 곳
    public static class Fx
    {
        static readonly Color[] Rainbow =
        {
            Data.Hex("#ff4a4a"), Data.Hex("#ffa63a"), Data.Hex("#ffe23a"),
            Data.Hex("#4ae07a"), Data.Hex("#3aa8ff"), Data.Hex("#b86aff"),
        };

        public static ParticleSystem Make(string name, Vector3 pos, int maxParticles)
        {
            var go = new GameObject(name);
            go.transform.position = pos;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = false;
            main.duration = 1f;
            main.maxParticles = maxParticles;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            var em = ps.emission;
            em.rateOverTime = 0f;
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = Art.Particle;
            return ps;
        }

        static void FadeOut(ParticleSystem ps, Color a, Color b, bool rainbow = false)
        {
            var col = ps.colorOverLifetime;
            col.enabled = true;
            var g = new Gradient();
            g.SetKeys(
                new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(1f, 0.6f), new GradientAlphaKey(0f, 1f) });
            col.color = g;
            var main = ps.main;
            if (rainbow)
            {
                var rg = new Gradient();
                rg.SetKeys(
                    new[]
                    {
                        new GradientColorKey(Rainbow[0], 0f), new GradientColorKey(Rainbow[2], 0.33f),
                        new GradientColorKey(Rainbow[4], 0.66f), new GradientColorKey(Rainbow[5], 1f),
                    },
                    new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(1f, 1f) });
                var mm = new ParticleSystem.MinMaxGradient(rg) { mode = ParticleSystemGradientMode.RandomColor };
                main.startColor = mm;
            }
            else main.startColor = new ParticleSystem.MinMaxGradient(a, b);
        }

        static void Burst(ParticleSystem ps, int count)
        {
            ps.emission.SetBursts(new[] { new ParticleSystem.Burst(0f, (short)count) });
        }

        static void Go(ParticleSystem ps, float life)
        {
            ps.Play();
            Object.Destroy(ps.gameObject, life + 1.5f);
        }

        // 공을 쳤을 때 터지는 불꽃: 등급이 높을수록 크고 많아요
        public static void HitBurst(Vector3 pos, int lv, Color team)
        {
            var gc = Data.Grades[lv].color;
            bool legend = lv >= 4;

            // 1) 하얀 번쩍
            var flash = Make("fx-flash", pos, 1);
            var fm = flash.main;
            fm.startLifetime = 0.18f;
            fm.startSpeed = 0f;
            fm.startSize = 2.2f + lv * 0.5f;
            FadeOut(flash, Color.white, Color.white);
            Burst(flash, 1);
            Go(flash, 0.2f);

            // 2) 불꽃 튀기 (선 모양으로 늘어나요)
            var sp = Make("fx-sparks", pos, 300);
            var sm = sp.main;
            sm.startLifetime = new ParticleSystem.MinMaxCurve(0.35f, 0.7f + lv * 0.1f);
            sm.startSpeed = new ParticleSystem.MinMaxCurve(6f, 14f + lv * 3f);
            sm.startSize = new ParticleSystem.MinMaxCurve(0.08f, 0.16f + lv * 0.02f);
            sm.gravityModifier = 0.6f;
            FadeOut(sp, gc, Color.Lerp(gc, Color.white, 0.6f), legend);
            var sh = sp.shape;
            sh.enabled = true;
            sh.shapeType = ParticleSystemShapeType.Sphere;
            sh.radius = 0.05f;
            var rr = sp.GetComponent<ParticleSystemRenderer>();
            rr.renderMode = ParticleSystemRenderMode.Stretch;
            rr.velocityScale = 0.06f;
            rr.lengthScale = 2f;
            Burst(sp, 30 + lv * 25);
            Go(sp, 1.2f);

            // 3) 퍼지는 고리 (충격파)
            var ring = Make("fx-ring", pos, 12);
            var rm = ring.main;
            rm.startLifetime = 0.45f;
            rm.startSpeed = new ParticleSystem.MinMaxCurve(5f, 8f + lv);
            rm.startSize = new ParticleSystem.MinMaxCurve(0.5f, 0.9f);
            FadeOut(ring, team, gc, legend);
            var rsh = ring.shape;
            rsh.enabled = true;
            rsh.shapeType = ParticleSystemShapeType.Circle;
            rsh.radius = 0.1f;
            rsh.rotation = new Vector3(0, 0, 0);
            Burst(ring, 12);
            var sz = ring.sizeOverLifetime;
            sz.enabled = true;
            sz.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0, 0.4f, 1, 1.6f));
            Go(ring, 0.5f);

            // 4) 레어 이상: 별가루가 둥둥
            if (lv >= 2)
            {
                var st = Make("fx-stars", pos, 120);
                var stm = st.main;
                stm.startLifetime = new ParticleSystem.MinMaxCurve(0.8f, 1.6f);
                stm.startSpeed = new ParticleSystem.MinMaxCurve(1f, 4f);
                stm.startSize = new ParticleSystem.MinMaxCurve(0.15f, 0.35f);
                stm.gravityModifier = -0.15f;
                FadeOut(st, gc, Color.white, legend);
                var ssh = st.shape;
                ssh.enabled = true;
                ssh.shapeType = ParticleSystemShapeType.Sphere;
                ssh.radius = 0.6f;
                Burst(st, 20 + lv * 15);
                Go(st, 1.7f);
            }
        }

        // 홈런 불꽃놀이
        public static void Firework(Vector3 pos, Color c, bool rainbow)
        {
            var ps = Make("fx-firework", pos, 200);
            var m = ps.main;
            m.startLifetime = new ParticleSystem.MinMaxCurve(1.0f, 1.6f);
            m.startSpeed = new ParticleSystem.MinMaxCurve(8f, 14f);
            m.startSize = new ParticleSystem.MinMaxCurve(0.5f, 0.9f);
            m.gravityModifier = 0.25f;
            FadeOut(ps, c, Color.white, rainbow);
            var sh = ps.shape;
            sh.enabled = true;
            sh.shapeType = ParticleSystemShapeType.Sphere;
            sh.radius = 0.2f;
            var tr = ps.trails;
            tr.enabled = true;
            tr.lifetime = 0.25f;
            tr.widthOverTrail = 0.5f;
            var r = ps.GetComponent<ParticleSystemRenderer>();
            r.trailMaterial = Art.Particle;
            Burst(ps, 120);
            Go(ps, 1.7f);
        }

        // 코인 소나기
        public static void Coins(Vector3 pos, int count)
        {
            var ps = Make("fx-coins", pos, 150);
            var m = ps.main;
            m.startLifetime = 1.4f;
            m.startSpeed = new ParticleSystem.MinMaxCurve(3f, 7f);
            m.startSize = new ParticleSystem.MinMaxCurve(0.18f, 0.28f);
            m.gravityModifier = 1.2f;
            FadeOut(ps, Data.Hex("#ffd23a"), Data.Hex("#fff3a0"));
            var sh = ps.shape;
            sh.enabled = true;
            sh.shapeType = ParticleSystemShapeType.Cone;
            sh.angle = 35f;
            sh.radius = 0.1f;
            sh.rotation = new Vector3(-90f, 0f, 0f);
            Burst(ps, Mathf.Clamp(count * 2, 6, 120));
            Go(ps, 1.5f);
        }

        // 헛스윙: 바람 같은 하얀 먼지
        public static void Dust(Vector3 pos)
        {
            var ps = Make("fx-dust", pos, 30);
            var m = ps.main;
            m.startLifetime = 0.6f;
            m.startSpeed = new ParticleSystem.MinMaxCurve(0.5f, 2f);
            m.startSize = new ParticleSystem.MinMaxCurve(0.3f, 0.6f);
            FadeOut(ps, new Color(1, 1, 1, 0.5f), new Color(0.8f, 0.85f, 1f, 0.4f));
            Burst(ps, 14);
            Go(ps, 0.7f);
        }

        // 선수 발밑에서 계속 반짝이는 등급 오라 (레어 이상)
        public static ParticleSystem Aura(Transform parent, int lv)
        {
            var ps = Make("fx-aura", parent.position, 200);
            ps.transform.SetParent(parent, true);
            var m = ps.main;
            m.loop = true;
            m.simulationSpace = ParticleSystemSimulationSpace.Local;
            m.startLifetime = new ParticleSystem.MinMaxCurve(0.8f, 1.4f);
            m.startSpeed = new ParticleSystem.MinMaxCurve(0.6f, 1.4f);
            m.startSize = new ParticleSystem.MinMaxCurve(0.08f, 0.2f);
            m.gravityModifier = -0.1f;
            FadeOut(ps, Data.Grades[lv].color, Color.white, lv >= 4);
            var sh = ps.shape;
            sh.enabled = true;
            sh.shapeType = ParticleSystemShapeType.Circle;
            sh.radius = 0.7f;
            sh.rotation = new Vector3(-90f, 0f, 0f);
            var em = ps.emission;
            em.rateOverTime = 10f + lv * 10f;
            ps.Play();
            return ps;
        }
    }
}

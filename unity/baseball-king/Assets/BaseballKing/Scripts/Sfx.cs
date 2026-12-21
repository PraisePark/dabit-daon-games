using System;
using System.Collections;
using UnityEngine;

namespace BaseballKing
{
    // 효과음을 코드로 만들어요 (소리 파일이 없어도 됨)
    public class Sfx : MonoBehaviour
    {
        public static Sfx I;
        const int SR = 44100;

        AudioSource one, crowd;
        AudioClip crack, crackBig, swoosh, coin, miss, fanfare, click, gacha, cheer;
        float crowdBase = 0.08f;

        void Awake()
        {
            I = this;
            one = gameObject.AddComponent<AudioSource>();
            one.playOnAwake = false;
            crowd = gameObject.AddComponent<AudioSource>();
            crowd.loop = true;
            crowd.volume = crowdBase;

            var rnd = new System.Random(7);
            Func<float> noise = () => (float)rnd.NextDouble() * 2f - 1f;

            crack = Make("crack", 0.25f, t => noise() * Mathf.Exp(-t * 40f) * 0.9f + Sq(t, Mathf.Lerp(1400, 500, t * 4)) * Mathf.Exp(-t * 18f) * 0.35f);
            crackBig = Make("crackBig", 0.45f, t => noise() * Mathf.Exp(-t * 25f) + Sq(t, Mathf.Lerp(900, 250, t * 2)) * Mathf.Exp(-t * 9f) * 0.4f);
            float lp = 0f;
            swoosh = Make("swoosh", 0.22f, t => { lp += (noise() - lp) * (0.05f + t * 0.6f); return lp * Mathf.Sin(Mathf.PI * t / 0.22f) * 1.6f; });
            coin = Make("coin", 0.16f, t => Sq(t, t < 0.06f ? 988 : 1319) * Mathf.Exp(-t * 14f) * 0.25f);
            miss = Make("miss", 0.35f, t => Saw(t, Mathf.Lerp(220, 90, t / 0.35f)) * Mathf.Exp(-t * 6f) * 0.3f);
            fanfare = Make("fanfare", 0.9f, t =>
            {
                float[] notes = { 523, 659, 784, 1047 };
                int i = Mathf.Min(3, (int)(t / 0.12f));
                float lt = t - i * 0.12f;
                return Tri(t, notes[i]) * Mathf.Exp(-lt * (i == 3 ? 3f : 12f)) * 0.35f;
            });
            click = Make("click", 0.06f, t => Sq(t, 660) * Mathf.Exp(-t * 60f) * 0.2f);
            gacha = Make("gacha", 0.6f, t => Tri(t, 400 + t * 1600) * (1 - t / 0.6f) * 0.3f);
            float b = 0f;
            var crowdClip = Make("crowd", 4f, t =>
            {
                b = Mathf.Clamp(b + noise() * 0.03f, -1f, 1f);
                return b * (0.7f + 0.3f * Mathf.Sin(t * 1.3f)) * 0.8f;
            });
            float c2 = 0f;
            cheer = Make("cheer", 2.2f, t =>
            {
                c2 += (noise() - c2) * 0.12f;
                float env = Mathf.Min(1f, t * 6f) * Mathf.Exp(-Mathf.Max(0, t - 0.6f) * 1.6f);
                return c2 * env * 1.4f;
            });

            crowd.clip = crowdClip;
            crowd.Play();
        }

        static float Sq(float t, float f) => Mathf.Sin(2 * Mathf.PI * f * t) > 0 ? 1f : -1f;
        static float Tri(float t, float f) { float p = t * f % 1f; return 4f * Mathf.Abs(p - 0.5f) - 1f; }
        static float Saw(float t, float f) => 2f * (t * f % 1f) - 1f;

        static AudioClip Make(string name, float dur, Func<float, float> f)
        {
            int n = (int)(SR * dur);
            var d = new float[n];
            for (int i = 0; i < n; i++)
            {
                float v = f(i / (float)SR);
                float fade = Mathf.Min(1f, (n - i) / 200f); // 끝 부분 '틱' 소리 방지
                d[i] = Mathf.Clamp(v * fade, -1f, 1f);
            }
            var c = AudioClip.Create(name, n, 1, SR, false);
            c.SetData(d, 0);
            return c;
        }

        void P(AudioClip c, float v = 1f, float pitch = 1f)
        {
            one.pitch = pitch;
            one.PlayOneShot(c, v);
        }

        public void Hit() { P(crack, 1f, UnityEngine.Random.Range(0.95f, 1.08f)); }
        public void HomeRun() { P(crackBig, 1f); StartCoroutine(Later(0.12f, () => P(fanfare, 0.9f))); Cheer(1f); }
        public void Swing() { P(swoosh, 0.6f, UnityEngine.Random.Range(0.9f, 1.1f)); }
        public void Miss() { P(miss, 0.7f); }
        public void Click() { P(click, 0.6f); }
        public void Gacha() { P(gacha, 0.7f); }
        public void Fanfare() { P(fanfare, 0.8f); }

        public void Coins(int n)
        {
            StartCoroutine(CoinRun(Mathf.Min(8, n)));
        }

        IEnumerator CoinRun(int n)
        {
            yield return new WaitForSecondsRealtime(0.25f);
            for (int i = 0; i < n; i++)
            {
                P(coin, 0.5f, 1f + i * 0.04f);
                yield return new WaitForSecondsRealtime(0.06f);
            }
        }

        public void Cheer(float amount)
        {
            P(cheer, 0.6f * amount);
            StartCoroutine(Swell(amount));
        }

        IEnumerator Swell(float amount)
        {
            for (float t = 0; t < 2.5f; t += Time.unscaledDeltaTime)
            {
                crowd.volume = crowdBase + amount * 0.25f * Mathf.Exp(-t * 1.5f);
                yield return null;
            }
            crowd.volume = crowdBase;
        }

        IEnumerator Later(float s, Action a)
        {
            yield return new WaitForSecondsRealtime(s);
            a();
        }
    }
}

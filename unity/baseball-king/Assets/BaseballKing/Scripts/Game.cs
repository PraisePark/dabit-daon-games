using System.Collections;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.SceneManagement;
using UnityEngine.UI;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.UI;
#endif

namespace BaseballKing
{
    // 야구 타격왕 본체: 경기 진행, 판정, 코인, 상점, 카드 뽑기
    public class Game : MonoBehaviour
    {
        // 어떤 장면에서 ▶(Play)를 눌러도 게임이 스스로 만들어져요
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (FindAnyObjectByType<Game>() != null) return;
            new GameObject("야구 타격왕").AddComponent<Game>();
        }

        enum State { Title, Play, Over }

        class Pitch
        {
            public float t0, dur, curve;
            public bool done, next;
            public int res; // 0 진행 중, 1 안타, 2 홈런, 3 헛스윙
            public float resAt;
            public Vector3 pos, vel;
            public bool fenceFx;
        }

        // 정해진 위치
        static readonly Vector3 Contact = new Vector3(0f, 0.95f, 0.45f);
        static readonly Vector3 CamBatPos = new Vector3(0.45f, 1.85f, -4.4f);
        static readonly Vector3 CamBatLook = new Vector3(0f, 1.2f, 12f);

        SaveData sv;
        State state = State.Title;
        Camera cam;
        Figure batter, pitcher;
        ParticleSystem aura;
        Transform ball, ballShadow;
        TrailRenderer ballTrail;
        LineRenderer ringOuter, ringInner;
        Transform ringRoot;

        // 경기
        int balls, thrown, combo, coinsThisGame, hrCount, hitCount;
        float lastSwing = -10f, shake;
        Pitch pitch;
        Vector3 camLook, camPos;
        float camBlend; // 0 = 타석 시점, 1 = 공 따라가기
        float titleBlend = 1f;
        bool hitStopping;

        // UI
        Canvas canvas;
        RectTransform hudRoot, titleRoot, modalRoot, modalBody, myCardSlot, fxLayer;
        Text coinText, ballsText, comboText, hintText, modalTitle;
        Image comboChip, flash;
        bool paused;

        void Start()
        {
            Application.targetFrameRate = 60;
            sv = SaveData.Load();
            UIKit.LoadFonts();

            // 원래 장면에 있던 카메라·빛·볼륨은 꺼요 (이 게임이 직접 만들어요)
            foreach (var c in FindObjectsByType<Camera>(FindObjectsSortMode.None)) c.gameObject.SetActive(false);
            foreach (var l in FindObjectsByType<Light>(FindObjectsSortMode.None)) l.gameObject.SetActive(false);
            foreach (var v in FindObjectsByType<UnityEngine.Rendering.Volume>(FindObjectsSortMode.None)) v.enabled = false;

            var world = new GameObject("World").transform;
            Stadium.Build(world);

            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Data.Hex("#0a1438");
            cam.fieldOfView = 52f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 600f;
            camGo.AddComponent<AudioListener>();
            Stadium.PostFx(world, cam);

            gameObject.AddComponent<Sfx>();

            pitcher = Figure.Build("Pitcher", world, new Vector3(0, 0.2f, Stadium.MoundZ), 180f, Data.Hex("#2a3466"), Data.Hex("#e8ecf8"), false);
            BuildBatter();
            BuildBall(world);
            BuildRing(world);

            BuildUI();
            ShowTitle();
            camPos = CamBatPos;
            camLook = CamBatLook;
        }

        // ---------- 3D 만들기 ----------
        void BuildBatter()
        {
            if (batter != null) Destroy(batter.gameObject);
            var p = Data.Player(sv.player);
            batter = Figure.Build("Batter", null, new Vector3(-0.95f, 0, 0.1f), 90f, Data.Hex("#f2f4fa"), p.team, true);
            batter.SetBat(sv.bat);
            if (aura != null) Destroy(aura.gameObject);
            aura = null;
            if (sv.MyLv >= 2) aura = Fx.Aura(batter.transform, sv.MyLv);
        }

        void BuildBall(Transform world)
        {
            var b = Art.Prim(PrimitiveType.Sphere, world, new Vector3(0, -10, 0), Vector3.one * 0.15f, Art.Glow(Color.white, 0.6f), "Ball");
            ball = b.transform;
            Art.Prim(PrimitiveType.Cube, ball, new Vector3(0, 0, 0), new Vector3(1.02f, 0.08f, 0.5f), Art.Glow(Data.Hex("#e02a2a"), 0.8f), "Seam");
            ballTrail = b.AddComponent<TrailRenderer>();
            ballTrail.time = 0.18f;
            ballTrail.widthCurve = AnimationCurve.Linear(0, 0.12f, 1, 0f);
            ballTrail.sharedMaterial = Art.Line;
            var g = new Gradient();
            g.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Data.Hex("#9fd0ff"), 1) },
                new[] { new GradientAlphaKey(0.7f, 0), new GradientAlphaKey(0f, 1) });
            ballTrail.colorGradient = g;

            var sh = GameObject.CreatePrimitive(PrimitiveType.Quad);
            Destroy(sh.GetComponent<Collider>());
            sh.name = "BallShadow";
            sh.transform.SetParent(world, false);
            sh.transform.localRotation = Quaternion.Euler(90, 0, 0);
            sh.transform.localScale = Vector3.one * 0.35f;
            sh.GetComponent<Renderer>().sharedMaterial = new Material(Art.Particle) { color = new Color(0, 0, 0, 0.5f) };
            ballShadow = sh.transform;
            HideBall();
        }

        void HideBall()
        {
            ball.position = new Vector3(0, -10, 0);
            ballShadow.position = new Vector3(0, -10, 0);
            ballTrail.Clear();
        }

        LineRenderer Circle(string name, float width)
        {
            var go = new GameObject(name);
            go.transform.SetParent(ringRoot, false);
            var lr = go.AddComponent<LineRenderer>();
            lr.useWorldSpace = false;
            lr.loop = true;
            lr.positionCount = 48;
            lr.widthMultiplier = width;
            lr.sharedMaterial = Art.Line;
            lr.numCapVertices = 2;
            SetRadius(lr, 1f);
            return lr;
        }

        static void SetRadius(LineRenderer lr, float r)
        {
            for (int i = 0; i < lr.positionCount; i++)
            {
                float a = i / (float)lr.positionCount * Mathf.PI * 2f;
                lr.SetPosition(i, new Vector3(Mathf.Cos(a) * r, Mathf.Sin(a) * r, 0));
            }
        }

        void BuildRing(Transform world)
        {
            ringRoot = new GameObject("TimingRing").transform;
            ringRoot.SetParent(world, false);
            ringRoot.position = Contact;
            ringInner = Circle("Inner", 0.035f);
            SetRadius(ringInner, 0.24f);
            ringOuter = Circle("Outer", 0.05f);
            ringRoot.gameObject.SetActive(false);
        }

        // ---------- UI 만들기 ----------
        void BuildUI()
        {
            if (FindAnyObjectByType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem").AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
                es.gameObject.AddComponent<InputSystemUIInputModule>();
#else
                es.gameObject.AddComponent<StandaloneInputModule>();
#endif
            }

            var cgo = new GameObject("Canvas");
            canvas = cgo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 10;
            var scaler = cgo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.matchWidthOrHeight = 0.5f;
            cgo.AddComponent<GraphicRaycaster>();
            var root = (RectTransform)cgo.transform;

            // 화면 터치 = 스윙
            var pad = UIKit.Panel(root, new Color(0, 0, 0, 0), "SwingPad", false);
            pad.rectTransform.Fill();
            pad.gameObject.AddComponent<SwingPad>().onDown = Swing;

            // HUD
            hudRoot = UIKit.Rect("HUD", root).Fill();
            var chips = UIKit.Row(hudRoot, 14, TextAnchor.UpperLeft);
            ((RectTransform)chips.transform).Place(new Vector2(0, 1), new Vector2(1, 1), new Vector2(24, -100), new Vector2(-24, -20));
            coinText = Chip(chips.transform, "", UIKit.Gold, true);
            ballsText = Chip(chips.transform, "", Color.white, false);
            comboText = Chip(chips.transform, "", Data.Hex("#ff8a5a"), false);
            comboChip = comboText.transform.parent.GetComponent<Image>();
            var menuBtn = UIKit.Btn(hudRoot, "메뉴", UIKit.Gray, OpenPauseMenu, 30, 150, 70);
            ((RectTransform)menuBtn.transform).At(new Vector2(1, 1), new Vector2(-24, -22), new Vector2(150, 70));
            myCardSlot = UIKit.Rect("MyCard", hudRoot).At(new Vector2(0, 0), new Vector2(24, 24), new Vector2(170, 265));
            hintText = UIKit.Label(hudRoot, "공이 노란 동그라미에 쏙 들어올 때 화면을 터치! (스페이스바도 돼요)", 40, Color.white).Outlined();
            hintText.rectTransform.Place(new Vector2(0.15f, 0.12f), new Vector2(0.85f, 0.22f), Vector2.zero, Vector2.zero);

            fxLayer = UIKit.Rect("FxLayer", root).Fill();
            flash = UIKit.Panel(root, new Color(1, 1, 1, 0), "Flash", false);
            flash.rectTransform.Fill();
            flash.raycastTarget = false;

            // 제목 화면
            titleRoot = UIKit.Rect("Title", root).Fill();
            var tbg = UIKit.Panel(titleRoot, new Color(0.04f, 0.07f, 0.19f, 0.55f), "Dim", false);
            tbg.rectTransform.Fill();
            var tcol = UIKit.Col(titleRoot, 26, TextAnchor.MiddleCenter);
            ((RectTransform)tcol.transform).Fill(40);
            var h1 = UIKit.Label(tcol.transform, "야구 <color=#ffd23a>타격왕</color>", 150, Color.white).Outlined(6);
            h1.Size(-1, 170);
            var cardsRow = UIKit.Row(tcol.transform, 22);
            UIKit.Card(cardsRow.transform, "A", 2, 200);
            UIKit.Card(cardsRow.transform, "B", 4, 230);
            UIKit.Card(cardsRow.transform, "C", 3, 200);
            var desc = UIKit.Label(tcol.transform, "공이 날아오면 화면을 터치해서 배트를 휘둘러요. 딱 맞으면 코인!\n코인으로 배트를 사고 선수 카드를 뽑아 강화해요.", 34, Data.Hex("#dfe6ff"), false).Outlined(2);
            desc.Size(1300, 110);
            var trow = UIKit.Row(tcol.transform, 22);
            UIKit.Btn(trow.transform, "경기 시작", UIKit.Gold, StartGame, 40, 300, 96);
            UIKit.Btn(trow.transform, "상점", UIKit.Sky, () => ShowShop(), 40, 220, 96);
            UIKit.Btn(trow.transform, "내 카드", UIKit.Sky, () => ShowCards(), 40, 220, 96);

            // 팝업 창
            modalRoot = UIKit.Rect("Modal", root).Fill();
            var dim = UIKit.Panel(modalRoot, new Color(0.02f, 0.04f, 0.12f, 0.88f), "Dim", false);
            dim.rectTransform.Fill();
            var win = UIKit.Panel(modalRoot, UIKit.PanelCol, "Window");
            win.rectTransform.At(new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(1560, 970));
            var wo = win.gameObject.AddComponent<Outline>();
            wo.effectColor = Data.Hex("#2a3c80");
            wo.effectDistance = new Vector2(4, -4);
            var wcol = UIKit.Col(win.transform, 16, TextAnchor.UpperCenter);
            ((RectTransform)wcol.transform).Fill(36);
            wcol.childForceExpandWidth = true;
            modalTitle = UIKit.Label(wcol.transform, "", 60, UIKit.Gold, true, TextAnchor.MiddleLeft);
            modalTitle.Size(-1, 72);
            var body = UIKit.Col(wcol.transform, 18, TextAnchor.UpperCenter);
            body.childForceExpandWidth = true;
            modalBody = (RectTransform)body.transform;
            modalBody.gameObject.AddComponent<LayoutElement>().flexibleHeight = 1;
            modalRoot.gameObject.SetActive(false);

            RefreshHud();
        }

        Text Chip(Transform parent, string s, Color c, bool coin)
        {
            var img = UIKit.Panel(parent, new Color(0.02f, 0.04f, 0.12f, 0.72f), "Chip");
            var row = img.gameObject.AddComponent<HorizontalLayoutGroup>();
            row.padding = new RectOffset(22, 26, 8, 8);
            row.spacing = 10;
            row.childAlignment = TextAnchor.MiddleLeft;
            row.childControlWidth = true;
            row.childControlHeight = true;
            row.childForceExpandWidth = false;
            if (coin)
            {
                var icon = UIKit.Rect("Coin", img.transform).gameObject.AddComponent<RawImage>();
                icon.texture = Resources.Load<Texture2D>("Images/coin");
                icon.Size(54, 54);
            }
            var t = UIKit.Label(img.transform, s, 40, c);
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            img.Size(-1, 72);
            return t;
        }

        void RefreshHud()
        {
            coinText.text = sv.coin + " 코인";
            ballsText.text = "남은 공 " + (state == State.Play ? balls : Data.BallsPerGame);
            bool showCombo = state == State.Play && combo > 1;
            comboChip.gameObject.SetActive(showCombo);
            comboText.text = combo + " 연속 안타!";
            foreach (Transform c in myCardSlot) Destroy(c.gameObject);
            var card = UIKit.Card(myCardSlot, sv.player, sv.MyLv, 170);
            card.At(new Vector2(0, 0), Vector2.zero, card.sizeDelta);
            hudRoot.gameObject.SetActive(state != State.Title);
        }

        // ---------- 화면 전환 ----------
        void ShowTitle()
        {
            state = State.Title;
            titleRoot.gameObject.SetActive(true);
            HideBall();
            ringRoot.gameObject.SetActive(false);
            RefreshHud();
        }

        void StartGame()
        {
            CloseModal();
            titleRoot.gameObject.SetActive(false);
            state = State.Play;
            balls = Data.BallsPerGame;
            thrown = combo = coinsThisGame = hrCount = hitCount = 0;
            hintText.gameObject.SetActive(true);
            RefreshHud();
            NewPitch(1.4f);
        }

        void NewPitch(float delay)
        {
            int spd = sv.MyStats[2];
            float baseMs = 1300f - Mathf.Min(500f, thrown * 35f) + spd * 2.5f; // 스피드가 높으면 공이 잘 보여요
            pitch = new Pitch
            {
                t0 = Time.time + delay + Random.Range(0f, 0.7f),
                dur = baseMs * Random.Range(0.8f, 1.2f) / 1000f,
                curve = Random.Range(-0.45f, 0.45f),
            };
            pitcher.Throw(pitch.t0);
            thrown++;
        }

        Vector3 Release => pitcher.transform.position + new Vector3(-0.35f, 2.0f, -0.6f);

        Vector3 BallPath(float t)
        {
            var p = Vector3.LerpUnclamped(Release, Contact, t);
            float k = Mathf.Clamp01(t);
            p.x += Mathf.Sin(k * Mathf.PI) * pitch.curve;
            p.y += 4f * k * (1f - k) * 0.35f;
            return p;
        }

        // ---------- 스윙과 판정 ----------
        void Swing()
        {
            if (state != State.Play || paused) return;
            if (Time.time - lastSwing < 0.35f) return;
            lastSwing = Time.time;
            batter.Swing();
            Sfx.I.Swing();
            hintText.gameObject.SetActive(false);

            var b = pitch;
            if (b == null || b.done || Time.time < b.t0) return;
            float t = (Time.time - b.t0) / b.dur;
            float errMs = Mathf.Abs(1f - t) * b.dur * 1000f;
            var s = sv.MyStats;
            int pw = s[0], acc = s[1], luck = s[3];
            int lv = sv.MyLv;
            float good = 90f + acc * 0.9f + Data.BatWindowMs[sv.bat];
            float perfect = good * 0.38f;
            if (errMs > good) return; // 너무 빠르거나 늦으면 그냥 헛손질 (공은 계속 와요)

            bool hr = errMs < perfect;
            b.done = true;
            b.res = hr ? 2 : 1;
            b.resAt = Time.time;
            b.pos = Contact;
            float ang = Random.Range(-38f, 38f);
            float elev = hr ? Random.Range(30f, 38f) : Random.Range(8f, 22f);
            float spd = hr ? Random.Range(36f, 42f) : Random.Range(18f, 27f);
            b.vel = Quaternion.Euler(-elev, ang, 0) * Vector3.forward * spd;

            int coin = Mathf.RoundToInt((hr ? 10 : 3) * (1f + pw / 100f) * Data.BatCoinMul[sv.bat] * (1f + combo * 0.1f));
            bool lucky = Random.value < luck / 250f;
            if (lucky) coin *= 2;
            combo++;
            hitCount++;
            if (hr) hrCount++;
            coinsThisGame += coin;
            sv.coin += coin;
            sv.Save();

            var team = Data.Player(sv.player).team;
            Fx.HitBurst(Contact, lv, team);
            Fx.Coins(Contact + Vector3.up * 0.3f, coin);
            if (hr) { Sfx.I.HomeRun(); shake = 0.35f; StartCoroutine(HitStop(0.08f)); Flash(Data.Grades[lv].color, 0.55f); }
            else { Sfx.I.Hit(); Sfx.I.Cheer(0.35f); shake = 0.15f; StartCoroutine(HitStop(0.045f)); Flash(Color.white, 0.25f); }
            Sfx.I.Coins(coin);
            Pop(hr ? "홈런!" : "안타!", hr ? UIKit.Gold : Color.white, hr ? 190 : 150);
            FloatCoin("+" + coin + (lucky ? " 행운 2배!" : ""));
            RefreshHud();
        }

        void MissBall()
        {
            pitch.done = true;
            pitch.res = 3;
            pitch.resAt = Time.time;
            combo = 0;
            Sfx.I.Miss();
            Fx.Dust(Contact + Vector3.back * 0.6f);
            Pop("헛스윙!", Data.Hex("#9fc8ff"), 130);
            shake = 0.08f;
            RefreshHud();
        }

        void NextOrEnd()
        {
            balls--;
            HideBall();
            RefreshHud();
            if (balls <= 0)
            {
                state = State.Over;
                ringRoot.gameObject.SetActive(false);
                StartCoroutine(Later(0.8f, ShowResults));
            }
            else NewPitch(0.6f);
        }

        IEnumerator HitStop(float sec)
        {
            if (hitStopping) yield break;
            hitStopping = true;
            Time.timeScale = 0.05f;
            yield return new WaitForSecondsRealtime(sec);
            if (!paused) Time.timeScale = 1f;
            hitStopping = false;
        }

        IEnumerator Later(float s, System.Action a)
        {
            yield return new WaitForSeconds(s);
            a();
        }

        // ---------- 매 프레임 ----------
        void Update()
        {
#if ENABLE_INPUT_SYSTEM
            bool space = Keyboard.current != null && Keyboard.current.spaceKey.wasPressedThisFrame;
#else
            bool space = Input.GetKeyDown(KeyCode.Space);
#endif
            if (space && !modalRoot.gameObject.activeSelf) Swing();

            if (state == State.Play && pitch != null && !paused) UpdatePitch();
            UpdateCamera();
        }

        void UpdatePitch()
        {
            var b = pitch;
            float now = Time.time;
            if (b.res == 0)
            {
                float t = (now - b.t0) / b.dur;
                if (t < 0f)
                {
                    HideBall();
                    ringRoot.gameObject.SetActive(false);
                    return;
                }
                var p = BallPath(t);
                ball.position = p;
                ball.Rotate(900f * Time.deltaTime, 0, 0);
                ballShadow.position = new Vector3(p.x, 0.05f, p.z);

                ringRoot.gameObject.SetActive(t < 1.15f);
                ringRoot.rotation = Quaternion.LookRotation(ringRoot.position - cam.transform.position);
                float near = Mathf.Clamp01(1f - Mathf.Abs(1f - t) * 4f);
                SetRadius(ringOuter, 0.24f + Mathf.Max(0f, 1f - t) * 1.3f);
                var oc = Color.Lerp(new Color(1f, 1f, 1f, 0.55f), UIKit.Gold, near);
                ringOuter.startColor = ringOuter.endColor = oc;
                var ic = Color.Lerp(new Color(1f, 0.82f, 0.23f, 0.6f), Color.white, near);
                ringInner.startColor = ringInner.endColor = ic;
                ringInner.widthMultiplier = 0.035f + near * 0.04f;

                if (t > 1.25f) MissBall();
            }
            else if (b.res == 1 || b.res == 2)
            {
                ringRoot.gameObject.SetActive(false);
                float dt = Time.deltaTime;
                b.vel += Physics.gravity * dt;
                b.pos += b.vel * dt;
                if (b.pos.y < 0.075f && b.vel.y < 0)
                {
                    b.pos.y = 0.075f;
                    b.vel = new Vector3(b.vel.x * 0.6f, -b.vel.y * 0.35f, b.vel.z * 0.6f);
                }
                ball.position = b.pos;
                ball.Rotate(1500f * dt, 0, 0);
                ballShadow.position = new Vector3(b.pos.x, 0.05f, b.pos.z);

                if (b.res == 2 && !b.fenceFx && now - b.resAt > 0.7f)
                {
                    b.fenceFx = true;
                    StartCoroutine(Fireworks(sv.MyLv));
                }
                float wait = b.res == 2 ? 3.4f : 2.2f;
                if (now - b.resAt > wait && !b.next) { b.next = true; NextOrEnd(); }
            }
            else
            {
                float t = (now - b.t0) / b.dur;
                var p = BallPath(t);
                ball.position = p;
                ballShadow.position = new Vector3(p.x, 0.05f, p.z);
                ringRoot.gameObject.SetActive(false);
                if (now - b.resAt > 0.8f && !b.next) { b.next = true; NextOrEnd(); }
            }
        }

        IEnumerator Fireworks(int lv)
        {
            int n = 3 + lv;
            for (int i = 0; i < n; i++)
            {
                var pos = Stadium.Dir(Random.Range(-40f, 40f)) * Random.Range(55f, 80f) + Vector3.up * Random.Range(28f, 45f);
                var c = Data.Grades[Random.Range(Mathf.Max(0, lv - 1), lv + 1)].color;
                Fx.Firework(pos, Color.Lerp(c, Color.white, 0.2f), lv >= 4);
                yield return new WaitForSeconds(0.28f);
            }
        }

        void UpdateCamera()
        {
            float dt = Time.unscaledDeltaTime;
            Vector3 wantPos, wantLook;
            if (state == State.Title)
            {
                float a = Time.unscaledTime * 0.08f;
                wantPos = new Vector3(Mathf.Sin(a) * 38f, 16f, 22f - Mathf.Cos(a) * 38f);
                wantLook = new Vector3(0, 2f, 22f);
                titleBlend = Mathf.MoveTowards(titleBlend, 1f, dt);
            }
            else
            {
                bool follow = pitch != null && (pitch.res == 1 || pitch.res == 2) && state == State.Play;
                camBlend = Mathf.MoveTowards(camBlend, follow ? 1f : 0f, dt * (follow ? 1.6f : 1.2f));
                float e = camBlend * camBlend * (3 - 2 * camBlend);
                var followLook = follow ? pitch.pos : CamBatLook;
                wantLook = Vector3.Lerp(CamBatLook, followLook, e);
                wantPos = Vector3.Lerp(CamBatPos, CamBatPos + new Vector3(0, 2.2f, -2.5f), e);
                titleBlend = Mathf.MoveTowards(titleBlend, 0f, dt * 0.8f);
            }
            float k = 1f - Mathf.Exp(-dt * (state == State.Title ? 1.5f : 6f));
            camPos = Vector3.Lerp(camPos, wantPos, k);
            camLook = Vector3.Lerp(camLook, wantLook, k);
            var shakeOff = Random.insideUnitSphere * shake;
            shake = Mathf.MoveTowards(shake, 0f, dt * 1.2f);
            cam.transform.position = camPos + shakeOff;
            cam.transform.rotation = Quaternion.LookRotation(camLook - camPos);
        }

        // ---------- 화면 효과 ----------
        void Flash(Color c, float a)
        {
            StartCoroutine(UIKit.Tween(0.25f, t => flash.color = new Color(c.r, c.g, c.b, a * (1f - UIKit.OutCubic(t)))));
        }

        void Pop(string s, Color c, int size)
        {
            var t = UIKit.Label(fxLayer, s, size, c).Outlined(7);
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            var r = t.rectTransform;
            r.At(new Vector2(0.5f, 0.62f), Vector2.zero, new Vector2(1200, 260));
            StartCoroutine(PopRun(t));
        }

        IEnumerator PopRun(Text t)
        {
            var r = t.rectTransform;
            var c = t.color;
            yield return UIKit.Tween(1.1f, k =>
            {
                float s = k < 0.3f ? Mathf.Lerp(0.3f, 1.15f, UIKit.OutBack(k / 0.3f)) : Mathf.Lerp(1.15f, 1f, (k - 0.3f) / 0.7f);
                r.localScale = Vector3.one * s;
                r.anchoredPosition = new Vector2(0, k > 0.5f ? (k - 0.5f) * 220f : 0f);
                t.color = new Color(c.r, c.g, c.b, k > 0.6f ? 1f - (k - 0.6f) / 0.4f : 1f);
            });
            Destroy(t.gameObject);
        }

        void FloatCoin(string s)
        {
            var t = UIKit.Label(fxLayer, s + " 코인", 48, UIKit.Gold).Outlined(4);
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            var r = t.rectTransform;
            r.At(new Vector2(0, 1), new Vector2(60, -110), new Vector2(600, 70));
            t.alignment = TextAnchor.MiddleLeft;
            var c = t.color;
            StartCoroutine(UIKit.Tween(1.2f, k =>
            {
                r.anchoredPosition = new Vector2(60, -110 - k * 60f);
                t.color = new Color(c.r, c.g, c.b, 1f - k * k);
            }));
            Destroy(t.gameObject, 1.3f);
        }

        // ---------- 팝업 창들 ----------
        void OpenModal(string title)
        {
            modalTitle.text = title;
            foreach (Transform c in modalBody) Destroy(c.gameObject);
            modalRoot.gameObject.SetActive(true);
            if (state == State.Play) { paused = true; Time.timeScale = 0f; }
        }

        void CloseModal()
        {
            modalRoot.gameObject.SetActive(false);
            if (paused) { paused = false; Time.timeScale = 1f; }
        }

        void CloseToHome()
        {
            CloseModal();
            if (state != State.Play) ShowTitle();
        }

        void OpenPauseMenu()
        {
            OpenModal("메뉴");
            var row = UIKit.Row(modalBody, 22);
            UIKit.Btn(row.transform, "처음부터 경기", UIKit.Gold, StartGame, 36, 320);
            UIKit.Btn(row.transform, "상점", UIKit.Sky, () => ShowShop(), 36);
            UIKit.Btn(row.transform, "내 카드", UIKit.Sky, () => ShowCards(), 36);
            UIKit.Btn(row.transform, state == State.Play ? "계속하기" : "닫기", UIKit.Gray, CloseToHome, 36);
            UIKit.Btn(modalBody, "제목 화면으로", UIKit.Gray, () => { CloseModal(); ShowTitle(); }, 30, 300, 70);
            UIKit.Label(modalBody, "최고 기록 " + sv.best + " 코인", 34, UIKit.Sub, false).Size(-1, 60);
        }

        void ShowResults()
        {
            bool best = coinsThisGame > sv.best;
            if (best) { sv.best = coinsThisGame; sv.Save(); Sfx.I.Fanfare(); }
            OpenModal("경기 끝!");
            UIKit.Label(modalBody, "모은 코인", 40, Color.white, false).Size(-1, 60);
            UIKit.Label(modalBody, coinsThisGame.ToString(), 140, UIKit.Gold).Outlined(4).Size(-1, 170);
            UIKit.Label(modalBody, "홈런 " + hrCount + "개 · 안타 " + (hitCount - hrCount) + "개 · 헛스윙 " + (Data.BallsPerGame - hitCount) + "개" + (best ? " · 최고 기록!" : ""), 38, Data.Hex("#dfe6ff"), false).Size(-1, 70);
            var row = UIKit.Row(modalBody, 22);
            UIKit.Btn(row.transform, "한 판 더", UIKit.Gold, StartGame, 38, 280);
            UIKit.Btn(row.transform, "상점", UIKit.Sky, () => ShowShop(), 38);
            UIKit.Btn(row.transform, "내 카드", UIKit.Sky, () => ShowCards(), 38);
            UIKit.Btn(row.transform, "제목 화면", UIKit.Gray, () => { CloseModal(); ShowTitle(); }, 38);
        }

        void ShowShop()
        {
            OpenModal("상점");
            UIKit.Label(modalBody, "지금 <color=#ffd23a>" + sv.coin + " 코인</color>", 40, Color.white, true, TextAnchor.MiddleLeft).Size(-1, 56);

            UIKit.Label(modalBody, "선수 카드 뽑기", 40, Color.white, true, TextAnchor.MiddleLeft).Size(-1, 50);
            var drow = UIKit.Row(modalBody, 22, TextAnchor.MiddleLeft);
            var db = UIKit.Btn(drow.transform, "카드 1장 뽑기 · " + Data.DrawPrice + "코인", UIKit.Gold, DrawCard, 34, 440);
            db.interactable = sv.coin >= Data.DrawPrice;
            UIKit.Label(drow.transform, "일반 50% · 히어로 25% · 레어 15% · 프로 7% · 전설 3%\n같은 선수가 더 높은 등급으로 나오면 강화돼요.", 28, UIKit.Sub, false, TextAnchor.MiddleLeft).Size(820, 84);

            UIKit.Label(modalBody, "배트 스킨", 40, Color.white, true, TextAnchor.MiddleLeft).Size(-1, 50);
            var brow = UIKit.Row(modalBody, 18);
            for (int i = 0; i < 5; i++)
            {
                int idx = i;
                var g = Data.Grades[i];
                var item = UIKit.Panel(brow.transform, Data.Hex("#0e1840"), "Bat" + i);
                var o = item.gameObject.AddComponent<Outline>();
                o.effectColor = g.color;
                o.effectDistance = new Vector2(3, -3);
                item.Size(250, 340);
                var col = UIKit.Col(item.transform, 6, TextAnchor.UpperCenter);
                ((RectTransform)col.transform).Fill(12);
                var pic = UIKit.Rect("Pic", col.transform).gameObject.AddComponent<RawImage>();
                pic.texture = Resources.Load<Texture2D>("Images/bat_" + g.id);
                pic.Size(120, 120);
                UIKit.Label(col.transform, g.name + " 배트", 32, g.color).Size(-1, 40);
                UIKit.Label(col.transform, Data.BatDesc[i], 24, UIKit.Sub, false).Size(220, 66);
                bool own = sv.bats.Contains(i);
                if (own && sv.bat == i)
                {
                    UIKit.Btn(col.transform, "사용 중", UIKit.Gray, null, 28, 220, 66).interactable = false;
                }
                else if (own)
                {
                    UIKit.Btn(col.transform, "사용하기", UIKit.Sky, () => { sv.bat = idx; sv.Save(); batter.SetBat(idx); ShowShop(); }, 28, 220, 66);
                }
                else
                {
                    var bb = UIKit.Btn(col.transform, Data.BatPrice[i] + "코인", UIKit.Gold, () => BuyBat(idx), 28, 220, 66);
                    bb.interactable = sv.coin >= Data.BatPrice[i];
                }
            }
            UIKit.Btn(modalBody, state == State.Play ? "경기로 돌아가기" : "닫기", UIKit.Gray, CloseToHome, 32, 320, 72);
        }

        void BuyBat(int i)
        {
            if (sv.coin < Data.BatPrice[i]) return;
            sv.coin -= Data.BatPrice[i];
            sv.bats.Add(i);
            sv.bat = i;
            sv.Save();
            batter.SetBat(i);
            Sfx.I.Fanfare();
            RefreshHud();
            ShowShop();
        }

        void ShowCards()
        {
            OpenModal("내 카드");
            UIKit.Label(modalBody, "함께 칠 선수를 골라요. 카드를 뽑으면 더 높은 등급으로 강화돼요.", 32, UIKit.Sub, false, TextAnchor.MiddleLeft).Size(-1, 50);
            var row = UIKit.Row(modalBody, 26);
            foreach (var p in Data.Players)
            {
                var pid = p.id;
                int lv = sv.GetLv(pid);
                var col = UIKit.Col(row.transform, 8, TextAnchor.UpperCenter);
                if (lv < 0)
                {
                    UIKit.Card(col.transform, pid, 0, 230, true);
                    UIKit.Label(col.transform, " ", 24, UIKit.Sub, false).Size(240, 70);
                    continue;
                }
                var card = UIKit.Card(col.transform, pid, lv, 230);
                if (sv.player == pid)
                {
                    var sel = UIKit.Panel(card, new Color(1, 0.3f, 0.23f, 0f), "Selected");
                    sel.rectTransform.Fill(-10);
                    var so = sel.gameObject.AddComponent<Outline>();
                    so.effectColor = Data.Hex("#ff4a3a");
                    so.effectDistance = new Vector2(5, -5);
                    sel.raycastTarget = false;
                }
                var s = sv.Stats(pid);
                UIKit.Label(col.transform, "파워 " + s[0] + " · 정확 " + s[1] + "\n스피드 " + s[2] + " · 행운 " + s[3], 24, UIKit.Sub, false).Size(240, 70);
                var btn = UIKit.Btn(col.transform, sv.player == pid ? "선택됨" : "고르기", sv.player == pid ? UIKit.Gray : UIKit.Sky, () =>
                {
                    sv.player = pid;
                    sv.Save();
                    BuildBatter();
                    RefreshHud();
                    ShowCards();
                }, 28, 200, 64);
                btn.interactable = sv.player != pid;
            }
            UIKit.Btn(modalBody, state == State.Play ? "경기로 돌아가기" : "닫기", UIKit.Gray, CloseToHome, 32, 320, 72);
        }

        void DrawCard()
        {
            if (sv.coin < Data.DrawPrice) return;
            sv.coin -= Data.DrawPrice;
            float r = Random.value * 100f;
            int lv = 0;
            for (int i = 0; i < 5; i++)
            {
                r -= Data.Grades[i].weight;
                if (r < 0) { lv = i; break; }
            }
            var p = Data.Players[Random.Range(0, 4)]; // 노바(E)는 그림이 생기면 추가
            int had = sv.GetLv(p.id);
            string msg;
            if (had < 0) { sv.SetLv(p.id, lv); msg = "새 선수가 들어왔어요!"; }
            else if (lv > had) { sv.SetLv(p.id, lv); msg = "강화 성공! 등급이 올랐어요!"; }
            else { int back = 20 + lv * 10; sv.coin += back; msg = "이미 가진 카드라 코인 " + back + "개로 바꿨어요."; }
            sv.Save();
            if (p.id == sv.player) BuildBatter();
            RefreshHud();

            OpenModal("카드 뽑기");
            var stage = UIKit.Rect("Stage", modalBody);
            stage.Size(-1, 470);
            var g = Data.Grades[lv];
            // 빛줄기
            var rays = UIKit.Rect("Rays", stage).At(new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(10, 10));
            rays.gameObject.AddComponent<Spin>().speed = 30f + lv * 20f;
            int nRays = 8 + lv * 2;
            for (int i = 0; i < nRays; i++)
            {
                var ray = UIKit.Panel(rays, new Color(g.color.r, g.color.g, g.color.b, 0.18f + lv * 0.05f), "Ray", false);
                ray.rectTransform.At(new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(40, 620));
                ray.rectTransform.pivot = new Vector2(0.5f, 0.5f);
                ray.rectTransform.anchoredPosition = Vector2.zero;
                ray.rectTransform.localRotation = Quaternion.Euler(0, 0, i * 180f / nRays);
                ray.raycastTarget = false;
            }
            var holder = UIKit.Rect("Holder", stage).At(new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(280, 436));
            var card = UIKit.Card(holder, p.id, lv, 280);
            card.At(new Vector2(0.5f, 0.5f), Vector2.zero, card.sizeDelta);
            StartCoroutine(UIKit.Tween(0.7f, k =>
            {
                holder.localScale = new Vector3(Mathf.Lerp(0f, 1f, UIKit.OutBack(k)), Mathf.Lerp(0.6f, 1f, UIKit.OutCubic(k)), 1f);
            }));
            Sfx.I.Gacha();
            if (lv >= 3) { Flash(g.color, 0.6f); Sfx.I.Fanfare(); }

            UIKit.Label(modalBody, g.name + " " + p.name + "! " + msg, 40, lv >= 3 ? g.color : Color.white).Outlined(3).Size(-1, 60);
            var row = UIKit.Row(modalBody, 22);
            var again = UIKit.Btn(row.transform, "한 장 더 (" + Data.DrawPrice + ")", UIKit.Gold, DrawCard, 34, 320);
            again.interactable = sv.coin >= Data.DrawPrice;
            UIKit.Btn(row.transform, "상점", UIKit.Sky, () => ShowShop(), 34);
            UIKit.Btn(row.transform, "내 카드", UIKit.Sky, () => ShowCards(), 34);
        }
    }
}

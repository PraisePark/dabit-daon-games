using System;
using System.Collections;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace BaseballKing
{
    // 화면(UI) 부품을 코드로 만드는 도구 모음
    public static class UIKit
    {
        public static Font Title, Body;
        public static readonly Color Navy = Data.Hex("#0a1230");
        public static readonly Color PanelCol = Data.Hex("#152150");
        public static readonly Color Gold = Data.Hex("#ffd23a");
        public static readonly Color Sky = Data.Hex("#5ab8ff");
        public static readonly Color Gray = Data.Hex("#c8d0e8");
        public static readonly Color Sub = Data.Hex("#a8b4d8");

        public static void LoadFonts()
        {
            Title = Resources.Load<Font>("Fonts/BlackHanSans");
            Body = Resources.Load<Font>("Fonts/GowunDodum");
            var os = Font.CreateDynamicFontFromOSFont(new[] { "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Arial" }, 32);
            if (Title == null) Title = os;
            if (Body == null) Body = os;
        }

        public static RectTransform Rect(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        public static RectTransform Place(this RectTransform r, Vector2 aMin, Vector2 aMax, Vector2 offMin, Vector2 offMax)
        {
            r.anchorMin = aMin;
            r.anchorMax = aMax;
            r.offsetMin = offMin;
            r.offsetMax = offMax;
            return r;
        }

        public static RectTransform Fill(this RectTransform r, float pad = 0f) =>
            r.Place(Vector2.zero, Vector2.one, new Vector2(pad, pad), new Vector2(-pad, -pad));

        public static RectTransform At(this RectTransform r, Vector2 anchor, Vector2 pos, Vector2 size)
        {
            r.anchorMin = r.anchorMax = anchor;
            r.pivot = anchor;
            r.anchoredPosition = pos;
            r.sizeDelta = size;
            return r;
        }

        public static LayoutElement Size(this Component c, float w = -1, float h = -1)
        {
            var le = c.GetComponent<LayoutElement>();
            if (le == null) le = c.gameObject.AddComponent<LayoutElement>();
            if (w >= 0) { le.preferredWidth = w; le.minWidth = w; }
            if (h >= 0) { le.preferredHeight = h; le.minHeight = h; }
            return le;
        }

        public static Image Panel(Transform parent, Color c, string name = "Panel", bool rounded = true)
        {
            var r = Rect(name, parent);
            var img = r.gameObject.AddComponent<Image>();
            img.color = c;
            if (rounded) { img.sprite = Art.Rounded; img.type = Image.Type.Sliced; }
            return img;
        }

        public static Text Label(Transform parent, string s, int size, Color c, bool title = true, TextAnchor align = TextAnchor.MiddleCenter)
        {
            var r = Rect("Text", parent);
            var t = r.gameObject.AddComponent<Text>();
            t.font = title ? Title : Body;
            t.text = s;
            t.fontSize = size;
            t.color = c;
            t.alignment = align;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            t.raycastTarget = false;
            t.supportRichText = true;
            return t;
        }

        public static Text Outlined(this Text t, float d = 3f)
        {
            var o = t.gameObject.AddComponent<Outline>();
            o.effectColor = new Color(0.02f, 0.04f, 0.12f, 0.9f);
            o.effectDistance = new Vector2(d, -d);
            return t;
        }

        public static Button Btn(Transform parent, string label, Color bg, Action onClick, int size = 34, float w = 260, float h = 84)
        {
            var img = Panel(parent, bg, "Btn:" + label);
            var sh = img.gameObject.AddComponent<Shadow>();
            sh.effectColor = Color.Lerp(bg, Color.black, 0.45f);
            sh.effectDistance = new Vector2(0, -7);
            var b = img.gameObject.AddComponent<Button>();
            var cb = b.colors;
            cb.highlightedColor = new Color(1.08f, 1.08f, 1.08f);
            cb.pressedColor = new Color(0.82f, 0.82f, 0.82f);
            cb.disabledColor = new Color(0.6f, 0.6f, 0.6f, 0.55f);
            b.colors = cb;
            b.onClick.AddListener(() => { if (Sfx.I != null) Sfx.I.Click(); onClick?.Invoke(); });
            var t = Label(img.transform, label, size, Navy);
            t.rectTransform.Fill(6);
            img.Size(w, h);
            return b;
        }

        public static HorizontalLayoutGroup Row(Transform parent, float spacing = 18f, TextAnchor align = TextAnchor.MiddleCenter)
        {
            var r = Rect("Row", parent);
            var h = r.gameObject.AddComponent<HorizontalLayoutGroup>();
            h.spacing = spacing;
            h.childAlignment = align;
            h.childControlWidth = true;
            h.childControlHeight = true;
            h.childForceExpandWidth = false;
            h.childForceExpandHeight = false;
            return h;
        }

        public static VerticalLayoutGroup Col(Transform parent, float spacing = 12f, TextAnchor align = TextAnchor.UpperCenter)
        {
            var r = Rect("Col", parent);
            var v = r.gameObject.AddComponent<VerticalLayoutGroup>();
            v.spacing = spacing;
            v.childAlignment = align;
            v.childControlWidth = true;
            v.childControlHeight = true;
            v.childForceExpandWidth = false;
            v.childForceExpandHeight = false;
            return v;
        }

        static Texture2D PlayerTex(string id)
        {
            return Resources.Load<Texture2D>("Images/player_" + id);
        }

        // 선수 카드 (등급 색 테두리, 빛나는 효과)
        public static RectTransform Card(Transform parent, string pid, int lv, float w = 220f, bool locked = false)
        {
            float h = w * 14f / 9f;
            var p = Data.Player(pid);
            var g = Data.Grades[lv];
            var frame = Panel(parent, locked ? new Color(0.35f, 0.38f, 0.5f) : g.color, "Card " + pid);
            frame.Size(w, h);
            var rt = frame.rectTransform;
            rt.sizeDelta = new Vector2(w, h);
            if (!locked && lv >= 1)
            {
                var o = frame.gameObject.AddComponent<Outline>();
                o.effectColor = new Color(g.color.r, g.color.g, g.color.b, 0.6f);
                o.effectDistance = new Vector2(3 + lv * 2, -(3 + lv * 2));
                if (lv >= 2) frame.gameObject.AddComponent<CardShine>().Init(o, g.color, lv >= 4);
            }

            var inner = Panel(frame.transform, Data.Hex("#0b1230"), "Inner");
            inner.rectTransform.Fill(w * 0.03f);
            var tex = p.hasImage ? PlayerTex(pid) : null;
            if (tex != null)
            {
                var ri = Rect("Photo", inner.transform).gameObject.AddComponent<RawImage>();
                ri.texture = tex;
                ri.uvRect = new Rect(0, 0.222f, 1, 0.778f); // 512x1024 그림의 윗부분
                ri.rectTransform.Fill(2);
                ri.raycastTarget = false;
                if (locked) ri.color = new Color(0.25f, 0.25f, 0.3f);
            }
            else
            {
                var q = Label(inner.transform, "?", (int)(w * 0.35f), Data.Hex("#3a4c90"));
                q.rectTransform.Fill();
            }

            var bar = Panel(inner.transform, new Color(0.02f, 0.04f, 0.12f, 0.82f), "NameBar", false);
            bar.rectTransform.Place(new Vector2(0, 0), new Vector2(1, 0.27f), Vector2.zero, Vector2.zero);
            bar.raycastTarget = false;
            var nm = Label(bar.transform, p.name, (int)(w * 0.12f), Color.white);
            nm.rectTransform.Place(new Vector2(0, 0.42f), Vector2.one, Vector2.zero, Vector2.zero);
            var kd = Label(bar.transform, locked ? (p.hasImage ? "아직 없어요" : "곧 등장") : g.name + " · " + p.kind, (int)(w * 0.07f), Data.Hex("#c8d2f0"), false);
            kd.rectTransform.Place(Vector2.zero, new Vector2(1, 0.45f), Vector2.zero, Vector2.zero);

            var mk = Panel(frame.transform, locked ? new Color(0.35f, 0.38f, 0.5f) : g.color, "Mark");
            mk.rectTransform.At(new Vector2(0, 1), new Vector2(w * 0.05f, -w * 0.05f), new Vector2(w * 0.36f, w * 0.15f));
            var mt = Label(mk.transform, pid + g.mark, (int)(w * 0.1f), Navy);
            mt.rectTransform.Fill();
            foreach (var gr in frame.GetComponentsInChildren<Graphic>()) gr.raycastTarget = false;
            return rt;
        }

        public static IEnumerator Tween(float dur, Action<float> apply)
        {
            for (float t = 0; t < 1f; t += Time.unscaledDeltaTime / dur)
            {
                apply(t);
                yield return null;
            }
            apply(1f);
        }

        public static float OutBack(float t)
        {
            const float c1 = 1.70158f, c3 = c1 + 1f;
            return 1f + c3 * Mathf.Pow(t - 1f, 3) + c1 * Mathf.Pow(t - 1f, 2);
        }

        public static float OutCubic(float t) => 1f - Mathf.Pow(1f - t, 3);
    }

    // 높은 등급 카드 테두리가 반짝반짝
    public class CardShine : MonoBehaviour
    {
        Outline o;
        Color c;
        bool rainbow;

        public void Init(Outline outline, Color col, bool rb) { o = outline; c = col; rainbow = rb; }

        void Update()
        {
            if (o == null) return;
            float k = 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 4f);
            var col = rainbow ? Color.HSVToRGB(Time.unscaledTime * 0.25f % 1f, 0.7f, 1f) : c;
            col.a = 0.35f + 0.55f * k;
            o.effectColor = col;
        }
    }

    // 화면 아무 곳이나 누르면 스윙!
    public class SwingPad : MonoBehaviour, IPointerDownHandler
    {
        public Action onDown;
        public void OnPointerDown(PointerEventData e) { onDown?.Invoke(); }
    }

    // 뽑기 화면 뒤에서 도는 빛줄기
    public class Spin : MonoBehaviour
    {
        public float speed = 40f;
        void Update() { transform.Rotate(0, 0, speed * Time.unscaledDeltaTime); }
    }
}

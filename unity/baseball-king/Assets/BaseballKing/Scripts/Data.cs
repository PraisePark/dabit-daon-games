using System;
using System.Collections.Generic;
using UnityEngine;

namespace BaseballKing
{
    // 카드 등급: 일반 < 히어로 < 레어 < 프로 < 전설 (다빛이 기획서 순서)
    public class Grade
    {
        public string id, name, mark;
        public Color color;
        public int weight; // 뽑기 확률(%)
    }

    // 선수: 같은 알파벳 = 같은 선수, 등급이 오르면 능력치가 올라요
    public class PlayerDef
    {
        public string id, name, kind;
        public int[] baseStat; // 파워, 정확, 스피드, 행운
        public bool hasImage;
        public Color team;
    }

    public static class Data
    {
        public static Color Hex(string h)
        {
            ColorUtility.TryParseHtmlString(h, out var c);
            return c;
        }

        public static readonly Grade[] Grades =
        {
            new Grade { id = "normal", name = "일반", mark = "", color = Hex("#9aa6c0"), weight = 50 },
            new Grade { id = "hero", name = "히어로", mark = "-", color = Hex("#2ee07a"), weight = 25 },
            new Grade { id = "rare", name = "레어", mark = "+", color = Hex("#3aa8ff"), weight = 15 },
            new Grade { id = "pro", name = "프로", mark = "++", color = Hex("#b86aff"), weight = 7 },
            new Grade { id = "legend", name = "전설", mark = "+++", color = Hex("#ffc21a"), weight = 3 },
        };

        public static readonly PlayerDef[] Players =
        {
            new PlayerDef { id = "A", name = "레이", kind = "번개 타자", baseStat = new[] { 40, 50, 80, 40 }, hasImage = true, team = Hex("#ffd23a") },
            new PlayerDef { id = "B", name = "타이탄", kind = "불꽃 거포", baseStat = new[] { 85, 40, 30, 40 }, hasImage = true, team = Hex("#ff5a2a") },
            new PlayerDef { id = "C", name = "아쿠아", kind = "물결 교타자", baseStat = new[] { 45, 85, 40, 40 }, hasImage = true, team = Hex("#2a9cff") },
            new PlayerDef { id = "D", name = "리프", kind = "숲의 행운아", baseStat = new[] { 40, 45, 50, 85 }, hasImage = true, team = Hex("#36d26a") },
            new PlayerDef { id = "E", name = "노바", kind = "별빛 올라운더", baseStat = new[] { 55, 55, 55, 55 }, hasImage = false, team = Hex("#b06aff") },
        };

        public static readonly string[] StatNames = { "파워", "정확", "스피드", "행운" };
        public static readonly int[] Bonus = { 0, 5, 12, 20, 30 };

        // 배트 스킨: 등급 순서와 같아요
        public static readonly int[] BatPrice = { 0, 150, 400, 900, 2000 };
        public static readonly string[] BatDesc =
        {
            "기본 나무 배트",
            "타이밍 조금 넉넉\n코인 +20%",
            "타이밍 넉넉\n코인 +50%",
            "타이밍 아주 넉넉\n코인 +100%",
            "최고의 배트!\n코인 +200%",
        };
        public static readonly float[] BatWindowMs = { 0, 12, 24, 38, 55 };
        public static readonly float[] BatCoinMul = { 1f, 1.2f, 1.5f, 2f, 3f };

        public const int DrawPrice = 100;
        public const int BallsPerGame = 10;

        public static PlayerDef Player(string id)
        {
            foreach (var p in Players) if (p.id == id) return p;
            return Players[0];
        }
    }

    [Serializable]
    public class SaveData
    {
        const string Key = "bb-king-unity-v1";

        public int coin = 50;
        public List<string> cardIds = new List<string>();
        public List<int> cardLv = new List<int>();
        public List<int> bats = new List<int> { 0 };
        public int bat;
        public string player = "A";
        public int best;

        public int GetLv(string id)
        {
            int i = cardIds.IndexOf(id);
            return i < 0 ? -1 : cardLv[i];
        }

        public void SetLv(string id, int lv)
        {
            int i = cardIds.IndexOf(id);
            if (i < 0) { cardIds.Add(id); cardLv.Add(lv); }
            else cardLv[i] = lv;
        }

        public int MyLv => Mathf.Max(0, GetLv(player));

        public int[] Stats(string id)
        {
            var p = Data.Player(id);
            int lv = Mathf.Max(0, GetLv(id));
            var s = new int[4];
            for (int i = 0; i < 4; i++) s[i] = Mathf.Min(99, p.baseStat[i] + Data.Bonus[lv]);
            return s;
        }

        public int[] MyStats => Stats(player);

        public static SaveData Load()
        {
            SaveData d = null;
            try
            {
                var json = PlayerPrefs.GetString(Key, "");
                if (!string.IsNullOrEmpty(json)) d = JsonUtility.FromJson<SaveData>(json);
            }
            catch (Exception) { d = null; }

            if (d == null || d.cardIds == null || d.cardIds.Count == 0)
            {
                d = new SaveData();
                // 처음 시작하면 A~D 중 한 명을 일반 카드로 받아요
                var first = Data.Players[UnityEngine.Random.Range(0, 4)].id;
                d.SetLv(first, 0);
                d.player = first;
            }
            if (d.bats == null || d.bats.Count == 0) d.bats = new List<int> { 0 };
            d.Save();
            return d;
        }

        public void Save()
        {
            PlayerPrefs.SetString(Key, JsonUtility.ToJson(this));
            PlayerPrefs.Save();
        }
    }
}

import { Router } from "express";

const TRANSLATION_MAP: Record<string, string> = {
  "昔はここまで綺麗な写真をスマホで撮れなかったよ、スマホのカメラもすごいなぁ":
    "Back in the day, you couldn't take such beautiful photos with a smartphone. Smartphone cameras have really come a long way!",
  "今日もいい天気だね！": "It's another beautiful day!",
  "最近カメラにハマっていて、色々な日常風景を撮影してる":
    "I've been really into photography lately, capturing various everyday scenes.",
  "今日のランチは最高だった": "Today's lunch was amazing!",
  "親からこの写真送られてきたんだけど、どういう意味なんだろう...":
    "My parents sent me this photo, but I wonder what it means...",
  "謎解きの問題なんだけど、写真から読み取れる情報が多すぎて難しい":
    "It's a puzzle, but there's too much information to read from the photo, making it difficult.",
  "写真に残すと記憶にも残りやすいよね、自分の人生で印象強い写真はこれ":
    "Taking photos really helps you remember things. This is the most memorable photo in my life.",
  "新しい趣味を見つけたい...": "I want to find a new hobby...",
  "このカメラマンの写真がすごく美しい、感動してる":
    "This photographer's work is incredibly beautiful. I'm deeply moved.",
  "写真でボケて！お題の写真はこちら、解答お待ちしてます！":
    "Caption this photo! Here's the photo for the challenge, waiting for your answers!",
  "旅行に行ってきました！景色がキレイで楽しかった":
    "I went on a trip! The scenery was beautiful and I had a great time.",
  "おすすめの本があったら教えてください！":
    "If you have any book recommendations, please let me know!",
  "今日はこの曲でリラックス、疲れが癒される":
    "Relaxing with this song today, it really heals the fatigue.",
  "週末の予定を考え中": "Thinking about plans for the weekend.",
  "このアニメ、タイトルなんだっけ...懐かしい気がするんだけど...":
    "What was the title of this anime... it feels so nostalgic...",
  "とてもいいですね、自分好みです": "This is really nice, it's right up my alley!",
  "それは深く考えすぎだよ、もっと気楽に":
    "You're overthinking it, take it easy!",
  "そういうこと考えたことなかった、すごいですね！":
    "I've never thought about it that way, that's amazing!",
  "素敵な投稿をありがとう！": "Thanks for the wonderful post!",
  "なるほど、参考になりました": "I see, that was very helpful!",
  "面白い視点ですね！": "That's an interesting perspective!",
  "自分も同じ経験があって、共感できました！":
    "I've had the same experience, I can really relate!",
  "わたしも同じこと考えてました！": "I was thinking the same thing!",
  "最近はこういう感じなんですね、勉強になります":
    "So this is how things are lately, I'm learning a lot!",
  "共感しかない": "I couldn't agree more!",
  "テスト投稿": "Test post",
  "画像テスト": "Image test",
};

const runtimeCache = new Map<string, string>();

async function translateWithGoogle(text: string): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=en&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) {
    return text;
  }
  const data = (await res.json()) as [[[string, string]]];
  return data[0].map((s) => s[0]).join("");
}

export const translateRouter = Router();

translateRouter.post("/translate", async (req, res) => {
  const { text } = req.body as { text: string };

  if (typeof text !== "string") {
    return res.status(400).type("application/json").send({ message: "text is required" });
  }

  // 1. Static map lookup
  const staticTranslation = TRANSLATION_MAP[text];
  if (staticTranslation != null) {
    return res.status(200).type("application/json").send({ result: staticTranslation });
  }

  // 2. Runtime cache lookup
  const cached = runtimeCache.get(text);
  if (cached != null) {
    return res.status(200).type("application/json").send({ result: cached });
  }

  // 3. Google Translate fallback
  try {
    const translated = await translateWithGoogle(text);
    if (translated !== text) {
      runtimeCache.set(text, translated);
    }
    return res.status(200).type("application/json").send({ result: translated });
  } catch {
    return res.status(200).type("application/json").send({ result: text });
  }
});

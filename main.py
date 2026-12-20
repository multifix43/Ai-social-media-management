import os, json, subprocess, datetime, textwrap, asyncio
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

TOPICS = [
 ("ফ্রিজের মাছ কে খেলো?", "আমি মাছ খাইনি! টিকটিকি খেয়েছে!", "তাহলে তোমার মুখে মাছের কাঁটা কেন?", "ওটা টিকটিকি আমাকে দিয়ে গেছে!"),
 ("বিড়াল কুকুরের ঝগড়া", "আগে মাছ আন, তারপর বন্ধু হবো!", "আমি কুকুর, মাছ কোথায় পাবো?", "তাহলে বন্ধুত্ব ক্যানসেল!"),
 ("চায়ের দোকানে বাকি", "মামা, এক কাপ চা দাও, টাকা কাল দেবো!", "কাল তো তিন মাস ধরে আসছে না!", "কালটা খুব ব্যস্ত, তাই আসে না!"),
 ("মোবাইলে মাছ অর্ডার", "আমি অনলাইনে মাছ অর্ডার করেছি!", "টাকা কে দেবে?", "তুমি! তুমিই তো মালিক!"),
 ("বিড়াল স্কুলে গেলো", "স্যার, মাছের ইংরেজি কি?", "ফিশ।", "তাহলে আমার খাবার কই, ফিশ স্যার?"),
 ("বৃষ্টিতে বিড়াল", "আমি ভিজে গেছি, সব তোমার দোষ!", "বৃষ্টি কি আমি নামিয়েছি?", "তুমি ছাতা কিনোনি কেন?"),
 ("জন্মদিনের উপহার", "আমার জন্মদিনে হাড্ডি এনেছো?", "আমি তো ভালোবেসে এনেছি!", "ভালোবাসা মাছ দিয়ে হয়!"),
]

def font(size):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    return ImageFont.truetype(p, size) if os.path.exists(p) else ImageFont.load_default()

def make_scene(text, speaker, out, color):
    img = Image.new("RGB", (1080, 1920), color)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([60,120,1020,520], 40, fill=(255,255,255))
    d.text((540,220), "MSK Funny", font=font(90), fill=(255,120,0), anchor="mm")
    d.text((540,360), speaker, font=font(64), fill=(0,0,0), anchor="mm")
    d.ellipse([340,620,740,1020], fill=(255,140,0), outline=(0,0,0), width=8)
    d.polygon([(380,650),(430,500),(520,620)], fill=(255,140,0), outline=(0,0,0))
    d.polygon([(700,650),(650,500),(560,620)], fill=(255,140,0), outline=(0,0,0))
    d.ellipse([450,760,510,830], fill=(0,0,0))
    d.ellipse([580,760,640,830], fill=(0,0,0))
    d.arc([470,830,620,960], 0, 180, fill=(0,0,0), width=8)
    d.rounded_rectangle([50,1350,1030,1750], 40, fill=(0,0,0))
    y = 1450
    for line in textwrap.wrap(text, 18):
        d.text((540,y), line, font=font(58), fill=(255,255,0), anchor="mm")
        y += 80
    img.save(out)

async def tts(text, voice, out, rate, pitch):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out)

def build_video():
    cfg = json.loads(Path("config.json").read_text(encoding="utf-8"))
    if not cfg.get("enabled", True):
        print("STOP: system off")
        return None
    title, cat, owner, cat2 = TOPICS[datetime.date.today().toordinal() % len(TOPICS)]
    scenes = [
        (cat, "বিড়াল", "+15%", "+40Hz", (255,220,120)),
        (owner, "মালিক", "-5%", "-20Hz", (180,230,255)),
        (cat2, "বিড়াল", "+15%", "+40Hz", (255,200,180)),
    ]
    Path("output").mkdir(exist_ok=True)
    clips = []
    for i, (text, speaker, rate, pitch, color) in enumerate(scenes):
        img, aud, clip = f"output/scene{i}.png", f"output/scene{i}.mp3", f"output/clip{i}.mp4"
        make_scene(text, speaker, img, color)
        asyncio.run(tts(text, "bn-IN-BashkarNeural", aud, rate, pitch))
        subprocess.run(["ffmpeg","-y","-loop","1","-i",img,"-i",aud,"-c:v","libx264","-tune","stillimage","-c:a","aac","-b:a","192k","-pix_fmt","yuv420p","-shortest",clip], check=True)
        clips.append(clip)
    Path("output/list.txt").write_text("\n".join(f"file '{Path(c).name}'" for c in clips))
    subprocess.run(["ffmpeg","-y","-f","concat","-safe","0","-i","output/list.txt","-c","copy","output/msk_funny.mp4"], check=True)
    meta = {
        "title": f"{title} 😂 কথা বলা বিড়াল | MSK Funny",
        "description": "বাংলা কথা বলা বিড়ালের ফানি ঝগড়া 😂 প্রতিদিন নতুন ভিডিও পেতে MSK Funny ফলো করো\n#MSKFunny #কথাবলাবিড়াল #ফানিভিডিও #বাংলাফানি #funnycat",
        "tags": ["MSK Funny","কথা বলা বিড়াল","ফানি ভিডিও","বাংলা ফানি","funny cat"]
    }
    Path("output/metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("VIDEO READY", meta)
    return meta

def upload_youtube(meta):
    if not os.getenv("YT_REFRESH_TOKEN"):
        print("YouTube token nai, video sudhu save holo")
        return
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
    creds = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["YT_CLIENT_ID"], client_secret=os.environ["YT_CLIENT_SECRET"])
    yt = build("youtube", "v3", credentials=creds)
    body = {"snippet": {"title": meta["title"], "description": meta["description"], "tags": meta["tags"], "categoryId": "23"},
            "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False}}
    yt.videos().insert(part="snippet,status", body=body,
        media_body=MediaFileUpload("output/msk_funny.mp4", chunksize=-1, resumable=True)).execute()
    print("YouTube uploaded")

def upload_facebook(meta):
    if not os.getenv("FB_PAGE_TOKEN"):
        print("【entity-Facebook¦canonical_name=Facebook】 token nai, video sudhu save holo")
        return
    import requests
    with open("output/msk_funny.mp4", "rb") as f:
        r = requests.post(f"https://graph-video.facebook.com/v21.0/{os.environ['FB_PAGE_ID']}/videos",
            data={"title": meta["title"], "description": meta["description"], "access_token": os.environ["FB_PAGE_TOKEN"]},
            files={"source": f}, timeout=600)
    print("【entity-Facebook¦canonical_name=Facebook】", r.status_code, r.text[:500])

if __name__ == "__main__":
    m = build_video()
    if m:
        upload_youtube(m)
        upload_facebook(m)
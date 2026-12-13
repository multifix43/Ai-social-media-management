
import json
import re
import urllib.request
import urllib.error
import datetime
import subprocess
import glob
from pathlib import Path
from zoneinfo import ZoneInfo
from PIL import Image, ImageDraw, ImageFont

# Cloudflare Worker URL
API = "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev"

ORIGIN = "https://multifix43.github.io"
USER_AGENT = "MultiFixDailyShorts/1.0 (+https://multifix43.github.io/)"
PHONE = "8653728937"

OUT = Path("build")
OUT.mkdir(exist_ok=True)

TOPICS = [
    "AC Service ও Repair",
    "Fridge Repair",
    "Washing Machine Repair",
    "Water Purifier Service",
    "Geyser Service",
    "Chimney Repair",
    "Microwave Oven Repair",
    "Television Repair",
    "Air Cooler Repair",
    "পুরোনো AC ও Fridge Scrap Collection",
    "Home Appliance Installation"
]


def api_post(path, payload):
    body = json.dumps(
        payload,
        ensure_ascii=False
    ).encode("utf-8")

    request = urllib.request.Request(
        API + path,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Origin": ORIGIN,
            "User-Agent": USER_AGENT,
            "Accept": "application/json"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=120
        ) as response:
            return json.loads(
                response.read().decode("utf-8")
            )

    except urllib.error.HTTPError as error:
        detail = error.read().decode(
            "utf-8", "replace"
        )
        raise RuntimeError(
            f"Worker API error {error.code}: {detail}"
        )


def find_bengali_font():
    patterns = [
        "/usr/share/fonts/**/*NotoSansBengali-Regular.ttf",
        "/usr/share/fonts/**/*NotoSansBengali*.ttf",
        "/usr/share/fonts/**/*Bengali*.ttf"
    ]

    for pattern in patterns:
        matches = glob.glob(
            pattern,
            recursive=True
        )
        if matches:
            return matches[0]

    raise RuntimeError(
        "Bengali font পাওয়া যায়নি।"
    )


def wrap_text(draw, text, font, max_width):
    words = text.split()
    lines = []
    current = ""

    for word in words:
        test = (current + " " + word).strip()

        if current and draw.textlength(
            test, font=font
        ) > max_width:
            lines.append(current)
            current = word
        else:
            current = test

    if current:
        lines.append(current)

    return lines


def create_slide(text, number, total, font_path):
    width, height = 720, 1280

    image = Image.new(
        "RGB",
        (width, height),
        (13, 12, 19)
    )

    draw = ImageDraw.Draw(image)

    red = (235, 42, 54)
    white = (255, 255, 255)
    grey = (210, 205, 210)

    brand_font = ImageFont.truetype(
        font_path, 48
    )
    heading_font = ImageFont.truetype(
        font_path, 49
    )
    small_font = ImageFont.truetype(
        font_path, 25
    )

    draw.rounded_rectangle(
        (35, 40, 685, 145),
        radius=25,
        outline=red,
        width=3
    )

    draw.text(
        (360, 90),
        "MULTIFIX",
        font=brand_font,
        fill=white,
        anchor="mm"
    )

    draw.text(
        (360, 205),
        "HOME APPLIANCE SERVICE",
        font=small_font,
        fill=grey,
        anchor="mm"
    )

    draw.rounded_rectangle(
        (45, 300, 675, 920),
        radius=35,
        fill=(28, 25, 34),
        outline=(95, 35, 45),
        width=3
    )

    lines = wrap_text(
        draw, text, heading_font, 520
    )

    line_height = 75
    start_y = 610 - (
        len(lines) * line_height / 2
    )

    for line in lines:
        draw.text(
            (360, start_y),
            line,
            font=heading_font,
            fill=white,
            anchor="mm"
        )
        start_y += line_height

    draw.rounded_rectangle(
        (140, 965, 580, 977),
        radius=6,
        fill=red
    )

    draw.text(
        (360, 1040),
        f"WhatsApp: {PHONE}",
        font=small_font,
        fill=white,
        anchor="mm"
    )

    draw.text(
        (360, 1090),
        "Basirhat and nearby areas",
        font=small_font,
        fill=grey,
        anchor="mm"
    )

    draw.text(
        (360, 1190),
        f"{number}/{total}",
        font=small_font,
        fill=grey,
        anchor="mm"
    )

    image.save(
        OUT / f"slide_{number:02d}.png"
    )


def make_video(script_lines):
    font_path = find_bengali_font()

    slides = [
        "MultiFix-এর সঙ্গে যোগাযোগ করুন",
        script_lines[0],
        script_lines[1],
        script_lines[2],
        script_lines[3],
        script_lines[4]
    ]

    for index, text in enumerate(slides, 1):
        create_slide(
            text,
            index,
            len(slides),
            font_path
        )

    concat_file = OUT / "slides.txt"

    with concat_file.open(
        "w",
        encoding="utf-8"
    ) as file:
        for index in range(1, len(slides) + 1):
            file.write(
                f"file 'slide_{index:02d}.png'\n"
            )
            file.write("duration 5\n")

        file.write(
            f"file 'slide_{len(slides):02d}.png'\n"
        )

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f", "concat",
            "-safe", "0",
            "-i", "slides.txt",
            "-vf", "fps=24,format=yuv420p",
            "-t", "30",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "28",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "multifix-short.mp4"
        ],
        cwd=OUT,
        check=True
    )

    return OUT / "multifix-short.mp4"


def upload_video(video_path, title, description):
    boundary = (
        "----MultiFixDailyUploadBoundary123456"
    )

    fields = [
        ("title", title),
        ("description", description),
        ("privacyStatus", "public")
    ]

    body = bytearray()

    for name, value in fields:
        body.extend(
            f"--{boundary}\r\n".encode()
        )

        body.extend(
            (
                f'Content-Disposition: form-data; '
                f'name="{name}"\r\n\r\n'
            ).encode()
        )

        body.extend(value.encode("utf-8"))
        body.extend(b"\r\n")

    video_bytes = video_path.read_bytes()

    if len(video_bytes) > 45 * 1024 * 1024:
        raise RuntimeError(
            "ভিডিও ৪৫ MB-এর বেশি হয়েছে।"
        )

    body.extend(
        f"--{boundary}\r\n".encode()
    )

    body.extend(
        b'Content-Disposition: form-data; '
        b'name="video"; '
        b'filename="multifix-short.mp4"\r\n'
    )

    body.extend(
        b"Content-Type: video/mp4\r\n\r\n"
    )

    body.extend(video_bytes)
    body.extend(b"\r\n")

    body.extend(
        f"--{boundary}--\r\n".encode()
    )

    request = urllib.request.Request(
        API + "/youtube/upload",
        data=bytes(body),
        headers={
            "Origin": ORIGIN,
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Content-Type": (
                f"multipart/form-data; boundary={boundary}"
            )
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=300
        ) as response:
            result = json.loads(
                response.read().decode("utf-8")
            )

    except urllib.error.HTTPError as error:
        detail = error.read().decode(
            "utf-8", "replace"
        )
        raise RuntimeError(
            f"YouTube upload error: {detail}"
        )

    if not result.get("success"):
        raise RuntimeError(
            json.dumps(result, ensure_ascii=False)
        )

    print(
        "ভিডিও আপলোড হয়েছে:",
        result.get("videoUrl")
    )


def main():
    today = datetime.datetime.now(
        ZoneInfo("Asia/Kolkata")
    ).date()

    topic_index = (
        today.timetuple().tm_yday - 1
    ) % len(TOPICS)

    topic = TOPICS[topic_index]

    print("আজকের বিষয়:", topic)

    content = api_post(
        "/",
        {
            "task": "content",
            "topic": topic,
            "kind": (
                "YouTube Shorts-এর জন্য বাংলায় "
                "ঠিক ৫টি ছোট বাক্য লিখবে। "
                "প্রতিটি বাক্য আলাদা লাইনে দেবে। "
                "প্রথম বাক্য আকর্ষণীয় Hook, "
                "মাঝে সার্ভিসের উপকারিতা, "
                "শেষে যোগাযোগের আহ্বান। "
                "কোনো দাম বা অজানা তথ্য বানাবে না।"
            ),
            "business": {
                "businessName": "MultiFix",
                "businessPhone": PHONE,
                "businessArea": (
                    "Basirhat and nearby areas"
                )
            }
        }
    )

    answer = content.get("answer", "")

    lines = [
        re.sub(
            r"^\s*(?:[-*•]|\d+[.)।])\s*",
            "",
            line
        ).strip()
        for line in answer.splitlines()
    ]

    lines = [
        line for line in lines
        if len(line) > 3
    ]

    if len(lines) < 5:
        raise RuntimeError(
            "AI স্ক্রিপ্টে ৫টি বাক্য পাওয়া যায়নি।"
        )

    lines = lines[:5]

    print("AI Script তৈরি হয়েছে।")

    seo = api_post(
        "/",
        {
            "task": "seo",
            "topic": (
                topic
                + " MultiFix Basirhat YouTube Shorts"
            ),
            "business": {
                "businessName": "MultiFix",
                "businessPhone": PHONE,
                "businessArea": (
                    "Basirhat and nearby areas"
                )
            }
        }
    )

    title = (
        f"{topic} | MultiFix Basirhat #Shorts"
    )[:100]

    description = (
        f"{topic} নিয়ে MultiFix-এর পরিষেবা.\n"
        f"WhatsApp: {PHONE}\n"
        "Service Area: Basirhat and nearby areas\n\n"
        + seo.get("answer", "")[:3500]
        + "\n#MultiFix #Shorts #Basirhat "
        "#HomeApplianceService"
    )[:4900]

    print("SEO তৈরি হয়েছে।")

    video_path = make_video(lines)

    print("ভিডিও তৈরি হয়েছে:", video_path)

    upload_video(
        video_path,
        title,
        description
    )


if __name__ == "__main__":
    main()

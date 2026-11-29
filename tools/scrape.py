"""Посты публичного Telegram-канала со страниц t.me/s/<канал> (без входа в Telegram).
Сырые посты — в _data/<канал>.json (в репозиторий не идут). Запуск: python tools/scrape.py zloyecolog --pages 150"""
import argparse, html, json, os, sys, time
import requests
from bs4 import BeautifulSoup

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) life-manual/1.0"


def page(channel, before=None):
    r = requests.get(f"https://t.me/s/{channel}", params={"before": before} if before else {}, headers={"User-Agent": UA}, timeout=20)
    r.raise_for_status()
    return r.text


def parse(text):
    out = []
    for b in BeautifulSoup(text, "html.parser").select("div.tgme_widget_message"):
        pid, t = b.get("data-post", ""), b.select_one("time[datetime]")
        if not pid or not t:
            continue
        txt = b.select_one(".tgme_widget_message_text")
        if txt:   # строки — только по <br>; эмодзи и ссылки внутри строки не разрывают её
            for br in txt.find_all("br"):
                br.replace_with("\n")
        fwd = b.select_one(".tgme_widget_message_forwarded_from_name")
        prev = b.select_one(".link_preview_title")
        views = b.select_one(".tgme_widget_message_views")
        out.append({
            "id": int(pid.split("/")[-1]),
            "date": t["datetime"],
            "text": html.unescape(txt.get_text("").strip()) if txt else "",
            "fwd": fwd.get_text(strip=True) if fwd else "",
            "preview": prev.get_text(strip=True) if prev else "",
            "video": bool(b.select_one(".tgme_widget_message_video, .tgme_widget_message_roundvideo")),
            "photo": bool(b.select_one(".tgme_widget_message_photo_wrap")),
            "views": views.get_text(strip=True) if views else "",
        })
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("channel")
    ap.add_argument("--pages", type=int, default=150)
    a = ap.parse_args()
    os.makedirs("_data", exist_ok=True)
    path = f"_data/{a.channel}.json"
    posts = {p["id"]: p for p in json.load(open(path, encoding="utf-8"))} if os.path.exists(path) else {}
    before = None
    for i in range(a.pages):
        batch = parse(page(a.channel, before))
        if not batch:
            break
        for p in batch:
            posts[p["id"]] = p
        before = min(p["id"] for p in batch)
        print(f"{i + 1}: до {before}, {batch[0]['date'][:10]}, всего {len(posts)}", flush=True)
        time.sleep(0.8)
    json.dump(sorted(posts.values(), key=lambda p: p["id"]), open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0)


if __name__ == "__main__":
    main()

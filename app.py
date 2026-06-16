import hashlib
import time
import urllib.request
from flask import Flask, jsonify, render_template, request
import feedparser
from bs4 import BeautifulSoup

app = Flask(__name__)

CACHE_DURATION = 300  # Cache for 5 minutes
cache_data = None
cache_timestamp = 0

def generate_id(date, utype, text):
    """Generate a stable MD5 hash ID for a specific release note update."""
    hash_input = f"{date}-{utype}-{text[:100]}"
    return hashlib.md5(hash_input.encode("utf-8")).hexdigest()

def fetch_and_parse_feed(force_refresh=False):
    global cache_data, cache_timestamp
    current_time = time.time()
    
    # Return cached data if available and not expired (unless force refresh is True)
    if not force_refresh and cache_data and (current_time - cache_timestamp < CACHE_DURATION):
        return cache_data, "cache"
        
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
    req = urllib.request.Request(url, headers=headers)
    
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()
            
        feed = feedparser.parse(xml_data)
        
        # Check if parser encountered errors or empty entries
        if not feed.entries:
            raise ValueError("Parsed feed contains no entries or is malformed.")
            
        parsed_updates = []
        
        for entry in feed.entries:
            date = entry.get('title', 'Unknown Date')
            link = entry.get('link', 'https://cloud.google.com/bigquery/docs/release-notes')
            
            # Atom feeds usually store content in 'content' (list of dicts) or 'summary'
            html_content = ""
            if 'content' in entry and len(entry.content) > 0:
                html_content = entry.content[0].value
            elif 'summary' in entry:
                html_content = entry.summary
                
            if not html_content:
                continue
                
            soup = BeautifulSoup(html_content, 'html.parser')
            
            # Sub-split by h3 tags (each day can have multiple features, issues, changes)
            current_type = None
            current_siblings = []
            
            for element in soup.contents:
                if element.name == 'h3':
                    if current_type:
                        content_html = "".join(str(x) for x in current_siblings).strip()
                        # Extract clean text for Twitter text population
                        text_content = BeautifulSoup(content_html, 'html.parser').get_text().strip()
                        # Clean multiple newlines and spaces
                        text_content = " ".join(text_content.split())
                        
                        uid = generate_id(date, current_type, text_content)
                        parsed_updates.append({
                            "id": uid,
                            "date": date,
                            "link": link,
                            "type": current_type,
                            "html": content_html,
                            "text": text_content
                        })
                    current_type = element.get_text().strip()
                    current_siblings = []
                else:
                    current_siblings.append(element)
                    
            # Add the last one in this entry
            if current_type:
                content_html = "".join(str(x) for x in current_siblings).strip()
                text_content = BeautifulSoup(content_html, 'html.parser').get_text().strip()
                text_content = " ".join(text_content.split())
                
                uid = generate_id(date, current_type, text_content)
                parsed_updates.append({
                    "id": uid,
                    "date": date,
                    "link": link,
                    "type": current_type,
                    "html": content_html,
                    "text": text_content
                })
                
        # Update cache
        cache_data = parsed_updates
        cache_timestamp = current_time
        return parsed_updates, "live"
        
    except Exception as e:
        print(f"Error fetching/parsing feed: {e}")
        # If error occurs, attempt to serve from cache even if expired
        if cache_data:
            return cache_data, "expired-cache-fallback"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        notes, source = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "source": source,
            "last_updated": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(cache_timestamp)),
            "data": notes
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)

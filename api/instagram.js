export default async function handler(req, res) {
  // 1. Setup CORS for your React app
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const targetUrl = req.query.url;

    if (!targetUrl || !targetUrl.includes("instagram.com")) {
      return res.status(400).json({ error: "Please provide a valid Instagram URL" });
    }

    // 2. Force the /embed/ route
    const parsedTargetUrl = new URL(targetUrl);
    let cleanPath = parsedTargetUrl.pathname.replace(/\/$/, '');
    if (!cleanPath.endsWith('/embed')) {
      cleanPath += '/embed/';
    }
    const embedUrl = `https://www.instagram.com${cleanPath}`;
    
    // 3. Fetch directly from Vercel's AWS servers (No proxy needed!)
    const response = await fetch(embedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      }
    });

    const html = await response.text();
    
    let videoUrl = null;

    // 4. Search for the video
    const regexes = [
      /<video[^>]+src="(.*?)"/i, 
      /"playable_url":"(.*?)"/,
      /"browser_native_hd_url":"(.*?)"/,
      /"browser_native_sd_url":"(.*?)"/,
      /"video_url":"(.*?)"/,
      /<meta property="og:video" content="(.*?)"/i
    ];

    for (const regex of regexes) {
      const match = html.match(regex);
      if (match && match[1]) {
        videoUrl = match[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&');
        break; 
      }
    }

    if (videoUrl) {
      return res.status(200).json({ 
        success: true, 
        videoUrl: videoUrl 
      });
    } else {
      return res.status(404).json({ 
        success: false, 
        error: "Fetched page, but could not find video.",
        debug_title: html.match(/<title>(.*?)<\/title>/)?.[0] || "No title",
        debug_html_received: html.substring(0, 300) 
      });
    }

  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      error: "Server error: " + error.message 
    });
  }
}

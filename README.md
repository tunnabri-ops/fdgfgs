# fdgfgs

Ninja-Flix is a Flask web app that extracts M3U8 stream URLs from Faphouse video pages and plays them in a responsive guest-only video player for mobile and PC. `FapPlayer.py` (in `Ninja-Flix/`) fetches video pages, decodes the responses and resolves the stream URL, while `templates/index.html` and `templates/player.html` with `static/player.js` and `static/style.css` provide the browsing and playback interface; it needs no login. It runs on Flask with requests and brotli (`Ninja-Flix/requirements.txt`).

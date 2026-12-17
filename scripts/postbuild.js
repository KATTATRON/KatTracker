// Injects home-screen (PWA) icon/meta tags & fonts into the exported index.html
const fs = require('fs');
const file = 'dist/index.html';
let html = fs.readFileSync(file, 'utf8');
const tags = `
<style>html,body{background:#090A0F;font-family:"Plus Jakarta Sans","Inter",system-ui,-apple-system,sans-serif;}input,textarea{font-size:16px;}</style>
<title>KatTracker</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#090A0F" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="KatTracker" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
`;
const SW = `<script>if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }); }</script>
`;
html = html.replace(/<title>.*?<\/title>/, '').replace('</head>', tags + SW + '</head>');
fs.writeFileSync(file, html);

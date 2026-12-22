// Kör före varje commit: ger alla filer ett nytt versionsnummer, så att webbläsare aldrig blandar gammalt och nytt.
import fs from 'fs';const R=new URL('..',import.meta.url).pathname,v=Date.now().toString(36);const mods=fs.readdirSync(R+'js').filter(f=>f.endsWith('.js'));
const map='<script type="importmap">'+JSON.stringify({imports:Object.fromEntries(mods.map(f=>['./js/'+f,'./js/'+f+'?v='+v]))})+'</script>';
for(const h of ['index.html','resa.html','live.html']){let s=fs.readFileSync(R+h,'utf8').replace(/<script type="importmap">.*?<\/script>\n?/s,'').replace(/(css\/\w+\.css)(\?v=\w+)?/g,'$1?v='+v).replace(/(<script type="module" src="js\/\w+\.js)(\?v=\w+)?/g,'$1?v='+v);s=s.replace('</head>',map+'\n</head>');fs.writeFileSync(R+h,s)}console.log(v);

/* node tools/l2/preview.js → tools/l2/preview.html. 사진은 python3 tools/l2/shot.py */
const fs = require('fs');
const sets = [['c','spd','87.4',.73,'m/min'],['c','acc','0.62',.52,'m/s²'],['c','lat','8.4',.02,'gal'],['t','spd','57.5',.64,'m/min'],['t','acc','0.58',.58,'m/s²'],['t','lat','16.8',.28,'gal'],['c','spd','1250.5',1,'m/min'],['t','spd','1250.5',.9,'m/min']];
const font = fs.readFileSync(__dirname + '/../../assets/fonts/NanumSquareNeo-Variable.woff').toString('base64');
const html = `<meta charset=utf8><style>@font-face{font-family:NanumSquareNeo;src:url(data:font/woff;base64,${font});font-weight:100 900}body{margin:0;background:#0b0e14;font-family:NanumSquareNeo;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1240px}div{width:300px;height:300px}svg{width:300px;height:300px}</style><body><script>${fs.readFileSync(__dirname + '/l2-standalone.js', 'utf8')}
for (const [s,k,m,v,u] of ${JSON.stringify(sets)}) document.body.insertAdjacentHTML('beforeend', '<div>' + L2.svg(s,k,{ v, main: m, unit: u }) + '</div>');</script>`;
fs.writeFileSync(__dirname + '/preview.html', html); console.log('preview.html', html.length);

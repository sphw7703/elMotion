/* node tools/l2/preview.js → tools/l2/preview.html (여러 값·모양·긴 숫자 샘플). 사진은 python3 tools/l2/shot.py */
const L2 = require('./l2-standalone.js'), fs = require('fs');
const sets = [['c','spd','87.4',.73,'m/min'],['c','acc','0.62',.52,'m/s²'],['c','lat','8.4',.28,'gal'],['t','spd','57.5',.64,'m/min'],['t','acc','0.58',.58,'m/s²'],['t','lat','16.8',.28,'gal'],['c','spd','1250.5',.9,'m/min'],['t','spd','1250.5',.9,'m/min']];
let html = '<meta charset=utf8><style>@font-face{font-family:NanumSquareNeo;src:url(../../assets/fonts/NanumSquareNeo-Variable.woff);font-weight:100 900}body{margin:0;background:#0b0e14;font-family:NanumSquareNeo;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1240px}div{width:300px;height:300px}svg{width:300px;height:300px}</style>';
for (const [s,k,m,v,u] of sets) html += '<div>' + L2.svg(s,k,{ v, main: m, unit: u }) + '</div>';
fs.writeFileSync(__dirname + '/preview.html', html); console.log('preview.html', html.length);

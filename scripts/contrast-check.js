// Computes WCAG 2.1 contrast ratios for the design tokens (docs/design-tokens.md). Run: node scripts/contrast-check.js
const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const r=(a,b)=>{const[x,y]=[L(a),L(b)].sort((p,q)=>q-p);return ((x+.05)/(y+.05)).toFixed(2)};
const W='#ffffff';
for (const [n,c,bg] of [['brand600','#1d4ed8',W],['brand700','#1e40af',W],['ink','#0f172a',W],['muted','#475569',W],['subtle','#64748b',W],['line','#94a3b8',W],['field','#64748b',W],['danger','#b91c1c',W],['success','#15803d',W],['sponsor-border','#b45309','#fffbeb'],['sponsor-text','#78350f','#fffbeb'],['focus','#c2410c',W],['white on brand600',W,'#1d4ed8'],['brand600 on brand50','#1d4ed8','#eff6ff'],['muted on slate50','#475569','#f8fafc'],['focus vs brand600','#c2410c','#1d4ed8']]) console.log(n.padEnd(22),r(c,bg));

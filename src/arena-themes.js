// The same roof at three times of the day. Which one is a matter of who meets
// whom, so both players of an online match and every replay see the same sky.
// Colours only: the geometry of the stage does not change.
const sunset={
  sky:[[0,'#302953'],[.22,'#724676'],[.47,'#e47383'],[.7,'#ffab73'],[.93,'#ffcd93'],[1,'#ec95a0']],
  stars:['#ffe7d5a8','#fff2db66'],
  sun:{y:227,r:65,halo:['#ffad59a1','#ffe086b3'],disc:[[0,'#fffcda'],[.55,'#ffe0a0'],[1,'#ff9767']],bands:true},
  clouds:{high:['#8f4c785e','#fa939467'],low:['#dd737c73','#ffca8d80'],streak:'#ffcca495'},
  ridges:['#cc778d','#af6589'],
  shade:['#994f78','#60446c','#302f55'],face:['#c06a88','#8c5377','#504469'],edge:['#f69c8e','#f79083','#c5758a'],
  windows:['#ffcd98','#faa695','#a5afff','#fd838b','#f6879b'],glass:['8e','40'],lit:'#ffd1985a',tip:'#ffb998',
  tower:['#554066','#97516b','#eb8283','#ffdda0'],
  haze:[[0,'#2e285400'],[.56,'#20264ca1'],[1,'#141833f0']],blink:'#ffb883',
  deck:[[0,'#575279'],[.18,'#6c6a8a'],[.58,'#515275'],[1,'#353858']],
  sheen:[[0,'#13183892'],[.22,'#2525481f'],[.5,'#ffab8b4d'],[.78,'#2525481f'],[1,'#13183892']],
  joint:['#24264288','#dba2b534','#20214188','#f8b6be3d','#2e2e4d','#f0c1d155'],
  paint:['#fec7958c','#a595ad','#e3c4bf','#ffdebe'],puddle:'#ffac8940',
  rail:['#29273f','#ac6e86','#252340','#654468','#262645','#f58f86','#484363','#9398ce'],
  wall:['#3a3560','#57507a','#b98a9c','#ffb39c'],
  dust:['#cdb9cd','#7f7799','#fbe6df'],
  light:{key:[0xffe8cf,2.46],rim:[0xffab72,4.1],fill:[0x9cbaff,1.51],air:[0xfff8eb,0xe4d8ff,1.59]},
}
const night={
  sky:[[0,'#0b1033'],[.25,'#1a1f55'],[.5,'#37307c'],[.72,'#6a4096'],[.9,'#a8569b'],[1,'#7a4a8f']],
  stars:['#cfdcffb8','#ffffff8c'],
  sun:{y:120,r:40,halo:['#7f9cff3d','#dfe9ff5c'],disc:[[0,'#fbfdff'],[.6,'#dfe8fb'],[1,'#b9c8ee']],bands:false},
  clouds:{high:['#2c2f6a8c','#6f78c45c'],low:['#54408a7a','#b06fae70'],streak:'#8f7fd05c'},
  ridges:['#4b3a80','#3a3270'],
  shade:['#3b3676','#282a5e','#151a40'],face:['#4a4088','#33346f','#1f2450'],edge:['#8a64b4','#5f63b0','#4f7fc0'],
  windows:['#ffdc92','#ffc27a','#ffe9b8','#7fe0ff','#ff8fbe'],glass:['d8','58'],lit:'#ffe0a078',tip:'#ff8fa8',
  tower:['#4a4a8c','#d0508a','#9aa2f0','#ffe6a8'],
  haze:[[0,'#0d103000'],[.5,'#101638a8'],[1,'#080b24f2']],blink:'#ffe08a',
  deck:[[0,'#34386a'],[.18,'#454b7e'],[.58,'#343a68'],[1,'#1f2448']],
  sheen:[[0,'#070b2499'],[.22,'#15194030'],[.5,'#8fb4ff38'],[.78,'#15194030'],[1,'#070b2499']],
  joint:['#13163688','#9db4f034','#11143488','#b4c4f03d','#1a1c3c','#c8d4ff55'],
  paint:['#8fb0ff70','#7f8cc8','#b9c6f4','#c4d4ff'],puddle:'#7fd4ff3a',
  rail:['#1b1c3e','#5f74b8','#181936','#464a86','#1a1c40','#7f9cf0','#33356a','#8fa8e8'],
  wall:['#262a5a','#3b4180','#7f8cc8','#a9c4ff'],
  dust:['#aab0d8','#5d6299','#e4e9ff'],
  light:{key:[0xe6ecff,2.35],rim:[0x7fb2ff,4.0],fill:[0xc79cff,1.45],air:[0xe9edff,0xb0a8e8,1.50]},
}
const dawn={
  sky:[[0,'#2b4a7c'],[.22,'#4f78a8'],[.47,'#8fa9c4'],[.7,'#e0c3b4'],[.93,'#ffe0ae'],[1,'#e9c0a6']],
  stars:['#ffffff40','#ffffff30'],
  sun:{y:234,r:50,halo:['#ffdca085','#fff0c0a8'],disc:[[0,'#fffef0'],[.6,'#fff2c4'],[1,'#ffdf9a']],bands:false},
  clouds:{high:['#c9d6e45c','#ffffff70'],low:['#e8b8a873','#fff0d08c'],streak:'#fff0d480'},
  ridges:['#a3a3b8','#8794ad'],
  shade:['#7588a6','#4f678a','#2e4263'],face:['#a0a2b2','#7387a4','#4b6384'],edge:['#ffd9b0','#f0c4a4','#b9b8c0'],
  windows:['#fff0c4','#ffd9a8','#c4e4ff','#ffc4a8','#dce8f4'],glass:['7a','36'],lit:'#fff0c44a',tip:'#ffe4c4',
  tower:['#4f678a','#d07a6a','#ffd0a4','#fff4d0'],
  haze:[[0,'#20385800'],[.56,'#1e34549c'],[1,'#14243eec']],blink:'#ffd48a',
  deck:[[0,'#667a94'],[.18,'#8090a6'],[.58,'#61748e'],[1,'#3f5270']],
  sheen:[[0,'#142a4a88'],[.22,'#223c5c1f'],[.5,'#ffe8c44d'],[.78,'#223c5c1f'],[1,'#142a4a88']],
  joint:['#26405c88','#ffeed034','#22385488','#fff4e03d','#2c4058','#ffffff55'],
  paint:['#fff0c88c','#b4bcc4','#f4e8d4','#fff4dc'],puddle:'#ffe4b440',
  rail:['#2c3e58','#a4a8b0','#283a54','#6a7a90','#2a3c56','#f0c8a0','#4c5e78','#a4bcd8'],
  wall:['#415874','#60768f','#b4b8bc','#ffe0b4'],
  dust:['#dcd8d0','#8c98a8','#fffaf0'],
  light:{key:[0xfff2dc,2.55],rim:[0xffd9a0,3.6],fill:[0xa8ccff,1.6],air:[0xffffff,0xd8e4f4,1.62]},
}
export const themes=[sunset,night,dawn]
// Symmetric, or the two sides of an online match would not agree.
export const themeOf=(a,b)=>(a+b)%3

'use strict';
// The album order is independent of the internal material model.
const SHELVES=['慢回弹','脆壳','奶糯','水感','流心','仿真'];
const KIND=['crisp','cream','fruit','jelly','foam'];
const sets=[
`抱星垂耳兔 93a3f6 按一按星星抱枕，松手看它慢慢鼓起
铃铛三花猫 f9b6a2 捏捏小肉垫，轻拉薄荷领巾
蜂蜜午睡熊 f5b54a 轻压两边脸颊，再慢慢放开
红围巾小企鹅 9bd6fa 拉一拉围巾，松手等它回弹
抱鱼小橘猫 c0a2f0
海盐小海豹 9edafa
柚子水豚 f7b533
竹叶熊猫 97c660
薰衣草羊驼 d3acee
小鸭穿雨衣 eac354
蓝结小白鹅 a3c7fa
捡秋小刺猬 c98047
樱粉六角螈 f399b0
蝴蝶结绵羊 c5b3f2
葵花小象 b5b8df
蘑菇帽小蛙 95bc58
贝壳水獭 ba8b66
水手小柯基 e0af65
月光小蝙蝠 ae9bdd
橡果小仓鼠 f7c466`,
`流心咸鸭蛋 ff8515 捏裂青壳，挤出流心蛋黄
月牙晚安灯 ffd475 从月牙边上按开，揉出金色流心
紫贝含珠 e3a5ec
太阳花盘 ffaf2f
雏菊小瓷瓶 61d6d3
糖彩调色盘 fb8f9a
锦鲤浅池 79cfca
森林蘑菇屋 ff8463
月球漫步 ffc761
四叶幸运草 69c391
杏色礼物盒 f3a45f
彩虹海螺 ffa6cf
银河许愿星 9396f8
五瓣樱花 ff8ead
金缮松石球 4cc2b2
青花小方砖 558ee5
云上热气球 ffbc63
糖果手柄 8eb0ff
花边火漆心 e64d6b
紫藤照相机 b796df`,
`莓心兔奶霜 ef4263 按住奶霜往外拉，揉开莓果夹心
珍珠蝴蝶结 f8a8c7
雏菊挞 ffce57
蓝月奶盖 85c5ff
薄荷蘑菇圈 9fe2af
堇花裱花球 c2a1ea
饼干小狗 a86c4d
蜜蜂花环 f8c050
萝卜小方糕 f39245
双樱缎带 ee576d
初雪花边盘 96d4fa
抹茶小竹林 a4c963
棋盘格奶心 773a2d
牡丹花酪 ff99b8
海风奶油塔 69cfe8
绿意格子垫 98d169
柠檬旋涡 fadc34
烛光许愿糕 ffbc7f
人鱼珍珠霜 f8b0dc
肉桂小熊卷 ae7449`,
`小鲸玻璃海 67c6ed 戳一戳小鲸鱼，看涟漪荡开
花瓣雨之心 e89fc3
苔藓微景瓶 9eca5d
紫晶银河星 b493ed
蜜蜂琥珀金 fcba39
潮汐珍珠贝 53d3d5
企鹅冰砖 88bfff
金鱼水泡泡 ff9c7a
星砂海星 78d7eb
月眠兔 b9a4e8
樱桃水晶心 f57785
珊瑚小丑鱼 6ad2d9
蝶影紫水晶 b486d4
小黄花雨滴 f9d961
荷叶蛙塘 97d266
极光钻石 88d3d9
枫叶琥珀石 ed993e
薰衣草花冻 bd9cdd
小鸭浴缸 86d2ee
风帆水方块 76bdf5`,
`新芽花笺 7fdb99 沿着叶脉慢慢推，揉出嫩绿流心
橘灯初上 ff9236
彩虹雨云 7bd5fa
月白玫瑰珠 d7a2e9
薄荷小行星 76d3cb
一封情书 e54f68
流星夜航 a78aef
棉糖抱枕 ffbad4
金鳞小锦鲤 f79732
蓝釉花碟 82aff1
粉色颜料管 f467a7
莓莓牛乳瓶 fd8f9c
晚霞弯月 ffc553
金粉南瓜灯 f19232
折纸小绿船 63d3bd
露珠木槿 b980e4
绗缝爱心包 f2869e
海岛落日 fc9063
糖针小花 eab457
星座小夜窗 6d87df`
];
const CATALOG=sets.flatMap((list,series)=>list.split('\n').map((row,i)=>{
 const [name,hex,hint]=row.split(' '),id=series*20+i,group=[4,0,1,3,2][series],value=parseInt(hex,16),egg=id===20;
 return {name,hint,egg,legacyId:egg?0:null,group,series,id,hex,style:KIND[group],color:[value>>16,(value>>8)&255,value&255],
  bits:egg?'salt':null,spring:egg?.93:[.87,.61,.8,1.25,.43][group]*(.87+((id*17+6)%23)/85),
  spacing:egg?58:[74,87,68,86,74][group]+(id*13%19)-10,
  size:egg?793:id===0?743:group===4?725:[35,48,55,66,79,85,96].includes(id)?655:683+id*11%33,
  angle:egg?.64:id===0?.05:(id*43%17-8)*.009,
  src:'art/toys/'+id+'.webp'};
}));
// Original edition ID, name, material, filling, crumbs, size, angle, crack spacing, prompt.
const originals=[
 [10,"葡式蛋挞",0,"ffc747",null,699,0,76,"按碎酥皮边，慢慢挤出蛋挞心"],
 [20,"草莓大福",1,"ec385c","sugar",688,0.13,90,"捏住糯米皮，拉开草莓馅"],
 [45,"奇异果片",2,"9eca24",null,701,-0.091,74,"沿着籽粒画个圈，揉出果汁"],
 [62,"橘子果粒冻",3,"ff9a16",null,685,0.13,84,"戳戳橘瓣，松手看果冻晃动"],
 [80,"黄油吐司",4,"fed058",null,602,0.091,78,"按住黄油，等面包慢慢弹起"],
 [7,"千层牛角包",0,"ffda87","nut",705,-0.039,75,"从弯角往中间捏，听酥皮碎开"],
 [32,"提拉米苏",1,"f5d3ab","cocoa",602,0.013,94,"按住可可粉，拉开奶酪夹层"],
 [48,"冰镇西瓜",2,"fb373a",null,695,-0.052,75,"从瓜尖向下推，揉出西瓜汁"],
 [65,"青柠气泡冻",3,"95dd4f",null,706,-0.104,85,"轻戳青柠片，试试连续回弹"],
 [88,"蓝莓玛芬",4,"875183",null,705,-0.078,68,"按下蓝莓，等小凹坑慢慢鼓起"],
 [9,"黑巧豆曲奇",0,"633220","cocoa",692,-0.013,63,"掰开曲奇，推开巧克力夹心"],
 [39,"奶黄流沙包",1,"ffa72c",null,686,0.104,90,"捏住包子，挤出奶黄流沙"],
 [51,"巨峰葡萄",2,"994795",null,689,-0.013,76,"从上往下，逐颗捏开葡萄"],
 [70,"小雏菊水滴冻",3,"f8de98",null,687,-0.039,93,"点一下花心，松手看水波"],
 [95,"抹茶瑞士卷",4,"96b34f",null,700,0.013,64,"绕着奶油卷，慢慢按一圈"],
 [18,"莲蓉蛋黄月饼",0,"f99d20","nut",701,0.104,66,"沿着花纹压开饼皮，揉出馅心"],
 [35,"海苔小饭团",1,"ff9461",null,685,0.052,95,"捏住饭团尖，向两边轻轻拉"],
 [44,"奶油草莓",2,"ec253c","sugar",694,-0.104,61,"从草莓尖往上推，挤出果汁"],
 [76,"冰萃咖啡冻",3,"59251a",null,602,0.039,76,"轻推一个角，看整块冻晃起来"],
 [82,"蜂蜜松饼",4,"ffc52f",null,690,0.11699999999999999,66,"压扁松饼，等它慢慢蓬起来"]
];
for(const [legacyId,name,group,hex,bits,size,angle,spacing,hint] of originals){
 const id=CATALOG.length,value=parseInt(hex,16);
 CATALOG.push({id,legacyId,name,group,hex,bits,size,angle,spacing,hint,series:5,egg:false,
  style:KIND[group],color:[value>>16,(value>>8)&255,value&255],
  spring:[.87,.61,.8,1.25,.43][group]*(.87+((legacyId*17+6)%23)/85),
  src:'art/toys/'+id+'.webp'});
}
const BAGS=[
 {id:'skin',name:'肤感袋',short:'肤感袋',touch:'细磨砂，贴手柔软',sound:'低柔沙沙声',color:'#b6d8c3',hold:1,ridges:.35},
 {id:'pe',name:'PE 薄袋',short:'PE 薄袋',touch:'轻薄有韧性，一按就陷',sound:'细碎高音',color:'#b1d5ef',hold:1.29,ridges:.85},
 {id:'glitter',name:'闪闪袋',short:'闪闪袋',touch:'阻力偏大，短促回弹',sound:'密集脆响',color:'#dcc4f6',hold:.68,ridges:1.12},
 {id:'baby',name:'宝宝皮',short:'宝宝皮',touch:'滑糯，拉开后慢慢回弹',sound:'轻柔摩擦声',color:'#f4c2bf',hold:1.14,ridges:.24},
 {id:'opp',name:'OPP 亮袋',short:'OPP 亮袋',touch:'高透明，挺括有折感',sound:'响亮咔啦声',color:'#f5d489',hold:.83,ridges:1.25}
];

/* ===== 所有要改的文案都在这个文件 =====
   改完保存、刷新页面就生效 */
window.GIFT_CONFIG = {
  // 名字
  names: { to: '诗语', from: 'Lin' },

  // 第一页（礼物标签）
  gift: {
    birthday: '2006.12.23',
    stampYear: '2026',
    hbdSub: 'a little website for my favorite person',
    makerLine: 'Lin',
    noteLine: '拆开的时候，记得笑一笑',
    dateLabels: ['出生', '永远'],
    hint: '向下滑动 · 撕开礼物',
    scrollLength: 1.1,   // 撕开需要滑多远（单位：屏高）
    tearAngle: 4,        // 纸的倾斜角度
  },

  // 第二页（许愿 / 吹蜡烛）
  wish: {
    age: '20',
    title: '闭上眼睛，许个愿吧',
    sub: '按住画面，许完再松手',
    closedText: '许个愿',
    blowTitle: '许好了！现在，吹蜡烛',
    blowSub: '对着屏幕吹一口气',
    micWait: '正在打开麦克风…',
    blowHint: '试着真的对手机吹一口气，蜡烛真的会灭哦～',
    tapHint: '点一下蛋糕，把蜡烛吹灭',
    finaleTitle: '生日快乐，{to}！',
    finaleSub: '愿你的 {age} 岁，所愿皆成真',
    tune: true,          // 蜡烛吹灭后播放生日快乐歌（合成的，不需要音频文件）
    btn: '给寿星拍一张',
  },

  // 拍立得页
  photo: {
    photo: 'assets/photo.jpg',   // 拍出来的照片（换成你自己的，方形最好看）
    title: '今天的寿星。',
    sub: '点一下快门，给{to}拍一张',
    subEjected: '照片吐出来了，点一下拿出来',
    subDecorate: '把墨镜、帽子拖到{to}脸上',
    subReady: '戴好了？点空白处，剪下来',
    subCut: '剪好了！往下翻',
  },

  // 最后一页
  finale: {
    text: '这里写你想对 TA 说的话。\n可以写很长，这一页能上下滚动。',
  },
};

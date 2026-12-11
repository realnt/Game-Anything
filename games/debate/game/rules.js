const DEBATE_CARDS = {
  claims: [
    { id: 'c1', type: 'claim', textEn: 'Homework should be capped at 45 minutes.', textZh: '家庭作業應限制在45分鐘以內。', value: 20 },
    { id: 'c2', type: 'claim', textEn: 'Video games build critical problem-solving skills.', textZh: '電子遊戲能培養關鍵的問題解決能力。', value: 25 },
    { id: 'c3', type: 'claim', textEn: 'Middle school should start 1 hour later.', textZh: '中學上學時間應該延後一小時。', value: 20 }
  ],
  evidence: [
    { id: 'e1', type: 'evidence', textEn: 'Studies show 2+ hours of homework causes burnout in 7th graders.', textZh: '研究表明，超過2小時的作業會導致七年級學生倦怠。', value: 25 },
    { id: 'e2', type: 'evidence', textEn: 'A 2024 MIT experiment found strategy gamers solved spatial puzzles 30% faster.', textZh: '2024年麻省理工學院實驗發現，策略遊戲玩家解決空間謎題速度快30%。', value: 30 },
    { id: 'e3', type: 'evidence', textEn: 'Pediatric sleep data confirms adolescents need 9 hours of sleep for optimal cognition.', textZh: '兒科睡眠數據確認青少年需要9小時睡眠以达到最佳認知狀態。', value: 25 }
  ],
  reasoning: [
    { id: 'r1', type: 'reasoning', textEn: 'Therefore, balanced workloads protect mental health while maintaining academic rigor.', textZh: '因此，平衡的工作量在保持學術嚴謹性的同時保護了心理健康。', value: 25 },
    { id: 'r2', type: 'reasoning', textEn: 'Therefore, active interactive challenges train neural pathways more effectively than passive reading.', textZh: '因此，主動互動挑戰比被動閱讀更能訓練神經通路。', value: 30 },
    { id: 'r3', type: 'reasoning', textEn: 'Therefore, aligning school schedules with biological clocks improves attendance and grades.', textZh: '因此，將學校日程與生物鐘對齊可提高出勤率和成績。', value: 25 }
  ],
  fallacies: [
    { id: 'f1', type: 'fallacy', fallacyType: 'strawman', textEn: 'If we limit homework, students will never learn anything and society will collapse!', textZh: '如果我們限制作業，學生將永遠學不到任何東西，社會將會崩潰！', counter: 'counter_strawman' },
    { id: 'f2', type: 'fallacy', fallacyType: 'slippery_slope', textEn: 'Playing games for 10 minutes leads straight to dropping out of school entirely!', textZh: '玩10分鐘遊戲就會直接導致完全輟學！', counter: 'counter_slippery' },
    { id: 'f3', type: 'fallacy', fallacyType: 'ad_hominem', textEn: 'You only want later school start times because you are lazy and just want to sleep!', textZh: '你想要更晚的上學時間只是因為你懶惰只想睡覺！', counter: 'counter_ad_hominem' }
  ],
  counters: [
    { id: 'counter_strawman', type: 'counter', targets: 'strawman', textEn: 'Strawman Check: That exaggerates the claim beyond what was stated.', textZh: '稻草人謬誤檢驗：這夸大了原先的主張。' },
    { id: 'counter_slippery', type: 'counter', targets: 'slippery_slope', textEn: 'Slippery Slope Check: There is no causal chain connecting these events.', textZh: '滑坡謬誤檢驗：這些事件之間沒有必然的因果鏈。' },
    { id: 'counter_ad_hominem', type: 'counter', targets: 'ad_hominem', textEn: 'Ad Hominem Check: Attack the argument, not the speaker!', textZh: '人身攻擊謬誤檢驗：請針對論點，而非針對發言者！' }
  ]
};

const JUDGES = [
  { nameKey: 'judgeLarry', pref: 'evidence', avatar: '🧠' },
  { nameKey: 'judgeEmma', pref: 'reasoning', avatar: '🤝' },
  { nameKey: 'judgePam', pref: 'claim', avatar: '📋' }
];

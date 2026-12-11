import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trimEnd();
const path = 'games/debate/content/cases.json';
const marker = 'Current Content / 当前发布内容';

export function renderSnapshot(pack, revision) {
  const lines = [
    marker,
    'Source commit: ' + revision,
    'All records below are fictional or simulated. This generated section describes shipped content, not editorial proposals.'
  ];
  const pair = (label, en, zh) => lines.push(label + ' (EN): ' + en, '简中：' + zh);
  const cards = Object.values(pack.cards).flat();
  for (const motion of pack.motions) {
    const opening = cards.find(card => card.id === motion.openingClaim);
    lines.push('', 'Motion ' + motion.id + ' / 辩题 ' + motion.id);
    pair('Motion', opening.textEn, opening.textZh);
    for (const card of cards.filter(card => card.topic === motion.id)) {
      pair(card.id + ' ' + card.type + (card.rebuttal ? ' [rebuttal]' : card.quality ? ' [' + card.quality + ']' : ''), card.textEn, card.textZh);
    }
    for (const [kind, translations] of Object.entries(motion.opponent)) pair('Opponent ' + kind, ...translations);
    for (const combo of motion.combinations) lines.push(
      (combo.accepted ? 'Supported / 支持: ' : 'Rejected / 不支持: ') + [combo.claim,combo.evidence,combo.reasoning].join(' + ')
    );
  }
  lines.push('', 'Evidence Challenge / 证据挑战');
  const {topic, record, text} = pack.challenge;
  lines.push('Motion / 辩题 ' + topic);
  const fill = s => s.replaceAll('{before}', String(record.tutoringBefore)).replaceAll('{after}', String(record.tutoringAfter));
  for (const [key, value] of Object.entries(text.en)) {
    if (key === 'draft') {
      for (const part of ['claim','evidence','reasoning']) pair('Draft ' + part, value[part], text['zh-CN'].draft[part]);
    } else pair(key, fill(value), fill(text['zh-CN'][key]));
  }
  return lines.concat('', 'End Current Content / 当前发布内容结束').join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const revision = git('rev-parse', '--verify', '--end-of-options', (process.argv[2] ?? 'HEAD') + '^{commit}');
  process.stdout.write(renderSnapshot(JSON.parse(git('show', revision + ':' + path)), revision));
}

import { execFileSync, spawnSync } from 'node:child_process';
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


export function renderLevelSnapshot(pack, revision, fallacies) {
  const lines = [marker, 'Source commit: ' + revision,
    'Active level-based case. Earlier Arena material is editorial reference, not a playable mode. All records are fictional.'];
  const pair = (label,en,zh) => lines.push(label + ' (EN): ' + en, '简中：' + zh);
  const base = pack.base;
  pair('Case',base.en.caseTitle,base['zh-CN'].caseTitle);
  pair('Proposal',base.en.claim,base['zh-CN'].claim);
  pair('Opening objection',base.en.opponent,base['zh-CN'].opponent);
  for (const [i,level] of pack.levels.entries()) {
    lines.push('', 'Level ' + (i+1) + ' / 第 ' + (i+1) + ' 关');
    pair('Title',...level.title);
    if (level.opponent) pair('Opponent',...level.opponent);
    for (const step of level.steps) {
      if (step.press) {
        pair('Press prompt',...step.press.prompt);
        pair('Record title',...step.press.recordLabel);
        pair('Revealed record',...step.press.record);
        pair('Corrected statement',...step.press.revised);
      }
      pair('Question',...step.question);
      for (const choice of step.choices) {
        pair((choice.id === step.answer ? '[Accepted] ' : '[Rejected] ') + choice.id, ...choice.label);
        pair('Choice',...choice.text);
        pair('Feedback',...choice.feedback);
      }
    }
  }
  pair('Case result',base.en.result,base['zh-CN'].result);
  if (fallacies) {
    lines.push('', 'Fallacy practice / 论证漏洞练习');
    pair('Motion',...fallacies.motion);
    for (const [id, family] of Object.entries(fallacies.families)) {
      lines.push('');
      pair('Family',...family.name); pair('Diagnostic question',...family.question);
      for (const entry of fallacies.entries.filter(e=>e.family===id)) {
        pair('Pattern',...entry.term); pair('Answer label',...entry.label);
        pair('Rule',...entry.rule); pair('Guide example',...entry.example);
        pair('Repair',...entry.repair); pair('Feedback',...entry.why);
        for (const line of entry.lines) pair('Practice statement',...line);
      }
    }
    pair('Sound argument feedback',...fallacies.sound.why);
    for (const line of fallacies.sound.lines) pair('Sound argument',...line);
  }
  return lines.concat('', 'End Current Content / 当前发布内容结束').join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const revision = git('rev-parse', '--verify', '--end-of-options', (process.argv[2] ?? 'HEAD') + '^{commit}');
  const levelRef = revision + ':games/debate/content/homework-levels.json';
  const hasLevels = spawnSync('git',['cat-file','-e',levelRef],{cwd}).status === 0;
  const practiceRef=revision+':games/debate/content/fallacies.json';
  const practice=spawnSync('git',['cat-file','-e',practiceRef],{cwd}).status===0
    ? JSON.parse(git('show',practiceRef)) : undefined;
  process.stdout.write(hasLevels
    ? renderLevelSnapshot(JSON.parse(git('show',levelRef)),revision,practice)
    : renderSnapshot(JSON.parse(git('show',revision + ':' + path)),revision));
}

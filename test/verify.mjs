// 왕복 확인을 수치로 출력한다. 사용: node test/verify.mjs [엣지 내보내기 파일 ...]
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const Core = new Function(read('../index.html').match(/<script id="core">([\s\S]*?)<\/script>/)[1] + '\nreturn Core;')();

// 시스템 폴더인 정리할 링크 자체의 날짜는 라이브러리를 만든 시각이라 비교에서 뺀다.
const shape = lib => Core.entries(lib.root).map(e => [e.node.type, e.path.join('/'), e.node.name, e.node.type === 'link' ? Core.href(e.node) : '', Core.isInbox(e.node) ? '' : Core.attr(e.node, 'ADD_DATE')]);
const importInto = text => { const lib = Core.emptyLibrary(); Core.importHtml(lib, text); return lib; };
const nums = lib => { const s = Core.stats(lib.root); return `항목 ${s.links}, 폴더 ${s.folders}, 중복 ${s.duplicates}, 자주 가는 ${Core.starred(lib.root, lib.stars).length}`; };

function check(label, file) {
  const text = readFileSync(file, 'utf8');
  const lib = importInto(text);
  console.log(label);
  console.log('  불러오기:', nums(lib));
  assert.equal(Core.exportHtml(lib), text);
  console.log('  그대로 내보내기: 원본과 바이트 단위 일치');

  const memoed = Core.entries(lib.root).filter(e => e.node.type === 'link').slice(0, 3);
  memoed.forEach((e, i) => { e.node.memo = `메모 ${i}`; lib.stars.add(Core.urlKey(e.node)); });

  const restored = Core.fromBackup(Core.toBackup(lib));
  assert.equal(Core.toBackup(restored), Core.toBackup(lib));
  console.log('  백업 왕복:', nums(restored), '/ 메모', Core.entries(restored.root).filter(e => e.node.memo).length, '/ 일치');

  const html = Core.exportHtml(lib, { favorites: true });
  const folder = Core.parse(html).root.children[0].children[0];
  const again = importInto(html);
  assert.deepEqual(shape(again), shape(lib));
  assert.deepEqual([...again.stars].sort(), [...lib.stars].sort());
  console.log(`  HTML(${folder.name} ${folder.children.length}개 포함) 다시 불러오기:`, nums(again), '/ 구조, 이름, 주소, 날짜 일치');
  assert.equal(Core.entries(again.root).filter(e => e.node.memo).length, 0);
  console.log('  HTML에는 메모가 담기지 않음');

  console.log('  저장 크기:', (Core.toBackup(lib).length / 1024).toFixed(0), 'KB (글자 수 기준)');
}

check('샘플', fileURLToPath(new URL('./sample.html', import.meta.url)));
for (const file of process.argv.slice(2)) check('실제 파일', file);
console.log('모두 통과');
